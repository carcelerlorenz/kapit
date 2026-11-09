import { useContext, useEffect, useRef, useState } from 'react'
import { LangContext, localeOf, useT } from '../i18n'
import { BARANGAY, COMPLAINTS_PER_DAY, HOLD_MS, TEST_VERSION } from '../config'
import { buildSafeSmsBody, reportsLeftToday, saveCheckin, smsHref, watchMyReports } from '../services/reports'
import { watchActiveAlerts } from '../services/alerts'
import { ALERT_ICONS } from '../components/alertIcons'
import { isOpenStatus, statusLabel } from './statusLabel'
import TypeIcon from '../components/TypeIcon'
import { TYPE_COLORS } from '../components/typeIcons'
import { Check, ChevronRight, ClipboardList, Download, Lock, Mail, Megaphone, ShieldCheck, Siren, TriangleAlert } from 'lucide-react'
import { promptInstall, watchInstallable } from '../install'
import TopBar from '../components/TopBar'

export default function Home({ onEmergency, onComplaint, onPrivacy, onOpenReport, onMyReports }) {
  const t = useT()
  const [progress, setProgress] = useState(0)
  const [safe, setSafe] = useState(null) // null | 'sending' | 'done' | { failed, location }
  const timer = useRef(null)
  const [mine, setMine] = useState([])
  const [alerts, setAlerts] = useState(null) // null = not loaded (or offline)
  const [canInstall, setCanInstall] = useState(false) // Chrome says Kapit can be installed
  useEffect(() => watchInstallable(setCanInstall), [])
  const [complaintLimit, setComplaintLimit] = useState(false) // tapped Reklamo after today's limit
  const { lang } = useContext(LangContext)

  // Announcements and warnings from the barangay, live.
  useEffect(() => watchActiveAlerts(setAlerts), [])

  // Reports sent from this phone, so the resident can follow them later.
  useEffect(() => watchMyReports(setMine), [])
  const active = mine.find((r) => r.synced !== false && isOpenStatus(r.status))

  // Press and hold to avoid accidental reports from pockets or kids.
  const startHold = () => {
    const start = Date.now()
    navigator.vibrate?.(50)
    timer.current = setInterval(() => {
      const value = Math.min((Date.now() - start) / HOLD_MS, 1)
      setProgress(value)
      if (value === 1) {
        clearInterval(timer.current)
        navigator.vibrate?.([100, 50, 100])
        onEmergency()
      }
    }, 30)
  }

  const stopHold = () => {
    clearInterval(timer.current)
    setProgress(0)
  }

  const sendSafe = async () => {
    if (safe) return
    setSafe('sending')
    const result = await saveCheckin()
    navigator.vibrate?.(100)
    setSafe(result.synced === false ? { failed: true, location: result.location } : 'done')
  }

  return (
    <>
      <TopBar showLang />
      {TEST_VERSION && (
        <p className="banner warn test-banner" role="note">
          <span className="banner-icon" aria-hidden="true"><TriangleAlert size={20} strokeWidth={2.5} /></span>
          {t('testBanner')}
        </p>
      )}
      {/* Barangay announcements: full width, right under the top bar. */}
      {alerts?.length > 0 && (
        <div className="home-alerts">
          {alerts?.map((a) => {
            const Icon = ALERT_ICONS[a.level] ?? ALERT_ICONS.info
            return (
              <div key={a.id} className={`brgy-alert a-${a.level}`} role={a.level === 'danger' ? 'alert' : 'status'}>
                <span className="banner-icon" aria-hidden="true"><Icon size={20} strokeWidth={2.5} /></span>
                <div>
                  <strong>{t(`alertLevel.${a.level}`)}</strong>
                  <p>{a.message}</p>
                  <small>
                    {t('alertFrom', {
                      time: a.createdAt.toLocaleString(localeOf(lang), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
                    })}
                  </small>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <div className="home">
        <section className="hero">
          <p className="hero-question">{t('heroQuestion')}</p>
          <button
            className="sos"
            style={{ '--progress': progress }}
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={`${t('emergency')}. ${t('holdHint')}`}
          >
            <Siren size={52} strokeWidth={2.25} aria-hidden="true" />
            <span className="sos-text">{t('emergency')}</span>
            <span className="sos-hint">{progress > 0 ? t('holdKeep') : t('holdHint')}</span>
          </button>
        </section>

        <section className="home-side">
          {safe === 'done' && (
            <p className="banner ok safe-done" role="status">
              <span className="banner-icon" aria-hidden="true"><ShieldCheck size={20} strokeWidth={2.5} /></span>
              {t('safeDone')}
            </p>
          )}
          {safe?.failed && (
            <p className="banner warn" role="alert">
              <span className="banner-icon" aria-hidden="true"><TriangleAlert size={20} strokeWidth={2.5} /></span>
              {t('safeFailed')}
            </p>
          )}

          {/* The two main buttons right under Emergency, so they fit on short screens. */}
          <div className="action-grid">
            {(safe === null || safe === 'sending') && (
              <button className="action-tile safe" onClick={sendSafe} disabled={safe === 'sending'}>
                <span className="tile-icon" aria-hidden="true"><ShieldCheck size={32} strokeWidth={2.25} /></span>
                {safe === 'sending' ? t('sending') : t('safe')}
              </button>
            )}
            {safe?.failed && (
              <a
                className="action-tile safe"
                href={smsHref(buildSafeSmsBody(safe.location))}
              >
                <span className="tile-icon" aria-hidden="true"><Mail size={32} strokeWidth={2.25} /></span>
                {t('safeSms')}
              </a>
            )}
            <button
              className="action-tile complaint"
              onClick={() => (reportsLeftToday('complaint') === 0 ? setComplaintLimit(true) : onComplaint())}
            >
              <span className="tile-icon" aria-hidden="true"><Megaphone size={30} strokeWidth={2.25} /></span>
              {t('complaint')}
            </button>
          </div>

          {complaintLimit && (
            <p className="banner warn" role="alert">
              <span className="banner-icon" aria-hidden="true"><TriangleAlert size={20} strokeWidth={2.5} /></span>
              {t('complaintLimit', { n: COMPLAINTS_PER_DAY })}
            </p>
          )}

          {active && (
            <button className="active-report" onClick={() => onOpenReport(active)}>
              <span className="type-icon small colored" style={{ '--c': TYPE_COLORS[active.type] }}>
                <TypeIcon type={active.type} size={24} />
              </span>
              <span className="my-report-text">
                <small>{t('activeReport')}</small>
                <strong>{t(`type.${active.type}`)}</strong>
                <span className={`status-chip s-${active.status}`}>{statusLabel(t, active)}</span>
              </span>
              <span className="active-report-go" aria-label={t('viewStatus')}>
                <span className="go-text">{t('viewStatus')}</span> <ChevronRight size={24} aria-hidden="true" />
              </span>
            </button>
          )}

          {alerts?.length === 0 && (
            <p className="alert-none-line">
              <Check size={18} strokeWidth={3} aria-hidden="true" /> {t('noAlerts')}
            </p>
          )}

          {mine.length > 0 && (
            <button className="big-btn" onClick={onMyReports}>
              <span className="btn-icon" aria-hidden="true"><ClipboardList size={22} /></span>
              {t('myReports')} ({mine.length})
            </button>
          )}

          {canInstall && (
            <button className="big-btn" onClick={promptInstall}>
              <span className="btn-icon" aria-hidden="true"><Download size={22} /></span>
              {t('installApp')}
            </button>
          )}

          <button className="link-btn" onClick={onPrivacy}>
            <Lock size={18} aria-hidden="true" /> {t('privacy.link')}
          </button>
        </section>
      </div>
    </>
  )
}
