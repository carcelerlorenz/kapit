import { useEffect } from 'react'
import { Eye, Siren, X } from 'lucide-react'
import { useT } from '../i18n'
import TypeIcon from '../components/TypeIcon'
import { TYPE_COLORS } from '../components/typeIcons'

const AUTO_HIDE_MS = 20000

// Pop-up cards at the top of the dashboard for each new report.
// Critical ones stay until someone opens or closes them; others fade after 20s.
export default function ReportToasts({ toasts, onView, onDismiss }) {
  const t = useT()

  useEffect(() => {
    const timers = toasts
      .filter((r) => r.priority !== 'critical')
      .map((r) => setTimeout(() => onDismiss(r.docId), AUTO_HIDE_MS - (Date.now() - r.shownAt)))
    return () => timers.forEach(clearTimeout)
  }, [toasts, onDismiss])

  if (toasts.length === 0) return null
  return (
    <div className="dash-toasts" role="region" aria-live="assertive" aria-label={t('dash.toastRegion')}>
      {toasts.map((r) => {
        const critical = r.priority === 'critical'
        const title = critical
          ? t('dash.toastCritical', { type: t(`type.${r.type}`) })
          : r.kind === 'complaint'
            ? t('dash.toastComplaint', { type: t(`type.${r.type}`) })
            : t('dash.toastNew', { type: t(`type.${r.type}`) })
        return (
          <div key={r.docId} className={`dash-toast ${critical ? 'critical' : ''}`} role={critical ? 'alert' : 'status'}>
            <span className="dash-toast-icon" style={{ '--c': TYPE_COLORS[r.type] }}>
              {critical ? <Siren size={20} aria-hidden="true" /> : <TypeIcon type={r.type} size={20} />}
            </span>
            <div className="dash-toast-text">
              <strong>{title}</strong>
              <span>
                #{r.code}
                {(r.notes || r.address) && ` · ${r.notes || r.address}`}
              </span>
            </div>
            <button className="dash-btn primary" onClick={() => onView(r.docId)}>
              <Eye size={16} aria-hidden="true" /> {t('dash.toastView')}
            </button>
            <button className="dash-toast-close" onClick={() => onDismiss(r.docId)} aria-label={t('close')}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
