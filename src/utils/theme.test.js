// @vitest-environment node
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { THEME_COLORS, THEME_STORAGE_KEY, themeScript } from './theme'

const css = readFileSync(new URL('../styles/globals.css', import.meta.url), 'utf8')

/** The hex colour tokens a rule in globals.css sets. */
function tokensOf(selector) {
  const start = css.indexOf(`\n${selector} {`)
  const block = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries([...block.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name, value]))
}
const light = tokensOf(':root')
const themes = { light, dark: { ...light, ...tokensOf("[data-theme='dark']") } }

/** WCAG 2.2 contrast ratio. */
function contrast(a, b) {
  const luminance = (hex) => {
    const [red, green, blue] = [1, 3, 5].map((i) => {
      const channel = parseInt(hex.slice(i, i + 2), 16) / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

describe.each(Object.entries(themes))('%s theme', (name, tokens) => {
  it('keeps text at 4.5:1 or more on every surface', () => {
    for (const text of ['foreground', 'muted-foreground', 'destructive', 'success']) {
      for (const surface of ['background', 'paper', 'muted']) {
        expect(contrast(tokens[text], tokens[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
    expect(contrast(tokens['primary-foreground'], tokens.primary)).toBeGreaterThanOrEqual(4.5)
    expect(contrast('#ffffff', tokens.ink)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps the edges of controls and the focus ring at 3:1 or more', () => {
    for (const edge of ['input', 'ring']) {
      for (const surface of ['background', 'paper']) {
        expect(contrast(tokens[edge], tokens[surface]), `${edge} on ${surface}`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('gives the browser interface the page’s own colour', () => {
    expect(THEME_COLORS[name]).toBe(tokens.background)
  })
})

describe('the script in <head>', () => {
  /** Run it as a browser would, before the app: which theme does the page start in? */
  function start({ saved = null, systemDark = false, blocked = false } = {}) {
    const root = { dataset: {}, style: {} }
    const meta = { content: '' }
    vm.runInNewContext(themeScript, {
      localStorage: {
        getItem(key) {
          if (blocked) throw new Error('denied')
          return key === THEME_STORAGE_KEY ? saved : null
        },
      },
      matchMedia: () => ({ matches: systemDark }),
      document: { documentElement: root, querySelector: () => meta },
    })
    expect(root.style.colorScheme).toBe(root.dataset.theme)
    expect(meta.content).toBe(THEME_COLORS[root.dataset.theme])
    return root.dataset.theme
  }

  it('prefers the saved choice, then the system', () => {
    expect(start({ saved: 'dark' })).toBe('dark')
    expect(start({ saved: 'light', systemDark: true })).toBe('light')
    expect(start({ systemDark: true })).toBe('dark')
    expect(start()).toBe('light')
  })

  it('copes with a spoilt value or blocked storage', () => {
    expect(start({ saved: 'purple', systemDark: true })).toBe('dark')
    expect(start({ blocked: true, systemDark: true })).toBe('dark')
    expect(start({ blocked: true })).toBe('light')
  })
})
