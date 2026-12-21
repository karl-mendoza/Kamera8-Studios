import en from './en'
import fr from './fr'
import es from './es'
import de from './de'
import pt from './pt'
import it from './it'
import ja from './ja'
import zh from './zh'
import fil from './fil'
import hi from './hi'
import ko from './ko'
import ar from './ar'

export const resources = { en, fr, es, de, pt, it, ja, zh, fil, hi, ko, ar }

export const LANGUAGES = [
  { code: 'en', short: 'EN', name: 'English' },
  { code: 'fr', short: 'FR', name: 'Français' },
  { code: 'es', short: 'ES', name: 'Español' },
  { code: 'de', short: 'DE', name: 'Deutsch' },
  { code: 'pt', short: 'PT', name: 'Português' },
  { code: 'it', short: 'IT', name: 'Italiano' },
  { code: 'ja', short: 'JA', name: '日本語' },
  { code: 'zh', short: 'ZH', name: '简体中文' },
  { code: 'fil', short: 'FIL', name: 'Filipino' },
  { code: 'hi', short: 'HI', name: 'हिन्दी' },
  { code: 'ko', short: 'KO', name: '한국어' },
  { code: 'ar', short: 'AR', name: 'العربية' },
]

export const LANGUAGE_STORAGE_KEY = 'kamera8:language'
