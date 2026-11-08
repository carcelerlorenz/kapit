import { useState } from 'react'
import { useT } from '../i18n'
import { REPORT_TYPES } from '../config'
import TypeIcon from '../components/TypeIcon'
import { encodeReport, MANUAL_SOURCES } from '../services/staff'

// For reports that came by radio, phone call or walk-in.
export default function EncodeForm({ onDone }) {
  const t = useT()
  const [form, setForm] = useState({
    type: null,
    source: 'radio',
    address: '',
    notes: '',
    people: 1,
    reporterName: '',
    contact: '',
  })
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }))

  const submit = async (e) => {
    e.preventDefault()
    if (!form.type) return
    setBusy(true)
    setFailed(false)
    try {
      await encodeReport(form)
      onDone()
    } catch (err) {
      console.error('Kapit: hindi na-save ang encoded report', err)
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <form className="dash-encode" onSubmit={submit}>
      <div className="dash-login-top">
        <h2>{t('dash.encodeTitle')}</h2>
        <button className="dash-btn" type="button" onClick={onDone}>{t('close')}</button>
      </div>

      <fieldset>
        <legend>{t('dash.encodeType')}</legend>
        <div className="dash-choices">
          {REPORT_TYPES.map((type) => (
            <button
              key={type.id}
              type="button"
              className={`dash-btn ${form.type === type.id ? 'chosen' : ''}`}
              aria-pressed={form.type === type.id}
              onClick={() => set('type')(type.id)}
            >
              <TypeIcon type={type.id} size={20} /> {t(`type.${type.id}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>{t('dash.encodeSource')}</legend>
        <div className="dash-choices">
          {MANUAL_SOURCES.map((source) => (
            <button
              key={source}
              type="button"
              className={`dash-btn ${form.source === source ? 'chosen' : ''}`}
              aria-pressed={form.source === source}
              onClick={() => set('source')(source)}
            >
              {t(`dash.source.${source}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="dash-field">
        <span>{t('dash.address')}</span>
        <input required maxLength={200} value={form.address} onChange={(e) => set('address')(e.target.value)} />
      </label>
      <label className="dash-field">
        <span>{t('dash.notes')}</span>
        <textarea rows="2" maxLength={500} value={form.notes} onChange={(e) => set('notes')(e.target.value)} />
      </label>
      <label className="dash-field narrow">
        <span>{t('dash.peopleLabel')}</span>
        <input
          type="number"
          min="1"
          max="500"
          required
          value={form.people}
          onChange={(e) => set('people')(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
        />
      </label>
      <div className="dash-row">
        <label className="dash-field">
          <span>{t('dash.reporterName')}</span>
          <input maxLength={100} value={form.reporterName} onChange={(e) => set('reporterName')(e.target.value)} />
        </label>
        <label className="dash-field">
          <span>{t('dash.contact')}</span>
          <input type="tel" maxLength={30} value={form.contact} onChange={(e) => set('contact')(e.target.value)} />
        </label>
      </div>

      {!form.type && <p className="dash-muted">{t('dash.pickTypeFirst')}</p>}
      {failed && <p className="dash-error" role="alert">{t('dash.saveFailed')}</p>}
      <div className="dash-actions">
        <button className="dash-btn primary" type="submit" disabled={busy || !form.type}>
          {busy ? t('dash.saving') : t('dash.save')}
        </button>
        <button className="dash-btn" type="button" onClick={onDone}>{t('dash.cancel')}</button>
      </div>
    </form>
  )
}
