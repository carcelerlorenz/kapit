import { ArrowLeft } from 'lucide-react'
import { useT } from '../i18n'
import { BARANGAY } from '../config'
import LanguageButton from './LanguageButton'

// Bar at the top of every resident screen: the Kapit mark (or a big Back
// button) and, where useful, the language picker.
export default function TopBar({ onBack, showLang }) {
  const t = useT()

  return (
    <header className="topbar">
      {onBack ? (
        <button className="topbar-back" onClick={onBack}>
          <ArrowLeft size={26} strokeWidth={2.75} aria-hidden="true" /> {t('back')}
        </button>
      ) : (
        <div className="topbar-brand">
          <img src="/icon.svg" alt="" width="40" height="40" />
          <div>
            <strong>
              Kapit <span className="brand-tag">{t('brandTag')}</span>
            </strong>
            <small>{BARANGAY.name}</small>
          </div>
        </div>
      )}
      {showLang && <LanguageButton />}
    </header>
  )
}
