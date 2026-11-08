import { useEffect, useState } from 'react'
import { Copy, KeyRound, Mail, RefreshCw, Trash2, UserPlus } from 'lucide-react'
import { useT } from '../i18n'
import { logAction } from '../services/logs'
import { addStaff, assignableRoles, makeTempPassword, removeStaff, resendPasswordEmail, ROLES, updateStaff, watchStaff } from '../services/staff'

const ADD_ERRORS = {
  'auth/email-already-in-use': 'staff.errorExists',
  'auth/invalid-email': 'staff.errorEmail',
  'auth/network-request-failed': 'dash.loginOffline',
  'auth/weak-password': 'staff.passwordShort',
}

// Kapitan and Admin: add staff, change roles, turn accounts off, remove them.
// Only one Kapitan at a time.
export default function StaffPanel({ myUid, myRole, onClose }) {
  const t = useT()
  const [staff, setStaff] = useState(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const blankForm = () => ({ name: '', email: '', role: 'staff', password: makeTempPassword() })
  const [passwordEdited, setPasswordEdited] = useState(false) // stop auto-filling once typed by hand
  const [form, setForm] = useState(blankForm)
  const [handover, setHandover] = useState(null) // { name, email, password } to give the new staff
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { kind: 'ok' | 'error', text }

  useEffect(
    () =>
      watchStaff(setStaff, (err) => {
        console.error('Kapit: hindi ma-load ang staff', err)
        setLoadFailed(true)
      }),
    [],
  )

  const canAssign = assignableRoles(myRole)
  // Can I change this person? Only if I may handle their current role.
  const canManage = (person) => person.uid !== myUid && canAssign.includes(person.role)

  // The one active Kapitan other than `exceptUid`, if any.
  const otherCaptain = (exceptUid) => (staff ?? []).find((p) => p.role === 'captain' && p.active && p.uid !== exceptUid)

  const add = async (e) => {
    e.preventDefault()
    if (form.role === 'captain' && otherCaptain()) {
      setMessage({ kind: 'error', text: t('staff.oneCaptain', { name: otherCaptain().name }) })
      return
    }
    if (form.password.length < 8) {
      setMessage({ kind: 'error', text: t('staff.passwordShort') })
      return
    }
    setBusy(true)
    setMessage(null)
    setHandover(null)
    try {
      await addStaff(form)
      logAction('staff.add', { target: form.name, value: form.role })
      setHandover({ name: form.name, email: form.email.trim(), password: form.password })
      setCopied(false)
      setForm(blankForm())
      setPasswordEdited(false)
    } catch (err) {
      console.error('Kapit: hindi naidagdag ang staff', err)
      setMessage({ kind: 'error', text: t(ADD_ERRORS[err.code] ?? 'staff.errorAdd') })
    }
    setBusy(false)
  }

  const change = async (person, changes) => {
    setMessage(null)
    if (changes.role === 'captain' && otherCaptain(person.uid)) {
      setMessage({ kind: 'error', text: t('staff.oneCaptain', { name: otherCaptain(person.uid).name }) })
      return
    }
    try {
      await updateStaff(person.uid, changes)
      if (changes.role) logAction('staff.role', { target: person.name, value: changes.role })
      if (changes.active === false) logAction('staff.off', { target: person.name })
      if (changes.active === true) logAction('staff.on', { target: person.name })
    } catch (err) {
      console.error('Kapit: hindi na-save ang staff', err)
      setMessage({ kind: 'error', text: t('dash.updateFailed') })
    }
  }

  const remove = async (person) => {
    if (!window.confirm(t('staff.confirmDelete', { name: person.name }))) return
    setMessage(null)
    try {
      await removeStaff(person.uid)
      logAction('staff.delete', { target: person.name })
      setMessage({ kind: 'ok', text: t('staff.deleted', { name: person.name }) })
    } catch (err) {
      console.error('Kapit: hindi nabura ang staff', err)
      setMessage({ kind: 'error', text: t('dash.updateFailed') })
    }
  }

  const resend = async (person) => {
    setMessage(null)
    try {
      await resendPasswordEmail(person.email)
      setMessage({ kind: 'ok', text: t('staff.resent', { email: person.email }) })
    } catch {
      setMessage({ kind: 'error', text: t('dash.updateFailed') })
    }
  }

  return (
    <section className="dash-encode">
      <div className="dash-login-top">
        <h2>{t('staff.title')}</h2>
        <button className="dash-btn" onClick={onClose}>{t('dash.cancel')}</button>
      </div>

      <form className="dash-row staff-add" onSubmit={add}>
        <label className="dash-field">
          <span>{t('staff.name')}</span>
          <input
            required
            maxLength={100}
            value={form.name}
            onChange={(e) =>
              setForm({ ...form, name: e.target.value, password: passwordEdited ? form.password : makeTempPassword(e.target.value) })
            }
          />
        </label>
        <label className="dash-field">
          <span>{t('dash.email')}</span>
          <input
            type="email"
            required
            maxLength={200}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label className="dash-field narrow">
          <span>{t('staff.role')}</span>
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {canAssign.map((r) => {
              const taken = r === 'captain' && otherCaptain()
              return (
                <option key={r} value={r} disabled={Boolean(taken)}>
                  {t(`dash.role.${r}`)}
                  {taken ? ` (${t('staff.taken', { name: taken.name })})` : ''}
                </option>
              )
            })}
          </select>
        </label>
        <label className="dash-field">
          <span>{t('staff.tempPassword')}</span>
          <span className="staff-pass">
            <input
              required
              minLength={8}
              maxLength={64}
              value={form.password}
              onChange={(e) => {
                setPasswordEdited(true)
                setForm({ ...form, password: e.target.value })
              }}
            />
            <button
              type="button"
              className="dash-btn"
              onClick={() => {
                setPasswordEdited(false)
                setForm({ ...form, password: makeTempPassword(form.name) })
              }}
              aria-label={t('staff.newTemp')}
              title={t('staff.newTemp')}
            >
              <RefreshCw size={18} aria-hidden="true" />
            </button>
          </span>
        </label>
        <button className="dash-btn primary" type="submit" disabled={busy}>
          {!busy && <UserPlus size={18} aria-hidden="true" />} {busy ? t('dash.saving') : t('staff.add')}
        </button>
      </form>
      <p className="dash-muted">{t('staff.addHint')}</p>
      <ul className="staff-role-help">
        {ROLES.map((r) => (
          <li key={r}>
            <b>{t(`dash.role.${r}`)}</b> · {t(`staff.roleHelp.${r}`)}
          </li>
        ))}
      </ul>

      {handover && (
        <div className="staff-handover" role="status">
          <p className="staff-ok">{t('staff.added', { name: handover.name })}</p>
          <dl>
            <dt>{t('dash.email')}</dt>
            <dd>{handover.email}</dd>
            <dt>{t('staff.tempPassword')}</dt>
            <dd className="staff-temp"><KeyRound size={18} aria-hidden="true" /> {handover.password}</dd>
          </dl>
          <button
            type="button"
            className="dash-btn"
            onClick={() => {
              navigator.clipboard
                ?.writeText(`Kapit dashboard: ${window.location.origin}/dashboard\nEmail: ${handover.email}\nPassword: ${handover.password}`)
                .then(() => setCopied(true))
                .catch(() => {})
            }}
          >
            <Copy size={18} aria-hidden="true" /> {copied ? t('staff.copied') : t('staff.copy')}
          </button>
        </div>
      )}

      {message && (
        <p className={message.kind === 'ok' ? 'staff-ok' : 'dash-error'} role="status">{message.text}</p>
      )}
      {loadFailed && <p className="dash-error">{t('staff.loadFailed')}</p>}

      <ul className="staff-list">
        {(staff ?? []).map((person) => {
          const me = person.uid === myUid
          return (
            <li key={person.uid} className={person.active ? '' : 'inactive'}>
              <div>
                <strong>{person.name}</strong> {me && <span className="dash-muted">({t('staff.you')})</span>}
                <p className="dash-muted">{person.email ?? '—'}</p>
              </div>
              <select
                value={person.role}
                disabled={!canManage(person)}
                aria-label={t('staff.role')}
                onChange={(e) => change(person, { role: e.target.value })}
              >
                {(canManage(person) ? canAssign : ROLES).map((r) => {
                  const taken = r === 'captain' && otherCaptain(person.uid)
                  return (
                    <option key={r} value={r} disabled={Boolean(taken)}>
                      {t(`dash.role.${r}`)}
                      {taken ? ` (${t('staff.taken', { name: taken.name })})` : ''}
                    </option>
                  )
                })}
              </select>
              <span className={`dash-badge ${person.active ? 's-resolved' : 's-rejected'}`}>
                {person.active ? t('staff.active') : t('staff.inactive')}
              </span>
              {canManage(person) && (
                <button
                  className="dash-btn"
                  onClick={() => {
                    if (person.active && !window.confirm(t('staff.confirmDeactivate', { name: person.name }))) return
                    change(person, { active: !person.active })
                  }}
                >
                  {person.active ? t('staff.deactivate') : t('staff.activate')}
                </button>
              )}
              {canManage(person) && person.email && person.active && (
                <button className="dash-btn" onClick={() => resend(person)}>
                  <Mail size={18} aria-hidden="true" /> {t('staff.resend')}
                </button>
              )}
              {canManage(person) && (
                <button className="dash-btn danger" onClick={() => remove(person)}>
                  <Trash2 size={18} aria-hidden="true" /> {t('staff.delete')}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
