import { COMPLAINTS_PER_DAY, EMERGENCIES_PER_DAY, REPORT_TYPES } from '../config'

// Report storage. Reports go to Firestore (`reports` collection). A copy is
// also kept on this phone so the resident can still see it if sending failed.
// Without Firebase settings (.env.local), reports are saved on this phone only.

const STORAGE_KEY = 'kapit.reports'
const COUNTS_KEY = 'kapit.reportsToday'
const SEND_TIMEOUT_MS = 10000
const MAX_PER_DAY = { complaint: COMPLAINTS_PER_DAY, emergency: EMERGENCIES_PER_DAY }
const COUNT_FIELD = { complaint: 'complaints', emergency: 'emergencies' }

// Today's date in the Philippines (UTC+8) as a number, e.g. 20261109. The
// daily limits reset at midnight Philippine time; firestore.rules works out
// the day the same way.
export function phDay(ms = Date.now()) {
  const d = new Date(ms + 8 * 3600 * 1000)
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate()
}

// How many reports this phone sent today ({ complaints, emergencies }),
// remembered on the phone so the app can tell right away. The real count is
// in Firestore `limits/{uid}`.
function rememberCounts(day, counts) {
  try {
    localStorage.setItem(COUNTS_KEY, JSON.stringify({ day, complaints: counts.complaints, emergencies: counts.emergencies }))
  } catch {
    // Not remembered; the limit is still checked when sending.
  }
}

function countsToday() {
  try {
    const saved = JSON.parse(localStorage.getItem(COUNTS_KEY) ?? 'null')
    if (saved?.day === phDay()) return { complaints: saved.complaints ?? 0, emergencies: saved.emergencies ?? 0 }
  } catch {
    // Unreadable: start from zero; Firestore still checks.
  }
  return { complaints: 0, emergencies: 0 }
}

// kind: 'complaint' or 'emergency'
export function reportsLeftToday(kind) {
  const k = kind === 'complaint' ? 'complaint' : 'emergency'
  return Math.max(0, MAX_PER_DAY[k] - countsToday()[COUNT_FIELD[k]])
}

// Why a report was not sent: 'complaintLimit', 'emergencyLimit' or 'blocked'.
class Stopped extends Error {
  constructor(reason) {
    super(reason)
    this.reason = reason
  }
}

const limitReason = (kind) => (kind === 'complaint' ? 'complaintLimit' : 'emergencyLimit')

const CRITICAL_WORDS = ['naiipit', 'trapped', 'sugatan', 'injured', 'nalulunod', 'bata', 'buntis']

// Rule-based priority: the type sets the base priority, and certain words in
// the notes raise it to critical.
export function getPriority(typeId, notes = '') {
  const base = REPORT_TYPES.find((t) => t.id === typeId)?.priority ?? 'normal'
  const text = notes.toLowerCase()
  if (CRITICAL_WORDS.some((word) => text.includes(word))) return 'critical'
  return base
}

function saveLocal(report) {
  try {
    const reports = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    reports.push(report)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports))
  } catch {
    // Storage full or blocked. The report is still shown on the Sent screen.
  }
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ])
}

async function sendToFirestore(report) {
  // Loaded only when sending, so the home screen opens fast on cheap phones.
  const { db, ensureSignedIn } = await import('./firebase')
  const { collection, doc, getDoc, serverTimestamp, writeBatch } = await import('firebase/firestore')
  const user = await ensureSignedIn()
  const data = {
    code: report.id,
    kind: report.kind,
    type: report.type,
    notes: report.notes,
    people: report.people,
    location: report.location
      ? { lat: report.location.lat, lng: report.location.lng, accuracy: report.location.accuracy ?? null }
      : null,
    hasPhoto: report.hasPhoto,
    priority: report.priority,
    status: 'pending',
    source: 'app',
    reporterUid: user.uid,
    createdAt: serverTimestamp(),
  }

  // Phones blocked by barangay staff for fake reports can't send from the
  // app; they're shown a notice instead (firestore.rules /blocked).
  const limitRef = doc(db, 'limits', user.uid)
  const [limitSnap, blockedSnap] = await Promise.all([getDoc(limitRef), getDoc(doc(db, 'blocked', user.uid))])
  if (blockedSnap.exists()) throw new Stopped('blocked')

  // Daily limits: COMPLAINTS_PER_DAY and EMERGENCIES_PER_DAY per phone. The
  // report and this phone's count are saved together, and firestore.rules
  // refuses a report that isn't counted or goes over the limit.
  // The day comes from this phone's clock. If the clock is a few minutes off
  // around midnight, the server disagrees about the day, so the days just
  // before and after are tried too.
  const field = COUNT_FIELD[report.kind]
  const now = Date.now()
  const days = [...new Set([phDay(now), phDay(now - 15 * 60000), phDay(now + 15 * 60000)])]
  let lastError = null
  for (const day of days) {
    const saved = limitSnap.exists() && limitSnap.data().day === day ? limitSnap.data() : {}
    const counts = { complaints: saved.complaints ?? 0, emergencies: saved.emergencies ?? 0 }
    if (day === days[0]) rememberCounts(day, counts)
    if (counts[field] >= MAX_PER_DAY[report.kind]) {
      if (day === days[0]) throw new Stopped(limitReason(report.kind))
      continue
    }
    counts[field]++
    const ref = doc(collection(db, 'reports'))
    const batch = writeBatch(db)
    batch.set(ref, data)
    batch.set(limitRef, { day, ...counts, lastReport: ref.id, updatedAt: serverTimestamp() })
    try {
      await batch.commit()
      if (day === days[0]) rememberCounts(day, counts)
      return ref.id
    } catch (err) {
      if (err.code !== 'permission-denied') throw err
      lastError = err
    }
  }
  throw lastError ?? new Stopped(limitReason(report.kind))
}

// Returns the report with `synced`: true if the barangay received it, false if
// it was only saved on this phone (the Sent screen then offers SMS instead).
// `synced` is null when Firebase isn't set up yet (local testing).
// kind is 'emergency' or 'complaint' (reklamo); complaints are always normal priority.
// A report over today's limit, or from a blocked phone, isn't sent or saved:
// it comes back with `stopped` set to 'complaintLimit', 'emergencyLimit' or
// 'blocked', and the app shows a notice instead.
export async function saveReport({ kind = 'emergency', type, notes, people, location, photo }) {
  const report = {
    id: String(Date.now()).slice(-5),
    kind,
    type,
    notes: notes.trim().slice(0, 500),
    people,
    location, // { lat, lng, accuracy (meters) } or null
    hasPhoto: Boolean(photo), // TODO: upload to Firebase Storage
    priority: kind === 'complaint' ? 'normal' : getPriority(type, notes),
    status: 'pending',
    source: 'app',
    createdAt: new Date().toISOString(),
    synced: null,
  }

  const { firebaseReady } = await import('./firebase')

  // The count kept on this phone can be too high for emergencies: staff
  // verifying one gives it back. So with Firebase, only complaints are
  // stopped here; emergencies are checked against Firestore when sending.
  if (reportsLeftToday(kind) === 0 && (kind === 'complaint' || !firebaseReady)) {
    return { ...report, stopped: limitReason(kind) }
  }
  if (firebaseReady) {
    try {
      report.docId = await withTimeout(sendToFirestore(report), SEND_TIMEOUT_MS)
      report.synced = true
    } catch (err) {
      if (err instanceof Stopped) return { ...report, stopped: err.reason }
      console.error('Kapit: hindi naipadala ang report', err)
      report.synced = false
    }
  } else {
    // Testing without Firebase: count on the phone only.
    const counts = countsToday()
    counts[COUNT_FIELD[kind]]++
    rememberCounts(phDay(), counts)
  }

  saveLocal(report)
  return report
}

// Reads the location once for a check-in. Gives up after 8s (null).
function locateOnce() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    )
  })
}

// "Ligtas ako": tells the barangay this resident is safe, with their location
// (taken once) so the BDRRMC can see on the map which areas are already fine.
// Returns { synced, location }; synced is false if it didn't reach Firestore
// and null if Firebase isn't set up.
export async function saveCheckin() {
  const location = await locateOnce()
  const { firebaseReady } = await import('./firebase')
  if (!firebaseReady) return { synced: null, location }
  try {
    await withTimeout(
      (async () => {
        const { db, ensureSignedIn } = await import('./firebase')
        const { addDoc, collection, serverTimestamp } = await import('firebase/firestore')
        const user = await ensureSignedIn()
        await addDoc(collection(db, 'checkins'), {
          reporterUid: user.uid,
          location,
          createdAt: serverTimestamp(),
        })
      })(),
      SEND_TIMEOUT_MS,
    )
    return { synced: true, location }
  } catch (err) {
    console.error('Kapit: hindi naipadala ang Ligtas ako', err)
    return { synced: false, location }
  }
}

// Text message for "Ligtas ako" when there's no internet, e.g. "KAPIT LIGTAS 14.65012,120.95671"
export function buildSafeSmsBody(location) {
  const where = location ? `${location.lat.toFixed(5)},${location.lng.toFixed(5)}` : 'walang GPS'
  return `KAPIT LIGTAS ${where}`
}

// Reports saved on this phone (newest first), including ones that never
// reached the barangay.
export function localReports() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]').reverse()
  } catch {
    return []
  }
}

function fromDoc(snap) {
  const d = snap.data({ serverTimestamps: 'estimate' })
  return {
    id: d.code,
    docId: snap.id,
    kind: d.kind ?? 'emergency',
    type: d.type,
    notes: d.notes,
    people: d.people,
    location: d.location,
    priority: d.priority,
    status: d.status,
    createdAt: (d.createdAt?.toDate() ?? new Date()).toISOString(),
    synced: true,
  }
}

// Calls onChange(list) with every report sent from this phone, newest first,
// and again whenever the barangay changes one. Only starts if this phone has
// sent a report before, so visitors don't get an account for nothing.
// Returns a function that stops listening.
export function watchMyReports(onChange) {
  const local = localReports()
  if (local.length === 0) {
    onChange([])
    return () => {}
  }
  onChange(local)
  let stop = () => {}
  let stopped = false
  Promise.all([import('./firebase'), import('firebase/firestore')])
    .then(([{ db, ensureSignedIn, firebaseReady }, { collection, onSnapshot, query, where }]) => {
      if (!firebaseReady) return
      return ensureSignedIn().then((user) => {
        if (stopped) return
        stop = onSnapshot(
          query(collection(db, 'reports'), where('reporterUid', '==', user.uid)),
          (snap) => {
            const remote = snap.docs.map(fromDoc)
            // Keep the ones that only exist on this phone (sending failed).
            const unsent = localReports().filter((r) => r.synced === false)
            const all = [...remote, ...unsent].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            onChange(all)
          },
          (err) => console.error('Kapit: hindi ma-load ang mga report ko', err),
        )
      })
    })
    .catch((err) => console.error('Kapit: hindi ma-load ang mga report ko', err))
  return () => {
    stopped = true
    stop()
  }
}

// Calls onStatus(status) now and whenever the barangay changes the report's
// status. Returns a function that stops listening.
export function watchReportStatus(docId, onStatus) {
  let stop = () => {}
  let stopped = false
  Promise.all([import('./firebase'), import('firebase/firestore')])
    .then(([{ db, ensureSignedIn }, { doc, onSnapshot }]) =>
      ensureSignedIn().then(() => {
        if (stopped) return
        stop = onSnapshot(
          doc(db, 'reports', docId),
          (snap) => snap.exists() && onStatus(snap.data().status),
          (err) => console.error('Kapit: hindi masundan ang report', err),
        )
      }),
    )
    .catch((err) => console.error('Kapit: hindi masundan ang report', err))
  return () => {
    stopped = true
    stop()
  }
}

// Text message used when there's no internet, e.g. "KAPIT NAIIPIT 14.6512,120.9601 3 tao"
export function buildSmsBody({ kind, type, location }) {
  const where = location ? `${location.lat.toFixed(5)},${location.lng.toFixed(5)}` : 'walang GPS'
  if (kind === 'complaint') return `KAPIT REKLAMO ${type.toUpperCase()} ${where}`
  return `KAPIT ${type.toUpperCase()} ${where}`
}
