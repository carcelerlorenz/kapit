import { useContext } from 'react'
import { ChevronRight } from 'lucide-react'
import { LangContext, localeOf, useT } from '../i18n'
import TopBar from '../components/TopBar'
import TypeIcon from '../components/TypeIcon'
import { TYPE_COLORS } from '../components/typeIcons'
import { statusLabel } from './statusLabel'

// Every report sent from this phone, newest first, with its live status.
export default function MyReports({ reports, onOpen, onBack }) {
  const t = useT()
  const { lang } = useContext(LangContext)

  return (
    <>
      <TopBar onBack={onBack} />
      <section className="screen">
        <h2 className="title">{t('myReports')}</h2>
        {reports.length === 0 && <p className="muted">{t('myReportsEmpty')}</p>}
        <ul className="my-reports">
          {reports.map((r) => (
            <li key={r.docId ?? r.id}>
              <button className="my-report" onClick={() => onOpen(r)}>
                <span className="type-icon small colored" style={{ '--c': TYPE_COLORS[r.type] }}>
                  <TypeIcon type={r.type} size={26} />
                </span>
                <span className="my-report-text">
                  <strong>{t(`type.${r.type}`)}</strong>
                  <small>
                    {new Date(r.createdAt).toLocaleString(localeOf(lang), {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </small>
                  <span className={`status-chip s-${r.synced === false ? 'unsent' : r.status}`}>
                    {r.synced === false ? t('savedOnPhone') : statusLabel(t, r)}
                  </span>
                </span>
                <ChevronRight size={28} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
