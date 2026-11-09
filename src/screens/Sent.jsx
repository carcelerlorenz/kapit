import { lazy, Suspense, useContext, useEffect, useState } from 'react'
import { LangContext, localeOf, useT } from '../i18n'
import { BARANGAY } from '../config'
import { buildSmsBody, smsHref, watchReportStatus } from '../services/reports'
import MediaPreview from '../components/MediaPreview'
import { Check, House, Mail, MapPin, Phone, TriangleAlert } from 'lucide-react'
import SafetyNet from '../components/SafetyNet'
import TopBar from '../components/TopBar'
import { statusLabel } from './statusLabel'

const LocationMap = lazy(() => import('../components/LocationMap'))

const STEPS = ['pending', 'verified', 'dispatched', 'resolved']

export default function Sent({ report, onHome }) {
  const t = useT()
  const { lang } = useContext(LangContext)
  const [status, setStatus] = useState(report.status)
  const [live, setLive] = useState(false)
  // Set when a report saved on the phone goes out later by itself.
  const [docId, setDocId] = useState(report.docId ?? null)

  useEffect(() => {
    if (docId || !report.plannedId) return
    const onSent = (e) => e.detail.plannedId === report.plannedId && setDocId(e.detail.docId)
    window.addEventListener('kapit:sent', onSent)
    return () => window.removeEventListener('kapit:sent', onSent)
  }, [docId, report.plannedId])

  // Follow the report in Firestore so the steps update as the barangay acts.
  useEffect(() => {
    if (!docId) return
    return watchReportStatus(docId, (next) => {
      setStatus(next)
      setLive(true)
    })
  }, [docId])

  useEffect(() => {
    if (status !== report.status) navigator.vibrate?.([150, 100, 150])
  }, [status, report.status])

  const failed = report.synced === false && !docId
  const isComplaint = report.kind === 'complaint'
  const stepLabel = (step) => statusLabel(t, report, step)
  const current = STEPS.indexOf(status)

  const sentAt = new Date(report.createdAt).toLocaleTimeString(localeOf(lang), {
    hour: 'numeric',
    minute: '2-digit',
  })

  return (
    <>
      <TopBar />
      <section className="screen">
        <div className="sent-grid">
          <div className="sent-col">
            <div className="sent-hero">
              <div className={`sent-check ${failed ? 'warn' : ''}`} aria-hidden="true">
                {failed ? <TriangleAlert size={54} strokeWidth={2.5} /> : <Check size={60} strokeWidth={3.5} />}
              </div>
              <h2 className="title">{failed ? t('savedOnPhone') : isComplaint ? t('complaintSent') : t('sent')}</h2>
              <span className="report-chip">
                {t('reportNo', { id: report.id })} · {t(`type.${report.type}`)}
                {!isComplaint && ` · ${t(`priority.${report.priority}`)}`}
              </span>
            </div>

            {failed && (
              <>
                <p className="banner warn" role="alert">
                  <span className="banner-icon" aria-hidden="true"><TriangleAlert size={20} strokeWidth={2.5} /></span>
                  {t('notSyncedLater')}
                </p>
                <a className="send-btn" href={`tel:${BARANGAY.hotline}`}>
                  <Phone size={28} aria-hidden="true" /> {t('callNumber', { number: BARANGAY.hotline })}
                </a>
                <a className="big-btn" href={smsHref(buildSmsBody(report))}>
                  <span className="btn-icon" aria-hidden="true"><Mail size={22} /></span>
                  {t('textLocation')}
                </a>
              </>
            )}

            {status === 'rejected' ? (
              <p className="banner warn" role="status">
                <span className="banner-icon" aria-hidden="true"><TriangleAlert size={20} strokeWidth={2.5} /></span>
                {t('status.rejected')}
              </p>
            ) : (
              <div className="card">
                <div className="card-head">
                  <p className="card-title">{isComplaint ? t('complaintTracker') : t('trackerTitle')}</p>
                  {live && <span className="chip live">{t('live')}</span>}
                </div>
                <ol className="tracker" aria-live="polite">
                  {STEPS.map((step, i) => (
                    <li key={step} className={`${i <= current ? 'done' : ''} ${i === current ? 'current' : ''}`}>
                      <span className="step-dot" aria-hidden="true">{i <= current && <Check size={20} strokeWidth={3.5} />}</span>
                      {stepLabel(step)}
                      {i === 0 && i !== current && <span className="step-time">{sentAt}</span>}
                      {i === current && <span className="now-tag">{t('statusNow')}</span>}
                    </li>
                  ))}
                </ol>
                {live && <p className="muted">{t('liveUpdates')}</p>}
              </div>
            )}

          </div>

          <div className="sent-col">
            {report.location && (
              <div className="card">
                <p className="card-title">
                  <MapPin size={18} aria-hidden="true" /> {t('sentLocation')}
                </p>
                <SafetyNet>
                  <Suspense fallback={<div className="loc-map" />}>
                    <LocationMap location={report.location} label={t('mapLabel')} />
                  </Suspense>
                </SafetyNet>
              </div>
            )}

            {report.media && (
              <div className="card media-box">
                <MediaPreview file={report.media} label={t('mediaLabel')} />
                <p className="media-note">{t('mediaNotUploaded')}</p>
              </div>
            )}

            <button className="big-btn" onClick={onHome}>
              <span className="btn-icon" aria-hidden="true"><House size={22} /></span>
              {t('home')}
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
