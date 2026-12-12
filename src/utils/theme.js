/**
 * The site's light and dark themes: which one applies, remembering a choice,
 * and switching the page over. The colours themselves are the design tokens in
 * src/styles/globals.css; a theme is on when <html data-theme> names it.
 *
 * Also read at build time by plugins/site-meta.js, so nothing here touches the
 * browser until it is called.
 */
export const THEME_STORAGE_KEY = 'kamera8-theme'
export const DARK_QUERY = '(prefers-color-scheme: dark)'
/** The browser's own interface around the page: each theme's `--background`. */
export const THEME_COLORS = { light: '#f6f5f1', dark: '#141311' }

export const isTheme = (value) => value === 'light' || value === 'dark'

/** The visitor's saved choice, or null if they haven't made one (or storage is blocked). */
export function readSavedTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isTheme(saved) ? saved : null
  } catch {
    return null
  }
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Storage is blocked: the choice still holds until the page is closed.
  }
}

/** Fades of colour on hover and scroll; movement, opacity and everything else are left alone. */
const isColourFade = ({ transitionProperty }) => /color|^(fill|stroke|box-shadow|text-shadow)$/.test(transitionProperty ?? '')

/**
 * Put a theme on the page. Only the tokens change: nothing is rendered again,
 * so animations, video and scroll carry on where they are.
 *
 * Parts that fade their colours on hover would fade across behind everything
 * else, so the colour fades this sets off (and no others) are finished at once.
 * A few passes, as text inside those parts inherits the colour one step later.
 */
export function applyTheme(theme) {
  const root = document.documentElement
  if (root.dataset.theme === theme) return
  const running = new Set(document.getAnimations?.() ?? [])
  root.dataset.theme = theme
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  for (let pass = 0; pass < 5; pass += 1) {
    const started = (document.getAnimations?.() ?? []).filter((animation) => !running.has(animation) && isColourFade(animation))
    if (started.length === 0) return
    for (const fade of started) fade.finish()
  }
}

/** Run in <head>, before anything is painted, so a page never starts in the wrong theme. */
export const themeScript = `(function(){var t=null;try{t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}if(t!=='light'&&t!=='dark')t=matchMedia(${JSON.stringify(DARK_QUERY)}).matches?'dark':'light';var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=${JSON.stringify(THEME_COLORS)}[t]})()`
