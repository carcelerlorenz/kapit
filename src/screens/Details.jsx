import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { AUTO_SEND_SECONDS, BARANGAY, COMPLAINTS_PER_DAY, EMERGENCIES_PER_DAY } from '../config'
import { buildSmsBody, reportsLeftToday, saveReport, smsHref } from '../services/reports'
import SafetyNet from '../components/SafetyNet'
import MediaPreview from '../components/MediaPreview'
import { Camera, Check, FileText, House, Mail, MapPin, Phone, RotateCw, Send, TriangleAlert, X } from 'lucide-react'
import TopBar from '../components/TopBar'
import TypeIcon from '../components/TypeIcon'
import { TYPE_COLORS } from '../components/typeIcons'

const LocationMap = lazy(() => import('../components/LocationMap'))

const LOCATE_TIMEOUT_MS = 15000
const WAIT_FOR_GPS_MS = 10000 // tapping Send while still locating waits this long at most
const ROUGH_ACCURACY_M = 100 // farther than this, ask them to describe the place

// kind 'emergency': auto-sends after a countdown, up to EMERGENCIES_PER_DAY a day.
// kind 'complaint' (reklamo): never auto-sends, and only COMPLAINTS_PER_DAY a day.
// Over the limit, or from a phone blocked by staff, it shows only a notice and
// a Home button.
export default function Details({ kind = 'emergency', type, onBack, onHome, onSent }) {
  const t = useT()
  const isComplaint = kind === 'complaint'
  const [location, setLocation] = useState(null)
  const [locState, setLocState] = useState('locating') // locating | ok | fail
  const [waitingGps, setWaitingGps] = useState(false)
  const [gpsTry, setGpsTry] = useState(0) // "Subukan ulit" starts the GPS again
  // Latest values for send(), which may wait for the GPS.
  const latest = useRef({ location: null, locState: 'locating' })
  useEffect(() => {
    latest.current = { location, locState }
  }, [location, locState])
  const [media, setMedia] = useState(null) // photo or video File
  const [notes, setNotes] = useState('')
  const people = 1 // no longer asked; kept for the report format
  const [secondsLeft, setSecondsLeft] = useState(AUTO_SEND_SECONDS)
  const [sending, setSending] = useState(false)
  // Why sending from the app stopped: null | 'complaintLimit' | 'emergencyLimit' | 'blocked'.
  // Known right away for complaints. Emergencies are checked when sending,
  // since staff verifying one gives it back.
  const [stopped, setStopped] = useState(() =>
    isComplaint && reportsLeftToday(kind) === 0 ? 'complaintLimit' : null,
  )
  const [online, setOnline] = useState(navigator.onLine)
  const [away, setAway] = useState(document.hidden) // in the camera or another app

  const roughLocation = location && location.accuracy > ROUGH_ACCURACY_M

  // Location is read only while this screen is open, so the pin gets more
  // exact while the resident adds details. It stops once the report is sent
  // or they leave this screen. No tracking after that.
  useEffect(() => {
    if (stopped) return // can't send, so don't read the location
    if (!navigator.geolocation) {
      setLocState('fail')
      return
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        }
        // Keep the most exact reading.
        setLocation((prev) => (prev && prev.accuracy < next.accuracy ? prev : next))
        setLocState('ok')
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setLocState('fail')
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    )
    // Give up waiting after 15s so auto-send isn't held forever.
    const giveUp = setTimeout(() => setLocState((s) => (s === 'locating' ? 'fail' : s)), LOCATE_TIMEOUT_MS)
    return () => {
      navigator.geolocation.clearWatch(watchId)
      clearTimeout(giveUp)
    }
  }, [stopped, gpsTry])

  // Start signing in to Firebase now so sending is faster.
  useEffect(() => {
    import('../services/firebase').then((m) => m.warmUp()).catch(() => {})
  }, [])

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  // Pause the countdown while the camera or another app is open, and give the
  // full time again when they come back.
  useEffect(() => {
    const update = () => {
      setAway(document.hidden)
      if (!document.hidden) setSecondsLeft(AUTO_SEND_SECONDS)
    }
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  const send = async () => {
    if (sending) return
    setSending(true)
    // Still looking for the location: give the GPS a few more seconds, since
    // staff can't find a report without it.
    if (!latest.current.location && latest.current.locState === 'locating') {
      setWaitingGps(true)
      const start = Date.now()
      while (!latest.current.location && latest.current.locState === 'locating' && Date.now() - start < WAIT_FOR_GPS_MS) {
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
      setWaitingGps(false)
    }
    const saved = await saveReport({ kind, type, notes, people, location: latest.current.location, photo: media })
    if (saved.stopped) {
      setSending(false)
      setStopped(saved.stopped)
      navigator.vibrate?.([200, 100, 200])
      return
    }
    navigator.vibrate?.(200)
    onSent({ ...saved, media })
  }

  // Auto-send countdown, for when the resident can't continue. Every tap or
  // keystroke starts it over, so it never sends while they're still adding
  // details, but it always sends on its own once they stop.
  useEffect(() => {
    if (isComplaint || sending || stopped || away) return
    if (secondsLeft === 0) {
      if (locState === 'locating') return // wait for the location (max 15s)
      send()
      return
    }
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(id)
  })

  const restartCountdown = () => setSecondsLeft(AUTO_SEND_SECONDS)

  // Can't send from the app: show why, and a way back home. Nothing else.
  if (stopped) {
    const message =
      stopped === 'complaintLimit'
        ? t('complaintLimit', { n: COMPLAINTS_PER_DAY })
        : stopped === 'blocked'
          ? t('phoneBlocked')
          : t('emergencyLimit', { n: EMERGENCIES_PER_DAY })
    return (
      <>
        <TopBar onBack={onBack} />
        <section className="screen stopped-screen">
          <div className="chosen-type">
            <span className="type-icon colored" style={{ '--c': TYPE_COLORS[type] }}>
              <TypeIcon type={type} size={30} />
            </span>
            <h2 className="title">{t(`type.${type}`)}</h2>
          </div>
          <p className="banner warn" role="alert">
            <span className="banner-icon" aria-hidden="true"><TriangleAlert size={20} strokeWidth={2.5} /></span>
            {message}
          </p>
          <button className="big-btn" onClick={onHome}>
            <span className="btn-icon" aria-hidden="true"><House size={22} /></span>
            {t('home')}
          </button>
        </section>
      </>
    )
  }

  const smsLink = smsHref(buildSmsBody({ kind, type, location, notes }))

  return (
    <>
      <TopBar onBack={onBack} />
      <section className="screen has-send-bar">
        <div className="chosen-type">
          <span className="type-icon colored" style={{ '--c': TYPE_COLORS[type] }}>
            <TypeIcon type={type} size={30} />
          </span>
          <h2 className="title">{t(`type.${type}`)}</h2>
        </div>

        <div className="details-grid">
          <div className={`card loc loc-${roughLocation ? 'rough' : locState}`} role="status">
            <p className="card-title">
              <MapPin size={20} aria-hidden="true" /> {t('locationTitle')}
            </p>
            <p className="loc-status">
              {locState === 'locating' && t('locating')}
              {locState === 'ok' && !roughLocation && <Check size={22} strokeWidth={3} aria-hidden="true" />}
              {(roughLocation || (locState === 'fail' && !location)) && <TriangleAlert size={22} aria-hidden="true" />}
              {locState === 'ok' && (roughLocation ? t('locationRough') : t('locationOk'))}
              {locState === 'fail' && !location && t('locationOff')}
            </p>
            {/* No GPS: show how to turn Location on, and try again. */}
            {locState === 'fail' && !location && (
              <div className="loc-help">
                <p>{t('locationOffHelp')}</p>
                <button
                  className="big-btn"
                  onClick={() => {
                    restartCountdown()
                    setLocState('locating')
                    setGpsTry((n) => n + 1)
                  }}
                >
                  <span className="btn-icon" aria-hidden="true"><RotateCw size={22} /></span>
                  {t('locationRetry')}
                </button>
              </div>
            )}
            {location && (
              <>
                <SafetyNet>
                  <Suspense fallback={<div className="loc-map" />}>
                    <LocationMap location={location} label={t('mapLabel')} />
                  </Suspense>
                </SafetyNet>
                <p className="loc-accuracy">{t('locationAccuracy', { m: location.accuracy })}</p>
              </>
            )}
          </div>

          <div className="card">
            <p className="card-title">
              <FileText size={20} aria-hidden="true" /> {t('details')}
            </p>

            {media && (
              <div className="media-box">
                <MediaPreview file={media} label={t('mediaLabel')} />
                <button
                  className="big-btn"
                  onClick={() => {
                    restartCountdown()
                    setMedia(null)
                  }}
                >
                  <X size={24} aria-hidden="true" /> {t('removeMedia')}
                </button>
              </div>
            )}

            <label className="big-btn file-btn">
              <span className="btn-icon" aria-hidden="true"><Camera size={22} /></span>
              {media ? t('changeMedia') : t('addMedia')}
              <input
                type="file"
                accept="image/*,video/*"
                onClick={restartCountdown}
                onChange={(e) => {
                  restartCountdown()
                  if (e.target.files[0]) setMedia(e.target.files[0])
                  e.target.value = ''
                }}
              />
            </label>

            <label className="field">
              <span>{isComplaint ? t('complaintNotes') : t('notes')}</span>
              <textarea
                rows="2"
                value={notes}
                placeholder={isComplaint ? t('complaintPlaceholder') : t('notesPlaceholder')}
                onFocus={restartCountdown}
                onChange={(e) => {
                  restartCountdown()
                  setNotes(e.target.value)
                }}
              />
            </label>

          </div>

        </div>

        {import.meta.env.VITE_RECAPTCHA_SITE_KEY && (
          <p className="recaptcha-note">
            {t('recaptchaNote')}{' '}
            <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">{t('privacy')}</a>
            {' · '}
            <a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">{t('terms')}</a>
          </p>
        )}
      </section>

      <div className="send-bar">
        <div className="send-bar-inner">
          {online ? (
            <>
              {!sending && !isComplaint && (
                <div className="countdown" aria-hidden="true">
                  <span style={{ width: `${(secondsLeft / AUTO_SEND_SECONDS) * 100}%` }} />
                </div>
              )}
              <button className="send-btn" onClick={send} disabled={sending}>
                {!sending && <Send size={28} strokeWidth={2.5} aria-hidden="true" />}
                {waitingGps ? t('locating') : sending ? t('sending') : isComplaint ? t('complaintSend') : t('send')}
              </button>
              <p className="send-note" aria-live="polite">
                {sending ? '' : isComplaint ? t('complaintAnon') : t('autoSend', { s: secondsLeft })}
              </p>
            </>
          ) : (
            <>
              {/* No internet. Emergencies: call or text; either one (or the
                  countdown) also saves the report, which goes to the barangay
                  by itself once the internet is back. Complaints just wait. */}
              {isComplaint ? (
                <>
                  <p className="send-note">{t('offlineComplaint')}</p>
                  <button className="send-btn" onClick={send} disabled={sending}>
                    <Send size={28} strokeWidth={2.5} aria-hidden="true" /> {t('complaintSend')}
                  </button>
                </>
              ) : (
                <>
                  <p className="send-note">{t('offlineChoices')}</p>
                  <a className="send-btn" href={`tel:${BARANGAY.hotline}`} onClick={() => send()}>
                    <Phone size={28} aria-hidden="true" /> {t('callNumber', { number: BARANGAY.hotline })}
                  </a>
                  <a className="big-btn" href={smsLink} onClick={() => send()}>
                    <span className="btn-icon" aria-hidden="true"><Mail size={22} /></span>
                    {t('textLocation')}
                  </a>
                  {BARANGAY.hotline !== '911' && (
                    <a className="link-btn" href="tel:911" onClick={() => send()}>{t('callNumber', { number: '911' })}</a>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}
