import { deleteApp, initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth'
import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  deleteDoc,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { app, auth, db } from './firebase'
import { getPriority, phDay } from './reports'
import { logAction } from './logs'

// BDRRMC staff side: login, live report list, status changes, manual encoding.
// What staff can do is enforced by firestore.rules (staff/{uid} documents).

// Highest first. Kapitan: only one at a time.
export const ROLES = ['superadmin', 'captain', 'admin', 'staff']
// Post alerts and manage Staff accounts.
export const isLeader = (role) => role === 'admin' || role === 'captain' || role === 'superadmin'
// Full powers: manage Admin/Kapitan accounts and delete reports.
// The Kapitan has the same powers as Super Admin.
export const isSuperAdmin = (role) => role === 'superadmin' || role === 'captain'
// Roles someone may give, change or remove (mirrors canHandleRole in rules).
export const assignableRoles = (myRole) =>
  myRole === 'superadmin' ? ROLES : myRole === 'captain' ? ['captain', 'admin', 'staff'] : ['staff']
export const STATUSES = ['pending', 'verified', 'dispatched', 'resolved', 'rejected']
export const MANUAL_SOURCES = ['radio', 'phone', 'walkin']

export function signInStaff(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password)
}

export function signOutStaff() {
  try {
    sessionStorage.removeItem('kapit.loggedIn')
  } catch {
    // ignore
  }
  return signOut(auth)
}

// staff/{uid}: { name, role, active }. Returns null if this account isn't staff.
export async function getStaffProfile(uid) {
  const snap = await getDoc(doc(db, 'staff', uid))
  return snap.exists() ? snap.data() : null
}

function toReport(snap) {
  const data = snap.data({ serverTimestamps: 'estimate' })
  return { ...data, docId: snap.id, createdAt: data.createdAt?.toDate() ?? new Date() }
}

// Latest reports, newest first, kept up to date live.
export function watchReports(onChange, onError) {
  const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(300))
  return onSnapshot(q, (snap) => onChange(snap.docs.map(toReport)), onError)
}

// "Ligtas ako" check-ins from the last `hours` hours.
export function watchCheckins(hours, onChange, onError) {
  const since = new Date(Date.now() - hours * 3600 * 1000)
  const q = query(collection(db, 'checkins'), where('createdAt', '>=', since), orderBy('createdAt', 'desc'))
  return onSnapshot(q, (snap) => onChange(snap.docs.map(toReport)), onError)
}

// Phones blocked for fake reports: calls onChange(Set of reporterUids).
export function watchBlocked(onChange, onError) {
  return onSnapshot(collection(db, 'blocked'), (snap) => onChange(new Set(snap.docs.map((d) => d.id))), onError)
}

// Admin, Kapitan, Super Admin (firestore.rules): stop a phone from sending
// reports from the app. They can still phone the barangay themselves.
export function blockPhone(uid, code) {
  return setDoc(doc(db, 'blocked', uid), { code, by: auth.currentUser.uid, at: serverTimestamp() })
}

export function unblockPhone(uid) {
  return deleteDoc(doc(db, 'blocked', uid))
}

// Super Admin only (firestore.rules): remove a fake, spam or test report.
export async function deleteReport(docId) {
  await deleteDoc(doc(db, 'reports', docId))
  await deleteDoc(doc(db, 'photos', docId)).catch(() => {}) // its photo, if any
}

// The photo a resident sent with a report (a JPEG data URL), or null.
export async function getReportPhoto(docId) {
  const snap = await getDoc(doc(db, 'photos', docId))
  return snap.exists() ? snap.data().data : null
}

// report: the full report, when known. Verifying an emergency sent from the
// app gives that phone one emergency back for that day (EMERGENCIES_PER_DAY),
// once per report (`refunded`), so a resident whose reports are real never
// runs out. firestore.rules checks it.
export async function setReportStatus(docId, status, report = null) {
  const change = { status, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid }
  const ref = doc(db, 'reports', docId)
  const canRefund =
    status === 'verified' &&
    report?.source === 'app' &&
    report.reporterUid &&
    report.kind !== 'complaint' &&
    !report.refunded
  if (canRefund) {
    try {
      const limitRef = doc(db, 'limits', report.reporterUid)
      const snap = await getDoc(limitRef)
      const limit = snap.exists() ? snap.data() : null
      if (limit && limit.day === phDay(report.createdAt.getTime()) && (limit.emergencies ?? 0) > 0) {
        const batch = writeBatch(db)
        batch.update(ref, { ...change, refunded: true })
        batch.update(limitRef, { emergencies: limit.emergencies - 1, lastRefund: docId })
        await batch.commit()
        return
      }
    } catch (err) {
      // Never let the refund stop a Verify: save the status alone below.
      console.error('Kapit: hindi naibalik ang bilang ng emergency', err)
    }
  }
  return updateDoc(ref, change)
}

// Reports received by radio, phone or walk-in. Staff took them, so they start
// as verified.
export async function encodeReport({ type, notes, people, source, address, reporterName, contact }) {
  const code = String(Date.now()).slice(-5)
  await addDoc(collection(db, 'reports'), {
    code,
    type,
    notes: notes.trim().slice(0, 500),
    people,
    location: null,
    hasPhoto: false,
    priority: getPriority(type, notes),
    status: 'verified',
    source,
    reporterUid: auth.currentUser.uid,
    createdAt: serverTimestamp(),
    address: address.trim().slice(0, 200),
    reporterName: reporterName.trim().slice(0, 100),
    contact: contact.trim().slice(0, 30),
  })
  logAction('report.encode', { code, value: type })
}

// ---- Admin: managing staff accounts ----

// All staff, kept up to date live. Only admins can read this (firestore.rules).
export function watchStaff(onChange, onError) {
  const q = query(collection(db, 'staff'), orderBy('name'))
  return onSnapshot(q, (snap) => onChange(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))), onError)
}

// Easy to read aloud or text: first name + 5 random digits, e.g. "Jes-48213".
// The staff member changes it on first login.
export function makeTempPassword(name = '') {
  const first = (name.trim().split(/\s+/)[0] ?? '').normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 12)
  const word = first ? first[0].toUpperCase() + first.slice(1).toLowerCase() : 'Kapit'
  const [n] = crypto.getRandomValues(new Uint32Array(1))
  return `${word}-${String(n % 100000).padStart(5, '0')}`
}

// Creates the login with the temporary password the admin hands over, and
// the staff record marked mustChangePassword. A second Firebase app is used
// so the admin stays logged in.
export async function addStaff({ name, email, role, password }) {
  const helper = initializeApp(app.options, `add-staff-${Date.now()}`)
  try {
    const helperAuth = getAuth(helper)
    const cred = await createUserWithEmailAndPassword(helperAuth, email.trim(), password)
    await setDoc(doc(db, 'staff', cred.user.uid), {
      name: name.trim().slice(0, 100),
      email: email.trim().slice(0, 200),
      role,
      active: true,
      mustChangePassword: true,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser.uid,
    })
    await signOut(helperAuth)
  } finally {
    await deleteApp(helper)
  }
}

// Removes someone from the staff list so they can't use the dashboard.
// Their login stays in Firebase Authentication until deleted there.
export function removeStaff(uid) {
  return deleteDoc(doc(db, 'staff', uid))
}

// Change role or turn an account on/off. Admins can't change their own record.
export function updateStaff(uid, changes) {
  return updateDoc(doc(db, 'staff', uid), {
    ...changes,
    updatedAt: serverTimestamp(),
    updatedBy: auth.currentUser.uid,
  })
}

// First login: replace the temporary password, then clear the flag.
export async function changeOwnPassword(newPassword) {
  await updatePassword(auth.currentUser, newPassword)
  await updateDoc(doc(db, 'staff', auth.currentUser.uid), { mustChangePassword: false })
}

// Sends a "set a new password" email, for staff who forgot theirs (from the
// Staff panel or the login screen). Sender name "Kapit Emergency App" is set
// in Firebase Auth; Firebase doesn't allow changing the text on this project.
// It doesn't say whether the email has an account.
export function resendPasswordEmail(email) {
  return sendPasswordResetEmail(auth, email)
}
