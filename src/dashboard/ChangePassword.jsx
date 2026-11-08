import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { useT } from '../i18n'
import { changeOwnPassword, signOutStaff } from '../services/staff'
import LanguageButton from '../components/LanguageButton'

const MIN_LENGTH = 8
const ERRORS = {
  'auth/weak-password': 'dash.passwordWeak',
  'auth/requires-recent-login': 'dash.passwordRelogin',
  'auth/network-request-failed': 'dash.loginOffline',
}

// Shown on a new staff member's first login, until they replace the
// temporary password the admin gave them.
export default function ChangePassword({ onDone }) {
  const t = useT()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    if (password.length < MIN_LENGTH) return setError('staff.passwordShort')
    if (password !== confirm) return setError('dash.passwordMismatch')
    setBusy(true)
    try {
      await changeOwnPassword(password)
      onDone()
    } catch (err) {
      console.error('Kapit: hindi napalitan ang password', err)
      setError(ERRORS[err.code] ?? 'dash.changeFailed')
      setBusy(false)
    }
  }

  return (
    <div className="dash-center">
      <form className="dash-login" onSubmit={submit}>
        <div className="dash-login-top">
          <img src="/icon.svg" alt="" width="56" height="56" />
          <h1 className="title-icon">
            <KeyRound size={26} aria-hidden="true" /> {t('dash.changeTitle')}
          </h1>
          <LanguageButton className="dash-btn" />
        </div>
        <p className="dash-muted">{t('dash.changeHint')}</p>
        <label className="dash-field">
          <span>{t('dash.newPassword')}</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_LENGTH}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="dash-field">
          <span>{t('dash.confirmPassword')}</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        {error && <p className="dash-error" role="alert">{t(error)}</p>}
        <button className="dash-btn primary" type="submit" disabled={busy}>
          {busy ? t('dash.saving') : t('dash.changeSave')}
        </button>
        <button className="dash-btn" type="button" onClick={signOutStaff}>
          {t('dash.logout')}
        </button>
      </form>
    </div>
  )
}
