import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../i18n'
import LanguageButton from '../components/LanguageButton'
import { Bell, BellOff, Download, History, LogOut, Megaphone, Plus, Siren, Smartphone, Undo2, Users, X } from 'lucide-react'
import AlertsPanel from './AlertsPanel'
import LogsPanel from './LogsPanel'
import { logAction } from '../services/logs'
import Modal from './Modal'
import ReportToasts from './ReportToasts'
import { fromPhone, phoneStats } from './devices'
import { downloadReportsCsv } from './exportCsv'
import {
  isLeader,
  isSuperAdmin,
  setReportStatus,
  signOutStaff,
  STATUSES,
  watchBlocked,
  watchCheckins,
  watchReports,
} from '../services/staff'
import SafetyNet from '../components/SafetyNet'
import DashboardMap from './DashboardMap'
import ReportCard from './ReportCard'
import EncodeForm from './EncodeForm'
import StaffPanel from './StaffPanel'
import { enableSound, notify, playChime, playSiren, playUrgent, soundPreference } from './alarm'

const OPEN = ['pending', 'verified', 'dispatched']
const FILTERS = ['open', ...STATUSES, 'all']
const KINDS = ['all', 'emergency', 'complaint']
const ALARM_REPEAT_MS = 4500
const UNDO_MS = 8000

// Like useState, but kept for this browser tab (sessionStorage), so a refresh
// keeps the chosen tabs, filters and report instead of starting over.
function useTabState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = sessionStorage.getItem(`kapit.dash.${key}`)
      return saved === null ? initial : JSON.parse(saved)
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(`kapit.dash.${key}`, JSON.stringify(value))
    } catch {
      // Not kept; a refresh just starts from the defaults.
    }
  }, [key, value])
  return [value, setValue]
}

export default function Dashboard({ user, profile }) {
  const t = useT()
  const [reports, setReports] = useState(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [checkins, setCheckins] = useState([])
  const [blocked, setBlocked] = useState(() => new Set()) // reporterUids of blocked phones
  const [showSafe, setShowSafe] = useTabState('showSafe', false)
  const [filter, setFilter] = useTabState('filter', 'open')
  const [kindFilter, setKindFilter] = useTabState('kind', 'all') // all | emergency | complaint
  const [phoneFilter, setPhoneFilter] = useTabState('phone', null) // reporterUid: only this phone's reports
  const [selected, setSelected] = useTabState('selected', null)
  const [encoding, setEncoding] = useState(false)
  const [managingStaff, setManagingStaff] = useState(false)
  const [managingAlerts, setManagingAlerts] = useState(false)
  const [viewingLogs, setViewingLogs] = useState(false)
  const [toasts, setToasts] = useState([]) // new reports shown as pop-up cards at the top
  const [soundOn, setSoundOn] = useState(() => soundPreference.get(user.uid))
  const [alarms, setAlarms] = useState([]) // new critical reports nobody has acknowledged
  const [, setTick] = useState(0)
  const [lastChange, setLastChange] = useState(null) // { docId, code, from, to } for Undo
  const [undoFailed, setUndoFailed] = useState(false)

  const knownRef = useRef(null) // report ids already seen, so only new ones alarm
  const tRef = useRef(t)
  const soundRef = useRef(soundOn)
  useEffect(() => {
    tRef.current = t
    soundRef.current = soundOn
  })

  useEffect(
    () =>
      watchReports(
        (list) => {
          setLoadFailed(false)
          if (knownRef.current) {
            const fresh = list.filter((r) => !knownRef.current.has(r.docId) && r.status === 'pending')
            const critical = fresh.filter((r) => r.priority === 'critical')
            if (critical.length) setAlarms((a) => [...a, ...critical.map((r) => r.docId)])
            else if (fresh.length && soundRef.current) {
              if (fresh.some((r) => r.kind !== 'complaint')) playUrgent()
              else playChime()
            }
            if (fresh.length) {
              const now = Date.now()
              // Newest on top; keep at most 5 cards.
              setToasts((old) => [...fresh.map((r) => ({ ...r, shownAt: now })), ...old].slice(0, 5))
            }
            for (const r of fresh) {
              const tt = tRef.current
              notify(
                tt(r.priority === 'critical' ? 'dash.notifyCritical' : 'dash.notifyNew', { type: tt(`type.${r.type}`) }),
                r.notes || r.address || '',
              )
            }
          }
          knownRef.current = new Set(list.map((r) => r.docId))
          setReports(list)
        },
        (err) => {
          console.error('Kapit: hindi ma-load ang mga report', err)
          setLoadFailed(true)
        },
      ),
    [],
  )

  useEffect(() => watchBlocked(setBlocked, (err) => console.error('Kapit: hindi ma-load ang naka-block', err)), [])

  useEffect(() => {
    if (!showSafe) return
    return watchCheckins(24, setCheckins, (err) => console.error('Kapit: hindi ma-load ang Ligtas ako', err))
  }, [showSafe])

  // Refresh "5 minutes ago" labels.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 30000)
    return () => clearInterval(id)
  }, [])

  // An alarm stops once someone acts on the report (it's no longer pending).
  const activeAlarms = useMemo(
    () => alarms.filter((id) => reports?.find((r) => r.docId === id)?.status === 'pending'),
    [alarms, reports],
  )

  useEffect(() => {
    document.title = activeAlarms.length ? `🚨 (${activeAlarms.length}) ${t('dash.title')}` : t('dash.title')
    if (!activeAlarms.length || !soundOn) return
    playSiren()
    const id = setInterval(playSiren, ALARM_REPEAT_MS)
    return () => clearInterval(id)
  }, [activeAlarms.length, soundOn, t])

  const dismissToast = useCallback((docId) => setToasts((old) => old.filter((r) => r.docId !== docId)), [])
  const viewToast = useCallback(
    (docId) => {
      dismissToast(docId)
      setKindFilter('all')
      setPhoneFilter(null)
      setFilter('open')
      setSelected(docId)
      // Seeing a critical report counts as noticing it: stop its alarm.
      setAlarms((a) => a.filter((id) => id !== docId))
    },
    [dismissToast, setFilter, setKindFilter, setPhoneFilter, setSelected],
  )

  // The Undo bar disappears after a few seconds.
  useEffect(() => {
    if (!lastChange) return
    const id = setTimeout(() => setLastChange(null), UNDO_MS)
    return () => clearTimeout(id)
  }, [lastChange])

  const undo = async () => {
    const change = lastChange
    setLastChange(null)
    try {
      await setReportStatus(change.docId, change.from)
      logAction('report.status', { code: change.code, value: change.from })
    } catch (err) {
      console.error('Kapit: hindi ma-undo', err)
      setUndoFailed(true)
      setTimeout(() => setUndoFailed(false), UNDO_MS)
    }
  }

  const counts = useMemo(() => {
    const c = { open: 0, all: reports?.length ?? 0 }
    for (const r of reports ?? []) {
      c[r.status] = (c[r.status] ?? 0) + 1
      if (OPEN.includes(r.status)) c.open++
    }
    return c
  }, [reports])

  // Which phone sent each app report, and how many it sent.
  const stats = useMemo(() => phoneStats(reports ?? []), [reports])

  const visible = useMemo(() => {
    const list = (reports ?? []).filter(
      (r) =>
        (kindFilter === 'all' || (kindFilter === 'complaint') === (r.kind === 'complaint')) &&
        (!phoneFilter || (fromPhone(r) && r.reporterUid === phoneFilter)),
    )
    if (filter === 'all') return list
    if (filter === 'open') return list.filter((r) => OPEN.includes(r.status))
    return list.filter((r) => r.status === filter)
  }, [reports, filter, kindFilter, phoneFilter])

  // The map shows only reports still being handled (Pending, Verified,
  // Dispatched), whatever the tab: once resolved or rejected, the dot goes.
  const onMap = useMemo(() => visible.filter((r) => OPEN.includes(r.status)), [visible])

  // Show everything one phone sent, including rejected and resolved reports.
  const showPhone = useCallback((uid) => {
    setPhoneFilter(uid)
    setKindFilter('all')
    setFilter('all')
  }, [setFilter, setKindFilter, setPhoneFilter])

  // Sound stays on after a refresh or a new login. Browsers only start it
  // after a tap, so the first tap anywhere on the page unlocks it.
  useEffect(() => {
    if (!soundOn) return
    let done = false
    const unlock = async () => {
      if (done) return
      if (await enableSound()) {
        done = true
        window.removeEventListener('pointerdown', unlock)
        window.removeEventListener('keydown', unlock)
      }
    }
    unlock()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [soundOn])

  const toggleSound = async () => {
    const next = !soundOn
    soundPreference.set(user.uid, next)
    setSoundOn(next)
    if (next && (await enableSound())) playChime()
  }

  return (
    <div className="dash">
      {/* Row 1: who you are, language, log out */}
      <header className="dash-head">
        <div className="dash-brand">
          <img src="/icon.svg" alt="" width="44" height="44" />
          <div>
            <h1>
              {t('dash.heading')} <span className="brand-tag">{t('dash.tag')}</span>
            </h1>
            <p>
              {profile.name} · {t(`dash.role.${profile.role}`)}
            </p>
          </div>
        </div>
        <div className="dash-user">
          <LanguageButton className="dash-btn ghost" />
          <button className="dash-btn ghost" onClick={signOutStaff}>
            <LogOut size={18} aria-hidden="true" /> <span>{t('dash.logout')}</span>
          </button>
        </div>
      </header>

      {/* Row 2: things staff do */}
      <div className="dash-toolbar" role="toolbar" aria-label={t('dash.toolbarLabel')}>
        <button className="dash-btn primary" onClick={() => setEncoding(true)}>
          <Plus size={18} strokeWidth={2.75} aria-hidden="true" /> {t('dash.encode')}
        </button>
        {/* Leaders' panels, kept together as one group */}
        {isLeader(profile.role) && (
          <div className="dash-group">
            <button className="dash-btn" onClick={() => setManagingAlerts((v) => !v)} aria-pressed={managingAlerts}>
              <Megaphone size={18} aria-hidden="true" /> {t('dash.alerts')}
            </button>
            <button className="dash-btn" onClick={() => setManagingStaff((v) => !v)} aria-pressed={managingStaff}>
              <Users size={18} aria-hidden="true" /> {t('staff.button')}
            </button>
            <button className="dash-btn" onClick={() => setViewingLogs(true)}>
              <History size={18} aria-hidden="true" /> {t('log.button')}
            </button>
          </div>
        )}
        <button
          className="dash-btn export"
          title={t('dash.exportHint')}
          onClick={() => downloadReportsCsv(visible, t, stats.phones)}
          disabled={visible.length === 0}
        >
          <Download size={18} aria-hidden="true" /> {t('dash.export', { n: visible.length })}
        </button>
        <button className={`dash-btn sound ${soundOn ? 'on' : 'warn'}`} onClick={toggleSound} aria-pressed={soundOn}>
          {soundOn ? <Bell size={18} aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />}
          {soundOn ? t('dash.soundOn') : t('dash.soundOff')}
        </button>
      </div>

      <ReportToasts toasts={toasts} onView={viewToast} onDismiss={dismissToast} />

      {activeAlarms.length > 0 && (
        <div className="dash-alarm" role="alert">
          <span className="dash-line"><Siren size={28} aria-hidden="true" /> {t('dash.alarm', { n: activeAlarms.length })}</span>
          <button
            className="dash-btn"
            onClick={() => {
              setSelected(activeAlarms[0])
              setPhoneFilter(null)
              setFilter('open')
              setAlarms([])
            }}
          >
            {t('dash.ack')}
          </button>
        </div>
      )}

      {viewingLogs && (
        <Modal label={t('log.title')} onClose={() => setViewingLogs(false)}>
          <LogsPanel onClose={() => setViewingLogs(false)} />
        </Modal>
      )}
      {managingAlerts && (
        <Modal label={t('dash.alerts')} onClose={() => setManagingAlerts(false)}>
          <AlertsPanel onClose={() => setManagingAlerts(false)} />
        </Modal>
      )}
      {managingStaff && (
        <Modal label={t('staff.title')} onClose={() => setManagingStaff(false)}>
          <StaffPanel myUid={user.uid} myRole={profile.role} onClose={() => setManagingStaff(false)} />
        </Modal>
      )}
      {encoding && (
        <Modal label={t('dash.encodeTitle')} onClose={() => setEncoding(false)}>
          <EncodeForm onDone={() => setEncoding(false)} />
        </Modal>
      )}

      <div className="dash-filters">
      <div className="dash-kinds" role="group" aria-label={t('dash.kindLabel')}>
        {KINDS.map((k) => (
          <button
            key={k}
            className={`dash-kind ${kindFilter === k ? 'active' : ''}`}
            aria-pressed={kindFilter === k}
            onClick={() => setKindFilter(k)}
          >
            {t(`dash.kind.${k}`)}
          </button>
        ))}
      </div>

      <nav className="dash-tabs" aria-label={t('dash.filterLabel')}>
        {FILTERS.map((f) => (
          <button
            key={f}
            className={`dash-tab ${filter === f ? 'active' : ''}`}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {t(f === 'open' || f === 'all' ? `dash.filter.${f}` : `dash.status.${f}`)} ({counts[f] ?? 0})
          </button>
        ))}
      </nav>

      {phoneFilter && (
        <div className="dash-phone-filter" role="status">
          <Smartphone size={18} aria-hidden="true" />
          {t('dash.phoneOnly', { code: stats.phones.get(phoneFilter)?.code ?? '' })}
          <button className="dash-btn" onClick={() => setPhoneFilter(null)}>
            <X size={16} aria-hidden="true" /> {t('dash.showAll')}
          </button>
        </div>
      )}
      </div>

      <div className="dash-body">
        <section className="dash-map-wrap">
          <SafetyNet fallback={<p className="dash-warn">{t('dash.mapFailed')}</p>}>
            <DashboardMap
              reports={onMap}
              checkins={showSafe ? checkins : []}
              selected={selected}
              onSelect={setSelected}
            />
          </SafetyNet>
          <label className="dash-check">
            <input type="checkbox" checked={showSafe} onChange={(e) => setShowSafe(e.target.checked)} />
            {showSafe ? t('dash.showSafe', { n: checkins.length }) : t('dash.showSafeOff')}
          </label>
          <p className="dash-muted dash-legend">
            <strong>{t('dash.legendTitle')}</strong> <span className="dot p-critical" /> {t('priority.critical')} <span className="dot p-high" />{' '}
            {t('priority.high')} <span className="dot p-normal" /> {t('priority.normal')}{' '}
            <span className="dot safe" /> {t('safe')}
          </p>
          <p className="dash-muted dash-map-help">{t('dash.mapHelp')}</p>
        </section>

        <section className="dash-list" aria-live="polite">
          {loadFailed && <p className="dash-error" role="alert">{t('dash.loadFailed')}</p>}
          {reports === null && !loadFailed && <p className="dash-muted">{t('dash.loading')}</p>}
          {reports !== null && visible.length === 0 && <p className="dash-muted">{t('dash.empty')}</p>}
          {visible.map((r) => (
            <ReportCard
              key={r.docId}
              report={r}
              phone={fromPhone(r) ? stats.phones.get(r.reporterUid) : null}
              nth={stats.nth.get(r.docId)}
              blocked={fromPhone(r) && blocked.has(r.reporterUid)}
              canBlock={isLeader(profile.role)}
              onPhone={showPhone}
              selected={r.docId === selected}
              alarm={activeAlarms.includes(r.docId)}
              canDelete={isSuperAdmin(profile.role)}
              onSelect={setSelected}
              onChanged={(change) => {
                setUndoFailed(false)
                setLastChange(change)
              }}
            />
          ))}
        </section>
      </div>

      {(lastChange || undoFailed) && (
        <div className="dash-undo" role="status">
          {lastChange ? (
            <>
              <span>
                #{lastChange.code} → {t(`dash.status.${lastChange.to}`)}
              </span>
              <button className="dash-btn" onClick={undo}>
                <Undo2 size={18} aria-hidden="true" /> {t('dash.undo')}
              </button>
            </>
          ) : (
            <span>{t('dash.undoFailed')}</span>
          )}
        </div>
      )}
    </div>
  )
}
