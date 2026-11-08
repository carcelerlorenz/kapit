import { useContext, useEffect, useState } from 'react'
import { Check, Languages, X } from 'lucide-react'
import { LangContext, LANGUAGES, useT } from '../i18n'

// Button showing the current language; opens a full-screen list of big
// buttons, each language in its own name. Used by the resident app and the
// dashboard. `className` styles the button for each place.
export default function LanguageButton({ className = 'lang' }) {
  const { lang } = useContext(LangContext)
  const [picking, setPicking] = useState(false)
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0]

  return (
    <>
      <button type="button" className={className} onClick={() => setPicking(true)} aria-haspopup="dialog">
        <Languages size={22} aria-hidden="true" />
        {current.name}
      </button>
      {picking && <LanguagePicker onClose={() => setPicking(false)} />}
    </>
  )
}

function LanguagePicker({ onClose }) {
  const t = useT()
  const { lang, setLang } = useContext(LangContext)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lang-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2 id="lang-title" className="title title-icon">
            <Languages size={28} aria-hidden="true" /> {t('languageTitle')}
          </h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label={t('close')}>
            <X size={28} strokeWidth={2.75} aria-hidden="true" />
          </button>
        </div>
        <ul className="lang-list">
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                className={`lang-option ${l.code === lang ? 'chosen' : ''}`}
                aria-pressed={l.code === lang}
                lang={l.code}
                onClick={() => {
                  setLang(l.code)
                  onClose()
                }}
              >
                <span>
                  {l.name}
                  {l.note && <small>{l.note}</small>}
                </span>
                {l.code === lang && <Check size={28} strokeWidth={3} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
