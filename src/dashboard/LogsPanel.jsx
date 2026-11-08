import { useContext, useEffect, useMemo, useState } from 'react'
import { History } from 'lucide-react'
import { LangContext, useT } from '../i18n'
import { watchLogs } from '../services/logs'
import { clock } from './time'

// Which dictionary a log's value comes from, per action.
const VALUE_KEYS = {
  'report.status': (v) => `dash.status.${v}`,
  'report.encode': (v) => `type.${v}`,
  'alert.post': (v) => `alertLevel.${v}`,
  'staff.add': (v) => `dash.role.${v}`,
  'staff.role': (v) => `dash.role.${v}`,
}

// Super Admin, Kapitan and Admin: everything done on the dashboard.
export default function LogsPanel({ onClose }) {
  const t = useT()
  const { lang } = useContext(LangContext)
  const [logs, setLogs] = useState(null)
  const [failed, setFailed] = useState(false)
  const [person, setPerson] = useState('all')

  useEffect(
    () =>
      watchLogs(setLogs, (err) => {
        console.error('Kapit: hindi ma-load ang logs', err)
        setFailed(true)
      }),
    [],
  )

  const people = useMemo(() => [...new Set((logs ?? []).map((l) => l.byName).filter(Boolean))].sort(), [logs])
  const shown = (logs ?? []).filter((l) => person === 'all' || l.byName === person)

  const describe = (l) => {
    const valueKey = VALUE_KEYS[l.action]
    return t(`log.${l.action}`, {
      code: l.code ?? '',
      target: l.target ?? '',
      value: l.value ? (valueKey ? t(valueKey(l.value)) : l.value) : '',
      text: l.text ?? '',
    })
  }

  return (
    <section className="dash-encode">
      <div className="dash-login-top">
        <h2 className="dash-line">
          <History size={20} aria-hidden="true" /> {t('log.title')}
        </h2>
        <button className="dash-btn" onClick={onClose}>{t('close')}</button>
      </div>
      <p className="dash-muted">{t('log.hint')}</p>

      <label className="dash-field narrow">
        <span>{t('log.person')}</span>
        <select value={person} onChange={(e) => setPerson(e.target.value)}>
          <option value="all">{t('log.everyone')}</option>
          {people.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </label>

      {failed && <p className="dash-error">{t('dash.loadFailed')}</p>}
      {logs === null && !failed && <p className="dash-muted">{t('dash.loading')}</p>}
      {logs !== null && shown.length === 0 && <p className="dash-muted">{t('log.empty')}</p>}

      <ol className="log-list">
        {shown.map((l) => (
          <li key={l.id}>
            <time>{clock(l.at, lang)}</time>
            <span>
              <strong>{l.byName || '—'}</strong> {describe(l)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
