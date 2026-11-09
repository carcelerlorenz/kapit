// "Install the app" support. Chrome on Android fires `beforeinstallprompt`
// once, soon after the page loads, when Kapit can be installed. It's kept here
// (from the very start, even while the privacy notice is open) so Home can
// show its own big "I-install ang Kapit" button instead of residents having
// to find it in Chrome's menu. iPhones never fire it: there it's Share >
// Add to Home Screen.
let deferred = null
const listeners = new Set()
const notify = () => listeners.forEach((fn) => fn(Boolean(deferred)))

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault() // we show our own button
  deferred = e
  notify()
})
window.addEventListener('appinstalled', () => {
  deferred = null
  notify()
})

// Calls fn(canInstall) now and whenever it changes. Returns an unsubscribe.
export function watchInstallable(fn) {
  listeners.add(fn)
  fn(Boolean(deferred))
  return () => listeners.delete(fn)
}

// Shows the browser's install dialog. True if the resident accepted.
export async function promptInstall() {
  if (!deferred) return false
  const event = deferred
  deferred = null // each event can be used once
  notify()
  event.prompt()
  const { outcome } = await event.userChoice
  return outcome === 'accepted'
}
