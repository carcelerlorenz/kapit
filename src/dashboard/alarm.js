// Alarm sound and desktop notifications for new reports.
// Browsers only allow sound after the page has been clicked or tapped once.
// The staff member's on/off choice is remembered per account on this device
// (see soundPreference); after a refresh the sound quietly starts working on
// the first click anywhere on the dashboard.

let audio = null

function context() {
  audio ??= new (window.AudioContext || window.webkitAudioContext)()
  return audio
}

// Tries to start sound. Returns true if it can play now, false if the
// browser is still waiting for a tap on the page.
export async function enableSound() {
  const ctx = context()
  try {
    await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))])
  } catch {
    // Still locked until the next tap.
  }
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {})
  }
  return ctx.state === 'running'
}

// Remembered on/off choice for the alarm, per staff account.
export const soundPreference = {
  get(uid) {
    try {
      return localStorage.getItem(`kapit.sound.${uid}`) === 'on'
    } catch {
      return false
    }
  },
  set(uid, on) {
    try {
      localStorage.setItem(`kapit.sound.${uid}`, on ? 'on' : 'off')
    } catch {
      // Not remembered; it still works for this visit.
    }
  },
}

function ready() {
  return audio && audio.state === 'running'
}

// All sounds go through one compressor so they can be loud without
// crackling or distorting on laptop speakers.
let master = null
function out() {
  if (!master) {
    const comp = audio.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.knee.value = 6
    comp.ratio.value = 8
    comp.attack.value = 0.003
    comp.release.value = 0.15
    const gain = audio.createGain()
    gain.gain.value = 1.6
    comp.connect(gain).connect(audio.destination)
    master = comp
  }
  return master
}

// Short tone with a quick fade in/out (no clicks).
function tone({ freq, type = 'square', at, dur, vol = 0.5 }) {
  const t = audio.currentTime + at
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = type
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  gain.gain.setValueAtTime(vol, t + dur - 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(out())
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

// CRITICAL: loud fire-truck / ambulance siren. Three fast up-down sweeps
// (about 3 seconds) from two slightly detuned voices for a fuller sound.
export function playSiren() {
  if (!ready()) return
  const t0 = audio.currentTime
  const sweeps = 3
  const half = 0.5
  const end = t0 + sweeps * half * 2
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(0.6, t0 + 0.04)
  gain.gain.setValueAtTime(0.6, end - 0.08)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 3200
  filter.connect(gain).connect(out())
  ;[
    ['sawtooth', 0],
    ['square', 7],
  ].forEach(([type, detune]) => {
    const osc = audio.createOscillator()
    osc.type = type
    osc.detune.value = detune
    osc.frequency.setValueAtTime(600, t0)
    for (let i = 0; i < sweeps; i++) {
      const t = t0 + i * half * 2
      osc.frequency.exponentialRampToValueAtTime(1500, t + half)
      osc.frequency.exponentialRampToValueAtTime(600, t + half * 2)
    }
    osc.connect(filter)
    osc.start(t0)
    osc.stop(end + 0.05)
  })
}

// NEW EMERGENCY (not critical): urgent pager-style "beep-beep-beep" in two
// tones, played twice (about 1.6 seconds).
export function playUrgent() {
  if (!ready()) return
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 3; i++) {
      const at = round * 0.85 + i * 0.22
      tone({ freq: i % 2 ? 1400 : 1050, at, dur: 0.14, vol: 0.55 })
    }
  }
}

// COMPLAINT, and to confirm the sound is on: clear two-tone "ding-dong".
export function playChime() {
  if (!ready()) return
  tone({ freq: 1175, type: 'triangle', at: 0, dur: 0.45, vol: 0.7 })
  tone({ freq: 880, type: 'triangle', at: 0.3, dur: 0.6, vol: 0.7 })
}

export function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    new Notification(title, { body, tag: 'kapit-report' })
  } catch {
    // Some browsers only allow notifications from a service worker.
  }
}
