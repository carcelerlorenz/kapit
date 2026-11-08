// Barangay announcements and warnings ("babala") shown on every resident's
// Home screen. Staff post them from the dashboard and end them when over.
// Firestore `alerts`: { level: info | warning | danger, message, active,
// createdAt, createdBy, endedAt?, endedBy? }. Anyone may read active alerts.

export const ALERT_LEVELS = ['info', 'warning', 'danger']
const RANK = { danger: 0, warning: 1, info: 2 }

function toAlert(snap) {
  const d = snap.data({ serverTimestamps: 'estimate' })
  return { id: snap.id, ...d, createdAt: d.createdAt?.toDate() ?? new Date() }
}

// Calls onChange(list) with active alerts, most serious first, then newest.
// onChange(null) means they couldn't be loaded (e.g. offline).
export function watchActiveAlerts(onChange) {
  let stop = () => {}
  let stopped = false
  Promise.all([import('./firebase'), import('firebase/firestore')])
    .then(([{ db, firebaseReady }, { collection, onSnapshot, query, where }]) => {
      if (!firebaseReady || stopped) return onChange(null)
      stop = onSnapshot(
        query(collection(db, 'alerts'), where('active', '==', true)),
        (snap) =>
          onChange(
            snap.docs
              .map(toAlert)
              .sort((a, b) => RANK[a.level] - RANK[b.level] || b.createdAt - a.createdAt),
          ),
        (err) => {
          console.error('Kapit: hindi ma-load ang mga babala', err)
          onChange(null)
        },
      )
    })
    .catch(() => onChange(null))
  return () => {
    stopped = true
    stop()
  }
}

export async function postAlert({ level, message }) {
  const { db, auth } = await import('./firebase')
  const { addDoc, collection, serverTimestamp } = await import('firebase/firestore')
  return addDoc(collection(db, 'alerts'), {
    level,
    message: message.trim().slice(0, 300),
    active: true,
    createdAt: serverTimestamp(),
    createdBy: auth.currentUser.uid,
  })
}

export async function endAlert(id) {
  const { db, auth } = await import('./firebase')
  const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore')
  return updateDoc(doc(db, 'alerts', id), {
    active: false,
    endedAt: serverTimestamp(),
    endedBy: auth.currentUser.uid,
  })
}
