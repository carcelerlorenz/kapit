// "5 minuto ang nakalipas" / "5 minutes ago"
export function timeAgo(date, lang) {
  const rtf = new Intl.RelativeTimeFormat(lang === 'en' ? 'en' : 'fil', { numeric: 'auto' })
  const sec = Math.round((date.getTime() - Date.now()) / 1000)
  const abs = Math.abs(sec)
  if (abs < 60) return rtf.format(sec, 'second')
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), 'hour')
  return rtf.format(Math.round(sec / 86400), 'day')
}

// "Nob 8, 8:03 PM"
export function clock(date, lang) {
  return date.toLocaleString(lang === 'en' ? 'en-PH' : 'fil-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
