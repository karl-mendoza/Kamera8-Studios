import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HeroVideo } from '@/components/sections/HeroVideo'
import { CONSENT_KEY, FUNCTIONAL_KEYS, POLICY_VERSION, acceptAll, getConsent, isAllowed, preferenceStorage, rejectOptional, saveConsent } from '@/consent/consent'
import { LANGUAGES, LANGUAGE_STORAGE_KEY, resources } from '@/i18n/locales'
import { policies } from '@/i18n/policy'
import { createClock } from '@/utils/clock'
import { renderApp } from './renderApp'

const MAP_STYLE = 'kamera8-contact-map-style'
const film = { type: 'youtube', youTubeId: 'X1MRviPGIL4', src: '', poster: 'https://i.ytimg.com/vi/x/maxresdefault.jpg', posterFallback: null, delayMs: 0 }
const card = () => screen.queryByRole('region', { name: 'Your Privacy Matters' })
const youTube = () => document.querySelector('script[src*="youtube.com"]')
const saved = () => JSON.parse(localStorage.getItem(CONSENT_KEY))

beforeEach(() => {
  localStorage.clear()
  youTube()?.remove()
})

describe('the consent card', () => {
  it('asks on the first visit, with three choices of the same look, and allows nothing before an answer', async () => {
    renderApp('/disclaimer')
    expect(card()).toBeInTheDocument()
    const buttons = within(card()).getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['Accept all', 'Reject optional', 'Customize preferences'])
    expect(new Set(buttons.map((button) => button.className)).size).toBe(1)
    expect(isAllowed('functional')).toBe(false)
    expect(isAllowed('media')).toBe(false)
  })

  it('accepts everything, remembers it, and does not ask again', async () => {
    const user = userEvent.setup()
    const view = renderApp('/disclaimer')
    await user.click(screen.getByRole('button', { name: 'Accept all' }))
    await waitFor(() => expect(card()).not.toBeInTheDocument())
    expect(screen.getByText('Your privacy preferences have been saved.')).toBeInTheDocument()
    expect(saved()).toMatchObject({ version: POLICY_VERSION, status: 'accepted', categories: { functional: true, media: true } })
    expect(Date.parse(saved().updatedAt)).not.toBeNaN()

    view.unmount()
    renderApp('/disclaimer')
    expect(card()).not.toBeInTheDocument()
  })

  it('rejects everything optional', async () => {
    const user = userEvent.setup()
    renderApp('/disclaimer')
    await user.click(screen.getByRole('button', { name: 'Reject optional' }))
    await waitFor(() => expect(card()).not.toBeInTheDocument())
    expect(saved()).toMatchObject({ status: 'rejected', categories: { functional: false, media: false } })
  })

  it('lets one category be chosen, and keeps focus and the Escape key working in the window', async () => {
    const user = userEvent.setup()
    renderApp('/disclaimer')
    await user.click(screen.getByRole('button', { name: 'Customize preferences' }))
    expect(screen.getByRole('dialog', { name: 'Privacy Preferences' })).toBeInTheDocument()
    expect(screen.getAllByRole('switch')).toHaveLength(2) // Essential cannot be switched off.
    for (const option of screen.getAllByRole('switch')) expect(option).not.toBeChecked()

    // Closing without saving is not a choice.
    await user.keyboard('{Escape}')
    await waitFor(() => expect(card()).toBeInTheDocument())
    expect(getConsent()).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Customize preferences' }))
    await user.click(screen.getByRole('switch', { name: 'Functional' }))
    await user.click(screen.getByRole('button', { name: 'Save preferences' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(saved()).toMatchObject({ status: 'custom', categories: { functional: true, media: false } })
  })

  it('opens again from the footer to change the choice, and keeps a short history', async () => {
    acceptAll()
    const user = userEvent.setup()
    renderApp('/disclaimer')
    const link = screen.getByRole('button', { name: 'Privacy Preferences' })
    await user.click(link)
    expect(screen.getByRole('switch', { name: 'External media' })).toBeChecked()
    await user.click(screen.getByRole('switch', { name: 'External media' }))
    await user.click(screen.getByRole('button', { name: 'Save preferences' }))
    expect(isAllowed('media')).toBe(false)
    expect(saved().history.map(({ status }) => status)).toEqual(['accepted', 'custom'])
    await waitFor(() => expect(link).toHaveFocus())
  })

  it('asks again when the policy has changed, or the record is damaged', () => {
    acceptAll()
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ ...saved(), version: '2020-01-01' }))
    expect(getConsent()).toBeNull()
    expect(isAllowed('media')).toBe(false)
    localStorage.setItem(CONSENT_KEY, '{broken')
    expect(getConsent()).toBeNull()
    renderApp('/disclaimer')
    expect(card()).toBeInTheDocument()
  })

  it('is fully translated', async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'de')
    renderApp('/disclaimer')
    const german = await screen.findByRole('region', { name: resources.de['consent.title'] })
    for (const key of ['consent.acceptAll', 'consent.reject', 'consent.customize']) {
      expect(within(german).getByRole('button', { name: resources.de[key] })).toBeInTheDocument()
    }
  })
})

describe('what consent controls', () => {
  it('keeps optional preferences out of the browser until allowed, and removes them when withdrawn', () => {
    preferenceStorage.setItem(MAP_STYLE, 'streets')
    expect(localStorage.getItem(MAP_STYLE)).toBeNull()
    expect(preferenceStorage.getItem(MAP_STYLE)).toBe('streets') // for this visit

    acceptAll()
    expect(localStorage.getItem(MAP_STYLE)).toBe('streets')

    localStorage.setItem('kamera8-theme', 'dark')
    localStorage.setItem('yt-remote-device-id', 'x')
    sessionStorage.setItem('yt-remote-session-app', 'x')
    rejectOptional()
    for (const key of FUNCTIONAL_KEYS) expect(localStorage.getItem(key)).toBeNull()
    expect(localStorage.getItem('yt-remote-device-id')).toBeNull()
    expect(sessionStorage.getItem('yt-remote-session-app')).toBeNull()
    expect(localStorage.getItem('kamera8-theme')).toBe('dark') // essential
    expect(preferenceStorage.getItem(MAP_STYLE)).toBe('streets') // still, until the page closes
  })

  it('deletes preferences saved before there was a choice, when the visitor refuses', () => {
    localStorage.setItem('kamera8-weather', '{}')
    rejectOptional()
    expect(localStorage.getItem('kamera8-weather')).toBeNull()
  })

  it('does not load YouTube before consent, loads it on consent, and takes it away on withdrawal', async () => {
    const destroy = vi.fn()
    const Player = vi.fn(
      class {
        destroy = destroy
      },
    )
    const { container } = render(<HeroVideo video={film} fallbackPoster="" paused={false} clock={createClock()} />)
    expect(container.querySelector('img')).toHaveAttribute('src', film.poster)
    expect(youTube()).toBeNull()

    act(() => saveConsent({ functional: true }))
    expect(youTube()).toBeNull()

    window.YT = { Player, PlayerState: {} }
    try {
      act(() => saveConsent({ media: true }))
      await waitFor(() => expect(Player).toHaveBeenCalledTimes(1))
      act(() => rejectOptional())
      expect(destroy).toHaveBeenCalledTimes(1)
      expect(container.querySelector('img')).toHaveAttribute('src', film.poster)
    } finally {
      delete window.YT
    }
  })
})

describe('the privacy policy', () => {
  it('opens from the footer', async () => {
    rejectOptional()
    const user = userEvent.setup()
    const { router } = renderApp('/disclaimer')
    await user.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Privacy Policy' }))
    expect(router.state.location.pathname).toBe('/privacy-policy')
    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy Policy' }, { timeout: 5000 })).toBeInTheDocument()
    for (const { title } of policies.en.sections) expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
    // No address of the studio's own is set: none is made up.
    expect(within(screen.getByRole('main')).queryByText(/@/)).not.toBeInTheDocument()
    await user.click(within(screen.getByRole('main')).getByRole('button', { name: 'Privacy Preferences' }))
    expect(screen.getByRole('dialog', { name: 'Privacy Preferences' })).toBeInTheDocument()
  })

  it('has the same parts in every language, all of them translated', () => {
    const shape = (value) => {
      if (typeof value === 'string') return value.match(/\{\w+\}|\*/g)?.sort().join('') ?? ''
      if (Array.isArray(value)) return value.map(shape)
      if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, key === 'id' || key === 'when' ? part : shape(part)]))
      return value
    }
    const texts = (value) => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [])
    const english = new Set(texts(policies.en.sections.flatMap(({ blocks }) => blocks)).filter((text) => text.length > 20))
    for (const { code } of LANGUAGES) {
      expect(shape(policies[code]), code).toEqual(shape(policies.en))
      if (code !== 'en') expect(texts(policies[code]).filter((text) => english.has(text)), code).toEqual([])
    }
  })
})

describe('the contact form', () => {
  it('says how the details are used and links to the policy, with no marketing question', async () => {
    renderApp('/contact')
    const form = await screen.findByRole('form', {}, { timeout: 5000 })
    expect(form).toHaveTextContent('The information you provide will be used by Kamera8 Studios to respond to your inquiry')
    expect(within(form).getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy-policy')
    expect(within(form).queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
