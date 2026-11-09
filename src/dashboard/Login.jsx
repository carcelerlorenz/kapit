import { useState } from 'react'
import { useT } from '../i18n'
import LanguageButton from '../components/LanguageButton'
import { resendPasswordEmail, signInStaff } from '../services/staff'

const ERRORS = {
  'auth/invalid-credential': 'dash.loginWrong',
  'auth/invalid-email': 'dash.loginWrong',
  'auth/user-disabled': 'dash.loginDisabled',
  'auth/too-many-requests': 'dash.loginTooMany',
  'auth/network-request-failed': 'dash.loginOffline',
  'auth/operation-not-allowed': 'dash.loginNotEnabled',
}

export default function Login() {
  const t = useT()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false) // "Nakalimutan ang password?" form
  const [resetSent, setResetSent] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signInStaff(email, password)
    } catch (err) {
      setError(ERRORS[err.code] ?? 'dash.loginFailed')
      setBusy(false)
    }
  }

  const sendReset = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await resendPasswordEmail(email.trim())
      setResetSent(true)
    } catch (err) {
      // An unknown email isn't an error here, so nobody can check who has an account.
      if (err.code === 'auth/user-not-found') setResetSent(true)
      else setError(ERRORS[err.code] ?? 'dash.loginFailed')
    }
    setBusy(false)
  }

  if (forgot) {
    return (
      <div className="dash-center">
        <form className="dash-login" onSubmit={sendReset}>
          <div className="dash-login-top">
            <img src="/icon.svg" alt="" width="56" height="56" />
            <h1>{t('dash.forgotTitle')}</h1>
            <LanguageButton className="dash-btn" />
          </div>
          {resetSent ? (
            <p className="staff-ok" role="status">{t('dash.forgotSent', { email: email.trim() })}</p>
          ) : (
            <>
              <p className="dash-muted">{t('dash.forgotHint')}</p>
              <label className="dash-field">
                <span>{t('dash.email')}</span>
                <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              {error && <p className="dash-error" role="alert">{t(error)}</p>}
              <button className="dash-btn primary" type="submit" disabled={busy}>
                {busy ? t('sending') : t('dash.forgotSend')}
              </button>
            </>
          )}
          <button
            className="dash-btn"
            type="button"
            onClick={() => {
              setForgot(false)
              setResetSent(false)
              setError(null)
            }}
          >
            {t('dash.backToLogin')}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="dash-center">
      <form className="dash-login" onSubmit={submit}>
        <div className="dash-login-top">
          <img src="/icon.svg" alt="" width="56" height="56" />
          <h1>{t('dash.title')}</h1>
          <LanguageButton className="dash-btn" />
        </div>
        <p className="dash-muted">{t('dash.loginHint')}</p>
        <label className="dash-field">
          <span>{t('dash.email')}</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="dash-field">
          <span>{t('dash.password')}</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className="dash-error" role="alert">{t(error)}</p>}
        <button className="dash-btn primary" type="submit" disabled={busy}>
          {busy ? t('dash.loggingIn') : t('dash.login')}
        </button>
        <button
          className="dash-link dash-forgot"
          type="button"
          onClick={() => {
            setForgot(true)
            setError(null)
          }}
        >
          {t('dash.forgot')}
        </button>
      </form>
    </div>
  )
}
