import { useContext, useEffect, useRef, useState } from 'react'
import { LangContext, useT } from '../i18n'
import {
  Ban, Check, CircleCheck, Ellipsis, House, MapPin, Smartphone, Truck, TriangleAlert, Undo2, User, Users, X, Trash2,
} from 'lucide-react'
import TypeIcon from '../components/TypeIcon'
import ReportPhoto from './ReportPhoto'
import { blockPhone, deleteReport, setReportStatus, unblockPhone } from '../services/staff'
import { logAction } from '../services/logs'
import { clock, timeAgo } from './time'

// Which buttons each status shows: [next status, label key, style, icon].
const ACTIONS = {
  pending: [
    ['verified', 'dash.action.verify', 'primary', Check],
    ['rejected', 'dash.action.reject', '', X],
  ],
  verified: [
    ['dispatched', 'dash.action.dispatch', 'primary', Truck],
    ['rejected', 'dash.action.reject', '', X],
  ],
  dispatched: [['resolved', 'dash.action.resolve', 'primary', CircleCheck]],
  resolved: [['pending', 'dash.action.reopen', '', Undo2]],
  rejected: [['pending', 'dash.action.reopen', '', Undo2]],
}

// Many emergencies in one day from the same phone: staff should check them carefully.
const MANY_EMERGENCIES = 3

// phone: { code, total, rejected } for reports sent from a resident's phone.
// nth: which emergency this is from that phone today.
// blocked: that phone is blocked; canBlock: this account may block phones.
export default function ReportCard({
  report, phone, nth, blocked, canBlock, selected, alarm, canDelete, onSelect, onPhone, onChanged,
}) {
  const t = useT()
  const { lang } = useContext(LangContext)
  const ref = useRef(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false) // the "⋯" menu: Block phone, Delete
  const menuRef = useRef(null)
  const hasMenu = Boolean((phone && canBlock) || canDelete)

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selected])

  // Close the menu on a click elsewhere or Escape.
  useEffect(() => {
    if (!menuOpen) return
    const outside = (e) => {
      if (!menuRef.current?.contains(e.target)) setMenuOpen(false)
    }
    const escape = (e) => e.key === 'Escape' && setMenuOpen(false)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [menuOpen])

  const change = async (status) => {
    if (status === 'rejected' && !window.confirm(t('dash.confirmReject'))) return
    setBusy(true)
    setFailed(false)
    try {
      await setReportStatus(report.docId, status, report)
      logAction('report.status', { code: report.code, value: status })
      onChanged({ docId: report.docId, code: report.code, from: report.status, to: status })
    } catch (err) {
      console.error('Kapit: hindi na-save ang status', err)
      setFailed(true)
    }
    setBusy(false)
  }

  const remove = async () => {
    if (!window.confirm(t('dash.confirmDeleteReport', { code: report.code }))) return
    setBusy(true)
    setFailed(false)
    try {
      await deleteReport(report.docId)
      logAction('report.delete', { code: report.code })
    } catch (err) {
      console.error('Kapit: hindi nabura ang report', err)
      setFailed(true)
      setBusy(false)
    }
  }

  const toggleBlock = async () => {
    const block = !blocked
    if (!window.confirm(t(block ? 'dash.confirmBlock' : 'dash.confirmUnblock', { code: phone.code }))) return
    setBusy(true)
    setFailed(false)
    try {
      if (block) await blockPhone(report.reporterUid, phone.code)
      else await unblockPhone(report.reporterUid)
      logAction(block ? 'phone.block' : 'phone.unblock', { target: phone.code, code: report.code })
    } catch (err) {
      console.error('Kapit: hindi na-block/unblock ang phone', err)
      setFailed(true)
    }
    setBusy(false)
  }

  const loc = report.location
  const mapsUrl = loc ? `https://www.google.com/maps?q=${loc.lat},${loc.lng}` : null

  return (
    <article
      ref={ref}
      className={`dash-card p-${report.priority} ${selected ? 'selected' : ''} ${alarm ? 'alarm' : ''}`}
      onClick={() => onSelect(report.docId)}
    >
      <div className="dash-card-top">
        <strong className="dash-type">
          <span className="dash-type-icon"><TypeIcon type={report.type} size={22} /></span> {t(`type.${report.type}`)}
        </strong>
        {report.kind === 'complaint' ? (
          <span className="dash-badge complaint">{t('dash.kind.complaint')}</span>
        ) : (
          <span className={`dash-badge p-${report.priority}`}>{t(`priority.${report.priority}`)}</span>
        )}
        <span className={`dash-badge s-${report.status}`}>{t(`dash.status.${report.status}`)}</span>
        {/* Rarely used, so kept out of the way: Block phone and Delete */}
        {hasMenu && (
          <div className="dash-more" ref={menuRef} onClick={(e) => e.stopPropagation()}>
            <button
              className="dash-more-btn"
              aria-label={t('dash.more')}
              title={t('dash.more')}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              disabled={busy}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <Ellipsis size={20} aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className="dash-menu" role="menu">
                {phone && canBlock && (
                  <button
                    role="menuitem"
                    className={blocked ? '' : 'danger'}
                    onClick={() => {
                      setMenuOpen(false)
                      toggleBlock()
                    }}
                  >
                    <Ban size={16} aria-hidden="true" /> {t(blocked ? 'dash.unblock' : 'dash.block')}
                  </button>
                )}
                {canDelete && (
                  <button
                    role="menuitem"
                    className="danger"
                    onClick={() => {
                      setMenuOpen(false)
                      remove()
                    }}
                  >
                    <Trash2 size={16} aria-hidden="true" /> {t('dash.deleteReport')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <p className="dash-muted">
        #{report.code} · {timeAgo(report.createdAt, lang)} ({clock(report.createdAt, lang)}) ·{' '}
        {t(`dash.source.${report.source}`)}
      </p>
      {phone && (
        <p className="dash-muted dash-line">
          <Smartphone size={18} aria-hidden="true" />
          <button
            className="dash-link"
            title={t('dash.phoneFilterHint')}
            onClick={(e) => {
              e.stopPropagation()
              onPhone(report.reporterUid)
            }}
          >
            {t('dash.phone', { code: phone.code })}
          </button>
          · {t('dash.phoneReports', { n: phone.total })}
          {phone.rejected > 0 && <span className="dash-warn">· {t('dash.phoneRejected', { n: phone.rejected })}</span>}
          {blocked && <span className="dash-badge blocked"><Ban size={12} aria-hidden="true" /> {t('dash.blocked')}</span>}
        </p>
      )}
      {nth >= MANY_EMERGENCIES && (
        <p className="dash-warn dash-line"><TriangleAlert size={18} aria-hidden="true" /> {t('dash.manyToday', { n: nth })}</p>
      )}
      {report.people > 1 && (
        <p className="dash-line"><Users size={18} aria-hidden="true" /> {t('dash.people', { n: report.people })}</p>
      )}
      {report.notes && <p className="dash-notes">“{report.notes}”</p>}
      {report.address && <p className="dash-line"><House size={18} aria-hidden="true" /> {report.address}</p>}
      {(report.reporterName || report.contact) && (
        <p className="dash-line">
          <User size={18} aria-hidden="true" /> {report.reporterName}{' '}
          {report.contact && (
            <a href={`tel:${report.contact}`} onClick={(e) => e.stopPropagation()}>
              {report.contact}
            </a>
          )}
        </p>
      )}
      {mapsUrl ? (
        <p className="dash-line">
          <MapPin size={18} aria-hidden="true" />{' '}
          <a href={mapsUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            {t('dash.openMap')}
          </a>
          {loc.accuracy ? ` (±${loc.accuracy} m)` : ''}
        </p>
      ) : (
        !report.address && (
          <p className="dash-warn">
            {t('dash.noLocation')}
          </p>
        )
      )}
      {report.hasPhoto && <ReportPhoto docId={report.docId} />}

      <div className="dash-actions">
        {(ACTIONS[report.status] ?? []).map(([next, label, style, icon]) => {
          const Icon = icon
          return (
            <button
              key={next}
              className={`dash-btn ${style}`}
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation()
                change(next)
              }}
            >
              <Icon size={18} strokeWidth={2.5} aria-hidden="true" /> {t(label)}
            </button>
          )
        })}
      </div>
      {failed && <p className="dash-error" role="alert">{t('dash.updateFailed')}</p>}
    </article>
  )
}
