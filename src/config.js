// Barangay settings. Replace the placeholder numbers with the real ones
// before launch.
export const BARANGAY = {
  name: 'Barangay NBBS Dagat-Dagatan',
  hotline: '09XXXXXXXXX', // TODO: barangay hotline (for "Tumawag sa barangay")
  smsNumber: '09XXXXXXXXX', // TODO: number that receives SMS fallback reports
  puroks: ['Purok 1', 'Purok 2', 'Purok 3', 'Purok 4', 'Purok 5'], // TODO: real list
}

// How long the Emergency button must be held, and the auto-send countdown.
export const HOLD_MS = 1000
export const AUTO_SEND_SECONDS = 60

// Report types. Critical types are tagged Critical automatically.
// Icons live in src/components/typeIcons.js.
export const REPORT_TYPES = [
  { id: 'baha', priority: 'high' },
  { id: 'sunog', priority: 'critical' },
  { id: 'naiipit', priority: 'critical' },
  { id: 'sugatan', priority: 'critical' },
  { id: 'guho', priority: 'high' },
  { id: 'lindol', priority: 'high' },
  { id: 'iba', priority: 'normal' },
]

// Reports a phone can send from the app per day (Philippine time, resets at
// midnight). Enforced in firestore.rules too (`limits` collection); change
// both together. The emergency limit is set high so only someone spamming
// reaches it, and even then the app shows Call and Text (their real number)
// instead, so a real emergency still gets through. Staff also see how many
// reports each phone sent (dashboard "Phone K7F2") and can block a phone.
export const COMPLAINTS_PER_DAY = 2
export const EMERGENCIES_PER_DAY = 5

// Complaints ('reklamo'): non-emergency reports such as noise or a videoke
// after 10 PM. They are never auto-sent, never raise the dashboard alarm,
// and are always normal priority.
export const COMPLAINT_TYPES = [
  { id: 'ingay' },
  { id: 'inuman' },
  { id: 'away' },
  { id: 'basura' },
  { id: 'harang' },
  { id: 'hayop' },
  { id: 'reklamo' },
]
