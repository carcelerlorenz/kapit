import { useEffect, useState } from 'react'
import { LangContext, useLangState } from './i18n'
import Home from './screens/Home'
import PickType from './screens/PickType'
import Details from './screens/Details'
import Sent from './screens/Sent'
import Privacy from './screens/Privacy'
import MyReports from './screens/MyReports'
import { localReports, startResending, watchMyReports } from './services/reports'
import { COMPLAINT_TYPES, REPORT_TYPES } from './config'
import { useT } from './i18n'

const PRIVACY_KEY = 'kapit.privacySeen'

function privacySeen() {
  try {
    return localStorage.getItem(PRIVACY_KEY) === '1'
  } catch {
    return false
  }
}

// Screens: privacy (first open only) -> home -> pickType -> details -> sent,
// and home -> myReports -> sent to follow earlier reports.
// The same pickType/details/sent screens serve emergencies and complaints.
//
// The screen is kept in the address (#pili/emergency, #detalye/emergency/baha,
// #mga-report, #report/<id>), so a refresh stays on the same screen and the
// phone's Back button goes to the previous screen instead of leaving the app.
const KINDS = ['emergency', 'complaint']
const typesOf = (kind) => (kind === 'complaint' ? COMPLAINT_TYPES : REPORT_TYPES)
const reportKey = (r) => r.plannedId ?? r.docId ?? r.id

function toHash(view) {
  switch (view.screen) {
    case 'privacy': return '#privacy'
    case 'pickType': return `#pili/${view.kind}`
    case 'details': return `#detalye/${view.kind}/${view.type}`
    case 'myReports': return '#mga-report'
    case 'sent': return `#report/${encodeURIComponent(reportKey(view.report))}`
    default: return ''
  }
}

function fromHash(hash) {
  const [name, a, b] = hash.replace(/^#/, '').split('/')
  const home = { screen: 'home', kind: 'emergency', type: null, report: null }
  if (name === 'privacy') return { ...home, screen: 'privacy' }
  if (name === 'mga-report') return { ...home, screen: 'myReports' }
  if ((name === 'pili' || name === 'detalye') && KINDS.includes(a)) {
    if (name === 'pili') return { ...home, screen: 'pickType', kind: a }
    if (typesOf(a).some((t) => t.id === b)) return { ...home, screen: 'details', kind: a, type: b }
  }
  if (name === 'report' && a) {
    const key = decodeURIComponent(a)
    const report = localReports().find((r) => [r.plannedId, r.docId, r.id].includes(key))
    if (report) return { ...home, screen: 'sent', kind: report.kind ?? 'emergency', report }
  }
  return home
}

function Title({ kind }) {
  const t = useT()
  return kind === 'complaint' ? t('complaintTitle') : t('whatHappened')
}

export default function App() {
  const langState = useLangState()
  const [firstTime] = useState(() => !privacySeen())
  // First open: the privacy notice comes first, whatever the address says.
  const [view, setView] = useState(() => (privacySeen() ? fromHash(window.location.hash) : fromHash('#privacy')))
  const [mine, setMine] = useState([])
  const { screen, kind, type, report } = view

  // Show a screen. replace: don't leave the current one in Back's history
  // (e.g. after sending, Back shouldn't return to the send screen).
  const go = (next, { replace = false } = {}) => {
    const nextView = { ...view, ...next }
    setView(nextView)
    const url = toHash(nextView) || window.location.pathname
    if (replace) window.history.replaceState(null, '', url)
    else window.history.pushState(null, '', url)
  }

  // The phone's Back (and Forward) buttons.
  useEffect(() => {
    const onPop = () => setView(privacySeen() ? fromHash(window.location.hash) : fromHash('#privacy'))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Reports that couldn't be sent go out by themselves once there's internet.
  useEffect(() => startResending(), [])

  // Keep "Mga report ko" fresh while that screen is open.
  useEffect(() => (screen === 'myReports' ? watchMyReports(setMine) : undefined), [screen])

  const goHome = () => go({ screen: 'home', type: null, report: null })

  return (
    <LangContext.Provider value={langState}>
      <main className="app">
        {screen === 'privacy' && (
          <Privacy
            firstTime={firstTime}
            onDone={() => {
              try {
                localStorage.setItem(PRIVACY_KEY, '1')
              } catch {
                // Shown again next time; that's fine.
              }
              go({ screen: 'home' }, { replace: true })
            }}
          />
        )}
        {screen === 'home' && (
          <Home
            onEmergency={() => go({ screen: 'pickType', kind: 'emergency' })}
            onComplaint={() => go({ screen: 'pickType', kind: 'complaint' })}
            onPrivacy={() => go({ screen: 'privacy' })}
            onOpenReport={(r) => go({ screen: 'sent', report: r })}
            onMyReports={() => go({ screen: 'myReports' })}
          />
        )}
        {screen === 'pickType' && (
          <PickType
            types={typesOf(kind)}
            title={<Title kind={kind} />}
            onBack={goHome}
            onPick={(id) => go({ screen: 'details', type: id })}
          />
        )}
        {screen === 'details' && (
          <Details
            kind={kind}
            type={type}
            onBack={() => go({ screen: 'pickType' })}
            onHome={goHome}
            onSent={(saved) => go({ screen: 'sent', report: saved }, { replace: true })}
          />
        )}
        {screen === 'myReports' && (
          <MyReports
            reports={mine}
            onBack={goHome}
            onOpen={(r) => go({ screen: 'sent', report: r })}
          />
        )}
        {screen === 'sent' && <Sent key={reportKey(report)} report={report} onHome={goHome} />}
      </main>
    </LangContext.Provider>
  )
}
