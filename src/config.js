// Barangay settings. Replace the placeholder numbers with the real ones
// before launch.
export const BARANGAY = {
  name: 'Barangay NBBS Dagat-Dagatan',
  // Called when there's no internet. 911 until the barangay hotline is known.
  hotline: '911', // TODO: barangay hotline
  // Receives text reports. Empty: Messages opens with the text ready and the
  // resident picks who to send it to (a neighbor, family, a barangay official).
  smsNumber: '', // TODO: barangay number for text reports
  puroks: ['Purok 1', 'Purok 2', 'Purok 3', 'Purok 4', 'Purok 5'], // TODO: real list
}

// How long the Emergency button must be held, and the auto-send countdown.
// Testing period: shows "Pagsubok pa lang ito" on Home, since the hotline and
// SMS numbers above are still placeholders. Set to false at the official
// launch (and remove the robots "noindex" line in index.html).
export const TEST_VERSION = true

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
// reaches it; past it the app shows a notice instead of sending (they can
// still phone the barangay themselves). Staff also see how many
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
