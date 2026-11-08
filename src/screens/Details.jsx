import { lazy, Suspense, useEffect, useState } from 'react'
import { useT } from '../i18n'
import { AUTO_SEND_SECONDS, BARANGAY, COMPLAINTS_PER_DAY, EMERGENCIES_PER_DAY } from '../config'
import { buildSmsBody, reportsLeftToday, saveReport } from '../services/reports'
import SafetyNet from '../components/SafetyNet'
import MediaPreview from '../components/MediaPreview'
import { Camera, Check, FileText, House, Mail, MapPin, Phone, Send, TriangleAlert, X } from 'lucide-react'
import TopBar from '../components/TopBar'
import TypeIcon from '../components/TypeIcon'
import { TYPE_COLORS } from '../components/typeIcons'

const LocationMap = lazy(() => import('../components/LocationMap'))

const LOCATE_TIMEOUT_MS = 15000
const ROUGH_ACCURACY_M = 100 // farther than this, ask them to describe the place

// kind 'emergency': auto-sends after a countdown, up to EMERGENCIES_PER_DAY a day.
// kind 'complaint' (reklamo): never auto-sends, and only COMPLAINTS_PER_DAY a day.
// Over the limit, or from a phone blocked by staff, it shows Call and Text
// instead, so a real emergency still reaches the barangay.
export default function Details({ kind = 'emergency', type, onBack, onHome, onSent }) {
  const t = useT()
  const isComplaint = kind === 'complaint'
  const [location, setLocation] = useState(null)
  const [locState, setLocState] = useState('locating') // locating | ok | fail
  const [media, setMedia] = useState(null) // photo or video File
  const [notes, setNotes] = useState('')
  const people = 1 // no longer asked; kept for the report format
  const [secondsLeft, setSecondsLeft] = useState(AUTO_SEND_SECONDS)
  const [sending, setSending] = useState(false)
  // Why sending from the app stopped: null | 'complaintLimit' | 'emergencyLimit' | 'blocked'.
  // Known right away if this phone already reached today's limit.
  const [stopped, setStopped] = useState(() =>
    reportsLeftToday(kind) === 0 ? (isComplaint ? 'complaintLimit' : 'emergencyLimit') : null,
  )
  const [online, setOnline] = useState(navigator.onLine)
  const [away, setAway] = useState(document.hidden) // in the camera or another app

  const roughLocation = location && location.accuracy > ROUGH_ACCURACY_M

  // Location is read only while this screen is open, so the pin gets more
  // exact while the resident adds details. It stops once the report is sent
  // or they leave this screen. No tracking after that.
  useEffect(() => {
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
  }, [])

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
    const saved = await saveReport({ kind, type, notes, people, location, photo: media })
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
    if (isComplaint || sending || stopped || !online || away) return
    if (secondsLeft === 0) {
      if (locState === 'locating') return // wait for the location (max 15s)
      send()
      return
    }
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(id)
  })

  const restartCountdown = () => setSecondsLeft(AUTO_SEND_SECONDS)

  const smsLink = `sms:${BARANGAY.smsNumber}?body=${encodeURIComponent(
    buildSmsBody({ kind, type, location }),
  )}`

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
              {locState === 'fail' && !location && t('locationFail')}
            </p>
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
          {stopped === 'complaintLimit' ? (
            <>
              <p className="banner warn" role="alert">
                <span className="banner-icon" aria-hidden="true"><TriangleAlert size={20} strokeWidth={2.5} /></span>
                {t('complaintLimit', { n: COMPLAINTS_PER_DAY })}
              </p>
              <button className="big-btn" onClick={onHome}>
                <span className="btn-icon" aria-hidden="true"><House size={22} /></span>
                {t('home')}
              </button>
            </>
          ) : stopped ? (
            <>
              <p className="banner warn" role="alert">
                <span className="banner-icon" aria-hidden="true"><TriangleAlert size={20} strokeWidth={2.5} /></span>
                {stopped === 'blocked' ? t('phoneBlocked') : t('emergencyLimit', { n: EMERGENCIES_PER_DAY })}
              </p>
              <a className="send-btn" href={`tel:${BARANGAY.hotline}`}>
                <Phone size={28} aria-hidden="true" /> {t('callBarangay')}
              </a>
              <a className="big-btn" href={smsLink}>
                <span className="btn-icon" aria-hidden="true"><Mail size={22} /></span>
                {t('sendSms')}
              </a>
            </>
          ) : online ? (
            <>
              {!sending && !isComplaint && (
                <div className="countdown" aria-hidden="true">
                  <span style={{ width: `${(secondsLeft / AUTO_SEND_SECONDS) * 100}%` }} />
                </div>
              )}
              <button className="send-btn" onClick={send} disabled={sending}>
                {!sending && <Send size={28} strokeWidth={2.5} aria-hidden="true" />}
                {sending ? t('sending') : isComplaint ? t('complaintSend') : t('send')}
              </button>
              <p className="send-note" aria-live="polite">
                {sending ? '' : isComplaint ? t('complaintAnon') : t('autoSend', { s: secondsLeft })}
              </p>
            </>
          ) : (
            <>
              <p className="send-note">{t('offline')}</p>
              <a className="send-btn" href={smsLink}>
                <Mail size={28} aria-hidden="true" /> {t('sendSms')}
              </a>
            </>
          )}
        </div>
      </div>
    </>
  )
}
