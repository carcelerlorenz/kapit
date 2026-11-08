// Activity log: who did what on the dashboard, and when. Firestore `logs`:
// { action, byUid, byName, code?, target?, value?, text?, at }.
// Entries can't be edited or deleted (firestore.rules). Only Super Admin,
// Kapitan and Admin can read them.
import { addDoc, collection, limit, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'

export const LOG_ACTIONS = [
  'login',
  'report.status',
  'report.delete',
  'report.encode',
  'alert.post',
  'alert.end',
  'staff.add',
  'staff.role',
  'staff.off',
  'staff.on',
  'staff.delete',
  'phone.block',
  'phone.unblock',
]

let actorName = ''

// Called once the staff member's profile is known.
export function setLogActor(name) {
  actorName = name ?? ''
}

// Records an action. Never blocks or breaks the action itself.
export function logAction(action, fields = {}) {
  if (!auth?.currentUser) return
  const entry = { action, byUid: auth.currentUser.uid, byName: actorName.slice(0, 100), at: serverTimestamp() }
  for (const key of ['code', 'target', 'value', 'text']) {
    if (fields[key] != null && fields[key] !== '') entry[key] = String(fields[key]).slice(0, key === 'text' ? 300 : 100)
  }
  addDoc(collection(db, 'logs'), entry).catch((err) => console.error('Kapit: hindi na-log', err))
}

export function watchLogs(onChange, onError) {
  const q = query(collection(db, 'logs'), orderBy('at', 'desc'), limit(300))
  return onSnapshot(
    q,
    (snap) =>
      onChange(
        snap.docs.map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' })
          return { id: d.id, ...data, at: data.at?.toDate() ?? new Date() }
        }),
      ),
    onError,
  )
}
