import { localeOf } from '../i18n'

// Downloads the reports on screen as a CSV file for Excel or Google Sheets.
// Columns are what the dashboard shows, with headers in the dashboard's
// language. Columns that are empty for every report are left out.

function cell(value) {
  const s = value == null ? '' : String(value)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// phones: reporterUid -> { code } from phoneStats(), for the Phone column.
export function downloadReportsCsv(reports, t, phones) {
  const lang = document.documentElement.lang || 'tl'
  const locale = localeOf(lang)
  const columns = [
    ['dash.csv.no', (r) => '#' + r.code],
    ['dash.csv.date', (r) => r.createdAt.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' })],
    ['dash.csv.time', (r) => r.createdAt.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })],
    ['dash.csv.kind', (r) => t(`dash.kind.${r.kind === 'complaint' ? 'complaint' : 'emergency'}`)],
    ['dash.csv.type', (r) => t(`type.${r.type}`)],
    ['dash.csv.priority', (r) => (r.kind === 'complaint' ? '' : t(`priority.${r.priority}`))],
    ['dash.csv.status', (r) => t(`dash.status.${r.status}`)],
    ['dash.csv.source', (r) => t(`dash.source.${r.source}`)],
    ['dash.csv.phone', (r) => (r.source === 'app' ? phones?.get(r.reporterUid)?.code : '')],
    ['dash.csv.notes', (r) => r.notes],
    ['dash.csv.address', (r) => r.address],
    ['dash.csv.reporter', (r) => r.reporterName],
    ['dash.csv.contact', (r) => r.contact],
    ['dash.csv.map', (r) => (r.location ? `https://www.google.com/maps?q=${r.location.lat},${r.location.lng}` : '')],
  ]
  const rows = reports.map((r) => columns.map(([, get]) => get(r) ?? ''))
  // Keep a column only if at least one report has something in it.
  const keep = columns.map((_, i) => rows.some((row) => String(row[i]).trim() !== ''))
  const header = columns.filter((_, i) => keep[i]).map(([key]) => t(key))
  const body = rows.map((row) => row.filter((_, i) => keep[i]))

  // BOM so Excel reads Filipino characters (ñ, é) correctly.
  const csv = '\uFEFF' + [header, ...body].map((row) => row.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `kapit-reports-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
