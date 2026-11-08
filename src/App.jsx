import { useEffect, useState } from 'react'
import { LangContext, useLangState } from './i18n'
import Home from './screens/Home'
import PickType from './screens/PickType'
import Details from './screens/Details'
import Sent from './screens/Sent'
import Privacy from './screens/Privacy'
import MyReports from './screens/MyReports'
import { watchMyReports } from './services/reports'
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
function Title({ kind }) {
  const t = useT()
  return kind === 'complaint' ? t('complaintTitle') : t('whatHappened')
}

export default function App() {
  const langState = useLangState()
  const [screen, setScreen] = useState(() => (privacySeen() ? 'home' : 'privacy'))
  const [firstTime] = useState(() => !privacySeen())
  const [kind, setKind] = useState('emergency') // 'emergency' | 'complaint'
  const [type, setType] = useState(null)
  const [report, setReport] = useState(null)
  const [mine, setMine] = useState([])

  // Keep "Mga report ko" fresh while that screen is open.
  useEffect(() => (screen === 'myReports' ? watchMyReports(setMine) : undefined), [screen])

  const goHome = () => {
    setType(null)
    setReport(null)
    setScreen('home')
  }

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
              setScreen('home')
            }}
          />
        )}
        {screen === 'home' && (
          <Home
            onEmergency={() => {
              setKind('emergency')
              setScreen('pickType')
            }}
            onComplaint={() => {
              setKind('complaint')
              setScreen('pickType')
            }}
            onPrivacy={() => setScreen('privacy')}
            onOpenReport={(r) => {
              setReport(r)
              setScreen('sent')
            }}
            onMyReports={() => setScreen('myReports')}
          />
        )}
        {screen === 'pickType' && (
          <PickType
            types={kind === 'complaint' ? COMPLAINT_TYPES : REPORT_TYPES}
            title={<Title kind={kind} />}
            onBack={goHome}
            onPick={(id) => {
              setType(id)
              setScreen('details')
            }}
          />
        )}
        {screen === 'details' && (
          <Details
            kind={kind}
            type={type}
            onBack={() => setScreen('pickType')}
            onHome={goHome}
            onSent={(saved) => {
              setReport(saved)
              setScreen('sent')
            }}
          />
        )}
        {screen === 'myReports' && (
          <MyReports
            reports={mine}
            onBack={goHome}
            onOpen={(r) => {
              setReport(r)
              setScreen('sent')
            }}
          />
        )}
        {screen === 'sent' && <Sent key={report.docId ?? report.id} report={report} onHome={goHome} />}
      </main>
    </LangContext.Provider>
  )
}
