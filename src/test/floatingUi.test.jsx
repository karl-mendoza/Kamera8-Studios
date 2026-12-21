import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BackToTop } from '@/components/navigation/BackToTop'
import { LiveVisitors } from '@/components/presence/LiveVisitors'
import { I18nProvider } from '@/i18n/I18nProvider'
import { createPresence } from '@/services/presence'
import { jsonResponse, routeFetch } from './fetchMock'

const beats = () => fetch.mock.calls.filter(([url]) => url === '/api/presence')
const visitorOf = ([, init]) => JSON.parse(init.body).visitor

afterEach(() => {
  vi.useRealTimers()
  window.scrollY = 0
})

describe('back to top', () => {
  const button = () => screen.getByRole('button', { name: 'Back to top', hidden: true })
  const scrollTo = async (y) => {
    window.scrollY = y
    fireEvent.scroll(window)
    await act(() => new Promise((resolve) => requestAnimationFrame(resolve)))
  }

  it('appears once the page is scrolled, follows how far it is read, and goes at the top', async () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: window.innerHeight + 2000 })
    render(<BackToTop />, { wrapper: I18nProvider })
    expect(button()).toHaveAttribute('data-shown', 'false')
    expect(button()).toHaveAttribute('inert')

    await scrollTo(1000)
    expect(button()).toHaveAttribute('data-shown', 'true')
    expect(button().style.getPropertyValue('--read')).toBe('0.5')

    await userEvent.setup().click(button())
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
    await scrollTo(0)
    expect(button()).toHaveAttribute('data-shown', 'false')
    delete document.documentElement.scrollHeight
  })

  it('keeps out of the way of what needs its corner, and of the privacy question', async () => {
    const map = document.createElement('div')
    map.setAttribute('data-keep-corner', '')
    map.getBoundingClientRect = () => ({ top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth })
    document.body.append(map)
    const view = render(<BackToTop />, { wrapper: I18nProvider })
    await scrollTo(1000)
    expect(button()).toHaveAttribute('data-shown', 'false')
    map.remove()
    await scrollTo(1001)
    expect(button()).toHaveAttribute('data-shown', 'true')

    view.unmount()
    localStorage.clear()
    render(<BackToTop />, { wrapper: I18nProvider })
    await scrollTo(1002)
    expect(button()).toHaveAttribute('data-shown', 'false')
  })
})

describe('live visitors', () => {
  it('shows only the number the server gives', async () => {
    fetch.mockImplementation(routeFetch({ '/api/presence': () => jsonResponse({ count: 128 }) }))
    render(<LiveVisitors />, { wrapper: I18nProvider })
    expect(screen.getByText('Counting visitors…')).toBeInTheDocument()
    expect(await screen.findByText('128')).toBeInTheDocument()
    expect(screen.getByText('Live')).toBeInTheDocument()
    expect(document.querySelector('[data-presence="live"]')).toHaveTextContent('128 Online Visitors')
  })

  it('says so when there is no count, and shows no number', async () => {
    render(<LiveVisitors />, { wrapper: I18nProvider })
    await waitFor(() => expect(document.querySelector('[data-presence]')).toHaveAttribute('data-presence', 'unavailable'))
    expect(document.querySelector('[data-presence]').textContent).toBe('Live visitor count unavailable')
  })

  it('keeps saying it is here, survives a missed answer, gives up a stale number and recovers', async () => {
    vi.useFakeTimers()
    let online = true
    fetch.mockImplementation(routeFetch({ '/api/presence': () => (online ? jsonResponse({ count: 3 }) : jsonResponse({ error: { code: 'UNAVAILABLE' } }, 503)) }))
    const presence = createPresence()
    const stop = presence.subscribe(() => {})
    await vi.advanceTimersByTimeAsync(300)
    expect(presence.getState()).toEqual({ status: 'live', count: 3 })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(beats()).toHaveLength(2)
    expect(new Set(beats().map(visitorOf)).size).toBe(1)

    online = false
    await vi.advanceTimersByTimeAsync(20_000)
    expect(presence.getState().status).toBe('live')
    await vi.advanceTimersByTimeAsync(20_000)
    expect(presence.getState()).toEqual({ status: 'unavailable', count: null })
    online = true
    await vi.advanceTimersByTimeAsync(40_000)
    expect(presence.getState()).toEqual({ status: 'live', count: 3 })

    const sent = beats().length
    stop()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(beats()).toHaveLength(sent)
  })

  it('counts tabs open together as one visitor, keeps nothing in the browser, and says when it leaves', async () => {
    const beacon = vi.fn(() => true)
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon: beacon }))
    fetch.mockImplementation(routeFetch({ '/api/presence': () => jsonResponse({ count: 1 }) }))
    const before = Object.keys(localStorage).length + Object.keys(sessionStorage).length
    const first = createPresence()
    const second = createPresence()
    const stops = [first.subscribe(() => {}), second.subscribe(() => {})]
    await waitFor(() => expect(beats().length).toBeGreaterThanOrEqual(2), { timeout: 3000 })
    expect(new Set(beats().map(visitorOf)).size).toBe(1)
    expect(Object.keys(localStorage).length + Object.keys(sessionStorage).length).toBe(before)

    stops[1]()
    window.dispatchEvent(new Event('pagehide'))
    expect(beacon).toHaveBeenCalledTimes(1)
    expect(beacon.mock.calls[0][0]).toBe('/api/presence')
    stops[0]()
    vi.unstubAllGlobals()
  })
})
