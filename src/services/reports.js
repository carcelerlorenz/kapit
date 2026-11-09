import { BARANGAY, COMPLAINTS_PER_DAY, EMERGENCIES_PER_DAY, REPORT_TYPES } from '../config'
import tl from '../i18n/tl.json'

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

  // Resending a report that may have arrived after all (the first try timed
  // out while the write still went through): if it's there, we're done.
  if (report.plannedId) {
    const existing = await getDoc(doc(db, 'reports', report.plannedId)).catch(() => null)
    if (existing?.exists()) return report.plannedId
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
    const ref = report.plannedId ? doc(db, 'reports', report.plannedId) : doc(collection(db, 'reports'))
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

// Photos go to Firestore `photos/{reportId}` (Storage needs the Blaze plan):
// shrunk to a JPEG data URL under Firestore's 1 MB document limit, sent after
// the report so the emergency itself is never slowed down. Staff load it only
// when they tap "Tingnan ang litrato". Videos are still not uploaded.
const PHOTO_MAX_CHARS = 600000

async function shrinkPhoto(file) {
  if (!file?.type?.startsWith('image/')) return null
  let bitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return null // a format this browser can't read
  }
  try {
    for (const side of [1280, 960, 720]) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.75, 0.6, 0.45]) {
        const url = canvas.toDataURL('image/jpeg', quality)
        if (url.length <= PHOTO_MAX_CHARS) return url
      }
    }
    return null
  } finally {
    bitmap.close?.()
  }
}

async function sendPhoto(docId, file) {
  const data = await shrinkPhoto(file)
  if (!data) return
  const { db, ensureSignedIn } = await import('./firebase')
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore')
  const user = await ensureSignedIn()
  await withTimeout(
    setDoc(doc(db, 'photos', docId), { reporterUid: user.uid, data, createdAt: serverTimestamp() }),
    30000,
  )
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
    plannedId: newDocId(), // Firestore id, kept for resending
    sendTries: 0,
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
  if (firebaseReady && !navigator.onLine) {
    // No internet at all: keep it on the phone; it goes out by itself later.
    report.synced = false
  } else if (firebaseReady) {
    try {
      report.docId = await withTimeout(sendToFirestore(report), SEND_TIMEOUT_MS)
      report.synced = true
      // In the background: the resident already sees "sent".
      if (photo) sendPhoto(report.docId, photo).catch((err) => console.error('Kapit: hindi naipadala ang litrato', err))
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

// Text message for "Ligtas ako" when there's no internet.
export function buildSafeSmsBody(location) {
  return ['Kapit: Ligtas ako', placeLine(location), timeLine(new Date())].join('\n')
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

// Text messages used when there's no internet. Always in Tagalog, since
// they're read by barangay staff, and easy to read on any phone, e.g.:
//   Kapit Emergency: Baha
//   Lokasyon: https://maps.google.com/?q=14.65120,120.95780 (±12 m)
//   Detalye: hanggang tuhod na ang tubig
//   Oras: Nob 9, 2:15 PM
//   Report #12345
// The first line stays the same so a future SMS gateway can read it.
function placeLine(location) {
  if (!location) return 'Lokasyon: walang GPS'
  const accuracy = location.accuracy ? ` (±${location.accuracy} m)` : ''
  return `Lokasyon: https://maps.google.com/?q=${location.lat.toFixed(5)},${location.lng.toFixed(5)}${accuracy}`
}

function timeLine(date) {
  return `Oras: ${date.toLocaleString('fil-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
}

export function buildSmsBody({ kind, type, location, notes, id, createdAt }) {
  const lines = [
    `Kapit ${kind === 'complaint' ? 'Reklamo' : 'Emergency'}: ${tl[`type.${type}`] ?? type}`,
    placeLine(location),
  ]
  if (notes?.trim()) lines.push(`Detalye: ${notes.trim().slice(0, 200)}`)
  lines.push(timeLine(createdAt ? new Date(createdAt) : new Date()))
  if (id) lines.push(`Report #${id}`)
  return lines.join('\n')
}

// Link that opens the phone's Messages app with the text ready. iPhones use
// "&body=", Android "?body="; with no number the resident picks who to send to.
export function smsHref(body, number = BARANGAY.smsNumber) {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return `sms:${number ?? ''}${ios ? '&' : '?'}body=${encodeURIComponent(body)}`
}

// ---------------------------------------------------------------------------
// Sending later. A report that couldn't be sent (no internet, or the send
// timed out) stays on the phone and goes out by itself once the internet is
// back: when the app opens, comes back to the screen, or the phone reconnects.
// It keeps the same Firestore id, so it can never arrive twice. Reports older
// than RESEND_WITHIN_MS are left alone (by then the resident has called or
// texted), and the notes say when it was really made.

const RESEND_WITHIN_MS = 12 * 3600 * 1000
const RESEND_TIMEOUT_MS = 30000 // not urgent anymore: give a slow connection time
const RETRY_AFTER_MS = [15000, 30000, 60000] // after a failed try
let retryTimer = null
let failures = 0

function newDocId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = crypto.getRandomValues(new Uint8Array(20))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

function updateLocal(plannedId, changes) {
  try {
    const reports = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    const i = reports.findIndex((r) => r.plannedId === plannedId)
    if (i < 0) return
    reports[i] = { ...reports[i], ...changes }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports))
  } catch {
    // Not saved; it will simply be tried again.
  }
}

function lateNote(report) {
  const made = new Date(report.createdAt)
  if (Date.now() - made.getTime() < 2 * 60000) return report.notes
  const when = made.toLocaleString('fil-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return `[Naantala dahil walang internet. Ginawa: ${when}] ${report.notes}`.slice(0, 500)
}

let resending = false

export async function resendUnsent() {
  if (resending || !navigator.onLine) return
  let pending
  try {
    pending = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]').filter(
      (r) => r.synced === false && r.plannedId && !r.gaveUp && Date.now() - new Date(r.createdAt).getTime() < RESEND_WITHIN_MS,
    )
  } catch {
    return
  }
  if (!pending.length) return
  const { firebaseReady } = await import('./firebase')
  if (!firebaseReady) return
  resending = true
  clearTimeout(retryTimer)
  try {
    for (const r of pending) {
      try {
        const docId = await withTimeout(sendToFirestore({ ...r, notes: lateNote(r) }), RESEND_TIMEOUT_MS)
        failures = 0
        updateLocal(r.plannedId, { synced: true, docId })
        window.dispatchEvent(new CustomEvent('kapit:sent', { detail: { plannedId: r.plannedId, docId } }))
      } catch (err) {
        if (err instanceof Stopped) {
          updateLocal(r.plannedId, { gaveUp: err.reason })
        } else {
          console.error('Kapit: hindi pa rin naipadala, susubukan ulit mamaya', err)
          // Still no good connection: try again soon, then less often.
          retryTimer = setTimeout(resendUnsent, RETRY_AFTER_MS[Math.min(failures, RETRY_AFTER_MS.length - 1)])
          failures++
          break
        }
      }
    }
  } finally {
    resending = false
  }
}

// Starts the automatic resend. Called once when the app opens.
export function startResending() {
  resendUnsent()
  // Right after reconnecting the network isn't ready yet: wait a moment.
  window.addEventListener('online', () => setTimeout(resendUnsent, 3000))
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && resendUnsent())
  setInterval(resendUnsent, 60000)
}
