import { createContext, useContext, useEffect, useState } from 'react'
import tl from './tl.json'
import en from './en.json'
import ceb from './ceb.json'
import ilo from './ilo.json'
import hil from './hil.json'
import bcl from './bcl.json'
import war from './war.json'
import pam from './pam.json'
import cbk from './cbk.json'

// Tagalog is the default. Any text missing in a language falls back to
// Tagalog, so a screen is never blank.
//
// The regional translations (ceb, ilo, hil, bcl, war, pam, cbk) are drafts
// and must be checked by native speakers in the barangay before launch.
// The dashboard is Tagalog/English only (its dash.* and staff.* texts).
// To add a language: add its JSON file here and an entry in LANGUAGES.
export const dictionaries = { tl, en, ceb, ilo, hil, bcl, war, pam, cbk }

// Shown in the language picker in each language's own name.
export const LANGUAGES = [
  { code: 'tl', name: 'Tagalog', note: 'Filipino' },
  { code: 'en', name: 'English' },
  { code: 'ceb', name: 'Bisaya', note: 'Cebuano' },
  { code: 'ilo', name: 'Ilokano' },
  { code: 'hil', name: 'Hiligaynon', note: 'Ilonggo' },
  { code: 'bcl', name: 'Bikol' },
  { code: 'war', name: 'Waray' },
  { code: 'pam', name: 'Kapampangan' },
  { code: 'cbk', name: 'Chavacano' },
]

export const LangContext = createContext({ lang: 'tl', setLang: () => {} })

// t('autoSend', { s: 5 }) -> "Kusang ipapadala sa loob ng 5 segundo"
export function useT() {
  const { lang } = useContext(LangContext)
  return (key, vars = {}) => {
    const text = dictionaries[lang]?.[key] ?? dictionaries.tl[key] ?? key
    return text.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '')
  }
}

// Locale for dates and times: English or Filipino formatting.
export function localeOf(lang) {
  return lang === 'en' ? 'en-PH' : 'fil-PH'
}

// Language choice shared by the resident app and the dashboard, remembered on
// this device. Returns { lang, setLang } for LangContext.Provider.
export function useLangState() {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem('kapit.lang')
      return saved && dictionaries[saved] ? saved : 'tl'
    } catch {
      return 'tl'
    }
  })

  // Screen readers read the page in the chosen language.
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = (value) => {
    setLangState(value)
    try {
      localStorage.setItem('kapit.lang', value)
    } catch {
      // Language just won't be remembered.
    }
  }
  return { lang, setLang }
}
