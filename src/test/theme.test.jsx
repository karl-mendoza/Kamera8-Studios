import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_STORAGE_KEY } from '@/utils/theme'
import { renderApp } from './renderApp'

const pageTheme = () => document.documentElement.dataset.theme
/** The switches in the bar: one for phones, one for wider screens (CSS shows one of them). */
const switches = () => within(screen.getByRole('banner')).getAllByRole('switch', { name: 'Dark mode' })

/** A system set to dark or light, which can change its mind. */
function system(dark) {
  const listeners = new Set()
  const query = { matches: dark, addEventListener: (_, on) => listeners.add(on), removeEventListener: (_, on) => listeners.delete(on) }
  vi.spyOn(window, 'matchMedia').mockImplementation((media) =>
    media.includes('prefers-color-scheme') ? query : { matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} },
  )
  return (next) => {
    query.matches = next
    for (const on of listeners) on()
  }
}

const forget = () => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
}
beforeEach(forget)
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  forget()
})

describe('light and dark themes', () => {
  it('switches with the mouse or the keyboard, says which is on, and remembers it', async () => {
    const user = userEvent.setup()
    renderApp('/contact')
    expect(pageTheme()).toBe('light')
    const [toggle] = switches()
    expect(toggle).not.toBeChecked()

    await user.click(toggle)
    expect(pageTheme()).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    for (const each of switches()) expect(each).toBeChecked()

    toggle.focus()
    await user.keyboard('[Space]')
    expect(pageTheme()).toBe('light')
    await user.keyboard('[Enter]')
    expect(pageTheme()).toBe('dark')
  })

  it('starts with the saved choice, whatever the system prefers', () => {
    system(true)
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    renderApp('/contact')
    expect(pageTheme()).toBe('light')
  })

  it('follows the system until a choice is made', async () => {
    const setSystem = system(true)
    renderApp('/contact')
    expect(pageTheme()).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
    act(() => setSystem(false))
    expect(pageTheme()).toBe('light')

    await userEvent.setup().click(switches()[0])
    act(() => setSystem(false))
    expect(pageTheme()).toBe('dark')
  })

  it('follows a choice made in another tab', () => {
    renderApp('/contact')
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'dark' })))
    expect(pageTheme()).toBe('dark')
  })

  it('reads the lake canvas colours after the new theme reaches the page', async () => {
    vi.stubGlobal('CanvasRenderingContext2D', class {})
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ setTransform() {} })
    const themes = []
    const computedStyle = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, ...args) => {
      if (element.matches('.contact-sketch canvas')) themes.push(pageTheme())
      return computedStyle(element, ...args)
    })

    const user = userEvent.setup()
    renderApp('/contact')
    await waitFor(() => expect(themes.at(-1)).toBe('light'), { timeout: 5000 })
    await user.click(switches()[0])
    expect(themes.at(-1)).toBe('dark')
  })

  it('leaves the page as it is: nothing is mounted again, and what was typed stays', async () => {
    const user = userEvent.setup()
    renderApp('/contact')
    const name = await screen.findByLabelText('Name', {}, { timeout: 5000 })
    await user.type(name, 'Ada')
    await user.click(switches()[0])
    await waitFor(() => expect(pageTheme()).toBe('dark'))
    expect(screen.getByLabelText('Name')).toBe(name)
    expect(name).toHaveValue('Ada')
  })

  it('is in the phone menu too', async () => {
    const user = userEvent.setup()
    renderApp('/contact')
    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('switch', { name: 'Dark mode' }))
    expect(pageTheme()).toBe('dark')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
