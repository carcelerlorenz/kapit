import { phDay } from '../services/reports'

// Each phone that uses Kapit has its own hidden account id (reporterUid).
// Staff see it as a short code like "K7F2", so they can tell when many fake
// reports come from the same phone. It says nothing about who the person is.
// A phone gets a new code if its browser data is cleared.

// No 0/O, 1/I/L: easy to read aloud over the radio.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function phoneCode(uid) {
  // FNV-1a hash, so the same phone always gets the same code.
  let h = 0x811c9dc5
  for (let i = 0; i < uid.length; i++) {
    h ^= uid.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  let code = ''
  for (let i = 0; i < 4; i++) {
    code += LETTERS[h % LETTERS.length]
    h = Math.floor(h / LETTERS.length)
  }
  return code
}

// Only reports sent from the app have a resident's phone behind them.
// (Encoded reports carry the staff member's id.)
export const fromPhone = (r) => r.source === 'app' && Boolean(r.reporterUid)

// For the reports the dashboard has loaded:
// - phones: uid -> { code, total, rejected }
// - nth: docId -> which emergency this is from that phone that day (1, 2, 3...)
export function phoneStats(reports) {
  const phones = new Map()
  const nth = new Map()
  const app = reports.filter(fromPhone)
  for (const r of app) {
    const p = phones.get(r.reporterUid) ?? { code: phoneCode(r.reporterUid), total: 0, rejected: 0 }
    p.total++
    if (r.status === 'rejected') p.rejected++
    phones.set(r.reporterUid, p)
  }
  const perDay = new Map()
  const emergencies = app.filter((r) => r.kind !== 'complaint').sort((a, b) => a.createdAt - b.createdAt)
  for (const r of emergencies) {
    const key = `${r.reporterUid}:${phDay(r.createdAt.getTime())}`
    const n = (perDay.get(key) ?? 0) + 1
    perDay.set(key, n)
    nth.set(r.docId, n)
  }
  return { phones, nth }
}
