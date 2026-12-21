/**
 * The visitor's privacy choices: the one place that says whether an optional technology may run.
 *
 * Nothing optional may load, or be kept in the browser, unless `isAllowed(category)` says so. In components use
 * `useAllowed(category)` (./useConsent.js). A new optional script (analytics, say) needs a category of its own here,
 * its words in src/i18n (`consent.<category>.*`), its place in the privacy policy, and a new POLICY_VERSION.
 */
export const CONSENT_KEY = 'kamera8:consent'

/** The day the policy, or what the optional technologies are for, last changed in a way that matters. A new day asks every visitor again. */
export const POLICY_VERSION = '2026-12-20'

/**
 * The optional categories the site really has. It has no analytics or marketing technology, so it offers no such choice.
 *   functional: remembering scene, weather and map settings between visits
 *   media:      YouTube's player and Mapillary's street photos, which may set their own cookies
 */
export const OPTIONAL_CATEGORIES = ['functional', 'media']

/** Everything the functional category keeps in the browser. Removed when it is refused or withdrawn. */
export const FUNCTIONAL_KEYS = [
  'kamera8-scene-mode',
  'kamera8-camera-view',
  'kamera8-weddings-mode',
  'kamera8-weddings-camera-view',
  'kamera8-weddings-voice',
  'kamera8-contact-lake-mode',
  'kamera8-contact-camera-view',
  'kamera8-contact-map-style',
  'kamera8-contact-map-season',
  'kamera8-contact-rendering-settings',
  'kamera8-weather',
]

/** What YouTube's player script leaves in this site's own storage. */
const MEDIA_KEY = /^yt[-.]/
/** How many past choices the record keeps. */
const HISTORY = 10

const listeners = new Set()
/** The choice, when the browser will not store it: it lasts until the page closes. */
let unstored = null
let snapshot = { raw: undefined, record: null }

function parse(raw) {
  try {
    const record = JSON.parse(raw)
    return record && typeof record === 'object' ? record : null
  } catch {
    return null
  }
}

function readRaw() {
  try {
    return window.localStorage.getItem(CONSENT_KEY)
  } catch {
    return null
  }
}

/** The choice in force, or null: none made yet, or made for an older policy. The same object until it changes. */
export function getConsent() {
  if (unstored) return unstored
  const raw = readRaw()
  if (raw !== snapshot.raw) {
    const saved = parse(raw)
    const valid = saved?.version === POLICY_VERSION && saved.categories && typeof saved.categories === 'object'
    snapshot = { raw, record: valid ? { ...saved, categories: tidy(saved.categories) } : null }
  }
  return snapshot.record
}

export const isAllowed = (category) => getConsent()?.categories[category] === true

const tidy = (categories) => Object.fromEntries(OPTIONAL_CATEGORIES.map((name) => [name, categories?.[name] === true]))
const every = (value) => Object.fromEntries(OPTIONAL_CATEGORIES.map((name) => [name, value]))

/** Save a choice for each optional category; one left out counts as refused. Takes effect at once. */
export function saveConsent(choice) {
  const allowedBefore = isAllowed('functional')
  const categories = tidy(choice)
  const chosen = Object.values(categories)
  const status = chosen.every(Boolean) ? 'accepted' : chosen.some(Boolean) ? 'custom' : 'rejected'
  const at = new Date().toISOString()
  const past = parse(readRaw())?.history
  const record = {
    version: POLICY_VERSION,
    status,
    categories,
    updatedAt: at,
    history: [...(Array.isArray(past) ? past : []), { at, version: POLICY_VERSION, status, categories }].slice(-HISTORY),
  }
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(record))
    unstored = null
  } catch {
    unstored = record
  }

  if (categories.functional) keepSession()
  else forgetPreferences(allowedBefore)
  if (!categories.media) forgetMedia()
  notify()
}

export const acceptAll = () => saveConsent(every(true))
export const rejectOptional = () => saveConsent(every(false))
/** Allow one more category and leave the others as they are. */
export const allow = (category) => saveConsent({ ...getConsent()?.categories, [category]: true })

function notify() {
  for (const listener of listeners) listener()
}

/** A choice made in another tab holds here too. */
function onStorage(event) {
  if (event.key === CONSENT_KEY || event.key === null) notify()
}

export function subscribeConsent(listener) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

// --- What the categories keep ---------------------------------------------

/** Preferences set while the functional category is off: kept until the page closes, never stored. */
const session = new Map()

/** localStorage for optional preferences. Without consent they hold for this visit only. */
export const preferenceStorage = {
  getItem: (key) => (isAllowed('functional') ? window.localStorage.getItem(key) : (session.get(key) ?? null)),
  setItem(key, value) {
    if (isAllowed('functional')) window.localStorage.setItem(key, value)
    else session.set(key, String(value))
  },
}

function keepSession() {
  try {
    for (const [key, value] of session) window.localStorage.setItem(key, value)
  } catch {
    return // Storage is full or closed to the site: they stay for this visit.
  }
  session.clear()
}

function forgetPreferences(keepForVisit) {
  try {
    for (const key of FUNCTIONAL_KEYS) {
      const value = window.localStorage.getItem(key)
      if (keepForVisit && value !== null) session.set(key, value)
      window.localStorage.removeItem(key)
    }
  } catch {
    // Nothing can have been stored.
  }
}

function forgetMedia() {
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const storage = window[name]
      for (const key of Object.keys(storage)) if (MEDIA_KEY.test(key)) storage.removeItem(key)
    } catch {
      // Nothing can have been stored.
    }
  }
}

// --- The preferences window -------------------------------------------------

let preferencesOpen = false
let opener = null
const windowListeners = new Set()

function setPreferencesOpen(open) {
  preferencesOpen = open
  for (const listener of windowListeners) listener()
}

export const arePreferencesOpen = () => preferencesOpen
export function openPreferences() {
  opener = document.activeElement
  setPreferencesOpen(true)
}
export const closePreferences = () => setPreferencesOpen(false)
/** What had focus when the window opened, if it is still on the page. */
export const preferencesOpener = () => (opener instanceof HTMLElement && opener.isConnected && opener !== document.body ? opener : null)
export function subscribePreferences(listener) {
  windowListeners.add(listener)
  return () => windowListeners.delete(listener)
}
