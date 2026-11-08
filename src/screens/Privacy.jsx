import { useT } from '../i18n'
import { Camera, FileText, KeyRound, Lock, MapPin, Scale, Users } from 'lucide-react'
import TopBar from '../components/TopBar'

// Data Privacy Act (RA 10173) notice. Shown once on first open and from the
// Privacy link on Home. One tap only: it must never slow down an emergency.
export default function Privacy({ onDone, firstTime }) {
  const t = useT()

  return (
    <>
      <TopBar showLang />
      <section className="screen privacy-screen">
        <h2 className="title title-icon">
          <Lock size={30} aria-hidden="true" /> {t('privacy.title')}
        </h2>
        <p>{t('privacy.intro')}</p>

        <div className="card">
          <p className="card-title">{t('privacy.whatTitle')}</p>
          <ul className="privacy-list">
            <li><MapPin aria-hidden="true" /> {t('privacy.location')}</li>
            <li><FileText aria-hidden="true" /> {t('privacy.details')}</li>
            <li><Camera aria-hidden="true" /> {t('privacy.media')}</li>
            <li><KeyRound aria-hidden="true" /> {t('privacy.code')}</li>
          </ul>
        </div>

        <div className="card">
          <ul className="privacy-list">
            <li><Users aria-hidden="true" /> {t('privacy.who')}</li>
            <li><Scale aria-hidden="true" /> {t('privacy.rights')}</li>
          </ul>
        </div>

      </section>
      <div className="agree-bar">
        <button className="send-btn" onClick={onDone}>
          {firstTime ? t('privacy.agree') : t('back')}
        </button>
      </div>
    </>
  )
}
