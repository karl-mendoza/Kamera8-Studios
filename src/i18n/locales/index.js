import en from './en'
import fr from './fr'
import es from './es'
import de from './de'
import pt from './pt'
import it from './it'
import ja from './ja'
import zh from './zh'

export const resources = { en, fr, es, de, pt, it, ja, zh }

export const LANGUAGES = [
  { code: 'en', short: 'EN', name: 'English' },
  { code: 'fr', short: 'FR', name: 'Français' },
  { code: 'es', short: 'ES', name: 'Español' },
  { code: 'de', short: 'DE', name: 'Deutsch' },
  { code: 'pt', short: 'PT', name: 'Português' },
  { code: 'it', short: 'IT', name: 'Italiano' },
  { code: 'ja', short: 'JA', name: '日本語' },
  { code: 'zh', short: 'ZH', name: '简体中文' },
]

export const LANGUAGE_STORAGE_KEY = 'kamera8:language'
