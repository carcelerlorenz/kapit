import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { LangContext, useLangState, useT } from '../i18n'
import { auth, firebaseReady } from '../services/firebase'
import { getStaffProfile, signOutStaff } from '../services/staff'
import Login from './Login'
import Dashboard from './Dashboard'
import { logAction, setLogActor } from '../services/logs'
import ChangePassword from './ChangePassword'
import './dashboard.css'

// Decides what the visitor sees: login, "no access", or the dashboard.
function Gate() {
  const t = useT()
  const [state, setState] = useState({ phase: 'loading' }) // loading | login | denied | ready

  useEffect(() => {
    if (!firebaseReady) {
      setState({ phase: 'login' })
      return
    }
    return onAuthStateChanged(auth, async (user) => {
      // Residents' phones use anonymous accounts; those can't use the dashboard.
      if (!user || user.isAnonymous) {
        setState({ phase: 'login' })
        return
      }
      try {
        const profile = await getStaffProfile(user.uid)
        if (profile?.active) {
          setLogActor(profile.name)
          try {
            if (sessionStorage.getItem('kapit.loggedIn') !== user.uid) {
              sessionStorage.setItem('kapit.loggedIn', user.uid)
              logAction('login')
            }
          } catch {
            // No session storage; skip the login entry.
          }
        }
        setState(profile?.active ? { phase: 'ready', user, profile } : { phase: 'denied', user })
      } catch {
        setState({ phase: 'denied', user })
      }
    })
  }, [])

  if (state.phase === 'loading') return <p className="dash-center">{t('dash.loading')}</p>
  if (state.phase === 'login') return <Login />
  if (state.phase === 'denied') {
    return (
      <div className="dash-center">
        <h1>{t('dash.deniedTitle')}</h1>
        <p>{t('dash.denied', { email: state.user.email })}</p>
        <button className="dash-btn" onClick={signOutStaff}>{t('dash.logout')}</button>
      </div>
    )
  }
  if (state.profile.mustChangePassword) {
    return (
      <ChangePassword
        onDone={() => setState({ ...state, profile: { ...state.profile, mustChangePassword: false } })}
      />
    )
  }
  return <Dashboard user={state.user} profile={state.profile} />
}

export default function DashboardApp() {
  const langState = useLangState()
  return (
    <LangContext.Provider value={langState}>
      <Gate />
    </LangContext.Provider>
  )
}
