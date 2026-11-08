import { useContext, useEffect, useState } from 'react'
import { Info, Megaphone } from 'lucide-react'
import { ALERT_ICONS } from '../components/alertIcons'
import { LangContext, useT } from '../i18n'
import { ALERT_LEVELS, endAlert, postAlert, watchActiveAlerts } from '../services/alerts'
import { clock } from './time'
import { logAction } from '../services/logs'

// Staff post announcements and warnings that appear on every resident's Home.
export default function AlertsPanel({ onClose }) {
  const t = useT()
  const { lang } = useContext(LangContext)
  const [alerts, setAlerts] = useState([])
  const [level, setLevel] = useState('warning')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => watchActiveAlerts((list) => setAlerts(list ?? [])), [])

  const post = async (e) => {
    e.preventDefault()
    if (!message.trim()) return
    setBusy(true)
    setFailed(false)
    try {
      await postAlert({ level, message })
      logAction('alert.post', { value: level, text: message.trim() })
      setMessage('')
    } catch (err) {
      console.error('Kapit: hindi na-post ang babala', err)
      setFailed(true)
    }
    setBusy(false)
  }

  const end = async (id, text) => {
    if (!window.confirm(t('dash.alertConfirmEnd'))) return
    try {
      await endAlert(id)
      logAction('alert.end', { text })
    } catch (err) {
      console.error('Kapit: hindi natapos ang babala', err)
      setFailed(true)
    }
  }

  return (
    <section className="dash-encode">
      <div className="dash-login-top">
        <h2 className="dash-line">
          <Megaphone size={22} aria-hidden="true" /> {t('dash.alerts')}
        </h2>
        <button className="dash-btn" onClick={onClose}>{t('close')}</button>
      </div>

      <form className="alert-form" onSubmit={post}>
        <fieldset>
          <legend>{t('dash.alertLevel')}</legend>
          <div className="dash-choices">
            {ALERT_LEVELS.map((l) => {
              const Icon = ALERT_ICONS[l]
              return (
                <button
                  key={l}
                  type="button"
                  className={`dash-btn alert-choice a-${l} ${level === l ? 'chosen' : ''}`}
                  aria-pressed={level === l}
                  onClick={() => setLevel(l)}
                >
                  <Icon size={18} aria-hidden="true" /> {t(`alertLevel.${l}`)}
                </button>
              )
            })}
          </div>
        </fieldset>
        <label className="dash-field">
          <span>{t('dash.alertMessage')}</span>
          <textarea
            rows="3"
            maxLength={300}
            required
            value={message}
            placeholder={t('dash.alertPlaceholder')}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        {failed && <p className="dash-error" role="alert">{t('dash.saveFailed')}</p>}
        <div className="dash-actions">
          <button className="dash-btn primary" type="submit" disabled={busy || !message.trim()}>
            {busy ? t('dash.saving') : t('dash.alertPost')}
          </button>
        </div>
      </form>

      <p className="dash-muted">{t('dash.alertActive')}</p>
      {alerts.length === 0 && <p className="dash-muted">{t('dash.alertNone')}</p>}
      <ul className="staff-list">
        {alerts.map((a) => {
          const Icon = ALERT_ICONS[a.level] ?? Info
          return (
            <li key={a.id} className={`alert-row a-${a.level}`}>
              <Icon size={22} aria-hidden="true" />
              <div>
                <strong>{t(`alertLevel.${a.level}`)}</strong> · <span className="dash-muted">{clock(a.createdAt, lang)}</span>
                <p>{a.message}</p>
              </div>
              <button className="dash-btn" onClick={() => end(a.id, a.message)}>{t('dash.alertEnd')}</button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
