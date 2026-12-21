import { useCallback, useEffect, useMemo, useState } from 'react'
import { I18nContext } from './I18nContext'
import { languageDirection, languageTag } from './languageTag'
import { LANGUAGES, LANGUAGE_STORAGE_KEY, resources } from './locales'

const LANGUAGE_CODES = new Set(LANGUAGES.map(({ code }) => code))

const reported = new Set()
/** Development only: a text missing in a language shows in English on the page, and is named once in the console. */
function reportMissing(language, key) {
  const id = `${language}:${key}`
  if (reported.has(id)) return
  reported.add(id)
  console.warn(`[i18n] "${key}" has no ${key in resources.en ? language : 'English'} text.`)
}

function storedLanguage() {
  try {
    const value = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    return LANGUAGE_CODES.has(value) ? value : 'en'
  } catch {
    return 'en'
  }
}

export function I18nProvider({ children }) {
  const [language, setCurrentLanguage] = useState(storedLanguage)

  const setLanguage = useCallback((value) => {
    const next = LANGUAGE_CODES.has(value) ? value : 'en'
    setCurrentLanguage(next)
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, next)
    } catch {
      // The in-memory language change still applies when storage is unavailable.
    }
  }, [])

  const t = useCallback((key, values = {}) => {
    if (import.meta.env.DEV && !(key in resources[language])) reportMissing(language, key)
    const template = resources[language]?.[key] ?? resources.en[key] ?? key
    return String(template).replace(/\{([^}]+)\}/g, (_, name) => values[name] ?? `{${name}}`)
  }, [language])

  useEffect(() => {
    document.documentElement.lang = languageTag(language)
    document.documentElement.dir = languageDirection(language)
  }, [language])

  const value = useMemo(() => ({ language, setLanguage, t, languages: LANGUAGES }), [language, setLanguage, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

