import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PACE } from '@/components/sketch/pencil'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import { I18nProvider } from '@/i18n/I18nProvider'
import { WeddingSceneViewer } from '@/components/weddings/WeddingSceneViewer'
import { WeddingSketch } from '@/components/weddings/WeddingSketch'
import { HOLD, TIMING } from '@/components/weddings/weddingScene'
import { mockReducedMotion } from './reducedMotion'

const Providers = ({ children }) => (
  <I18nProvider>
    <ThemeProvider>{children}</ThemeProvider>
  </I18nProvider>
)

const rootOf = (container) => container.querySelector('.wedding-sketch')

/** Let the drawing come into view (the test observer reports it on the next tick) and its pen start. */
const inView = () => act(() => vi.advanceTimersByTime(1))

/** Wait out a moment's stay. The first stays a little longer, as the landscape is drawn before it. */
const holdFor = (name, first = false) => act(() => vi.advanceTimersByTime((HOLD[name] + (first ? TIMING.people * PACE : 0)) * 1000 + 50))

afterEach(() => {
  vi.useRealTimers()
})

describe('Weddings page sketch', () => {
  it('is a picture, described for assistive technology, that never takes the pointer or focus', () => {
    const { container } = render(<WeddingSketch />, { wrapper: I18nProvider })
    const root = rootOf(container)
    expect(root).toHaveAttribute('role', 'img')
    expect(root.getAttribute('aria-label')).toMatch(/wedding/i)
    expect(root).toHaveClass('pointer-events-none')
    expect(root.querySelectorAll('svg path').length).toBeGreaterThan(200)
    expect(root.querySelector('a, button, input, [tabindex]')).toBeNull()
  })

  it('opens on the couple coming back down the aisle, with petals falling over them', ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, false)
    const { container } = render(<WeddingSketch />, { wrapper: I18nProvider })
    const root = rootOf(container)
    expect(root).toHaveAttribute('data-moment', 'celebration')
    expect(root.querySelectorAll('.wd-petal').length).toBeGreaterThan(20)
    // The bouquet waved and the fist pumped, each turning about its own point.
    const parts = [...root.querySelectorAll('.wd-swing, .wd-pump, .wd-clap, .wd-flutter')]
    expect(parts.length).toBeGreaterThan(20)
    for (const part of parts) expect(part.style.transformOrigin).toMatch(/%/)
  })

  it('moves on to golden hour, then the vows, then back, each in its turn', async ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, false)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { container } = render(<WeddingSketch />, { wrapper: I18nProvider })
    await inView()
    const root = rootOf(container)
    expect(root).toHaveAttribute('data-play', 'on')
    await holdFor('celebration', true)
    expect(root).toHaveAttribute('data-moment', 'golden')
    await holdFor('golden')
    expect(root).toHaveAttribute('data-moment', 'vows')
    await holdFor('vows')
    expect(root).toHaveAttribute('data-moment', 'celebration')
    vi.useRealTimers()
    // The moment that has gone fades away, leaving only the one that has come: its petals, and no lanterns.
    await waitFor(() => expect(root.querySelectorAll('.wd-flame')).toHaveLength(0))
    expect(root.querySelectorAll('.wd-petal').length).toBeGreaterThan(20)
  })

  it('waits while the page is not shown, so no moment is missed', async ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, false)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    onTestFinished(() => visibility.mockRestore())
    const { container } = render(<WeddingSketch />, { wrapper: I18nProvider })
    await inView()
    visibility.mockReturnValue('hidden')
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    await holdFor('celebration', true)
    expect(rootOf(container)).toHaveAttribute('data-moment', 'celebration')
    visibility.mockReturnValue('visible')
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    await holdFor('celebration', true)
    expect(rootOf(container)).toHaveAttribute('data-moment', 'golden')
  })

  it('shows the first moment finished and still with reduced motion', async ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, true)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { container } = render(<WeddingSketch />, { wrapper: I18nProvider })
    await inView()
    const root = rootOf(container)
    expect(root).toHaveAttribute('data-play', 'static')
    expect(root).toHaveAttribute('data-drawn')
    expect(root).toHaveAttribute('data-moment', 'celebration')
    expect(root.querySelectorAll('.wd-petal, .wd-mote')).toHaveLength(0)
    await holdFor('celebration', true)
    expect(root).toHaveAttribute('data-moment', 'celebration')
  })
})

/** A stand-in for the browser's audio context, enough for the scene's mixer: it records what it is asked to do. */
function standInAudio(onTestFinished) {
  const made = []
  const param = (value = 0) => ({ value, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() })
  const node = (extra = {}) => ({ connect: (to) => to, disconnect() {}, ...extra })
  class AudioContext {
    constructor() {
      this.currentTime = 0
      this.state = 'suspended'
      this.sampleRate = 48000
      this.destination = node()
      this.listener = { setPosition: vi.fn(), setOrientation: vi.fn() }
      this.resume = vi.fn(async () => {
        this.state = 'running'
      })
      this.suspend = vi.fn(async () => {
        this.state = 'suspended'
      })
      this.close = vi.fn(async () => {
        this.state = 'closed'
      })
      made.push(this)
    }
    createDynamicsCompressor = () => node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() })
    createGain = () => node({ gain: param(1) })
    createConvolver = () => node({ buffer: null })
    createBuffer = (channels, length, rate) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length))
      return { duration: length / rate, getChannelData: (index) => data[index] }
    }
    createBufferSource = () => node({ playbackRate: param(1), start: vi.fn(), stop: vi.fn() })
    createPanner = () => node({ setPosition: vi.fn() })
    createBiquadFilter = () => node({ frequency: param(), Q: param() })
  }
  vi.stubGlobal('AudioContext', AudioContext)
  onTestFinished(() => vi.unstubAllGlobals())
  return made
}

describe('the Weddings scene’s sound', () => {
  it('is not offered where the browser cannot play it', ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, false)
    render(<WeddingSceneViewer />, { wrapper: Providers })
    expect(screen.queryByRole('button', { name: 'Sound' })).toBeNull()
  })

  it('is off until it is turned on, starts from that click, and can be turned down and off again', async ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, false)
    const contexts = standInAudio(onTestFinished)
    render(<WeddingSceneViewer />, { wrapper: Providers })
    const button = screen.getByRole('button', { name: 'Sound' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).toHaveAttribute('title', expect.stringMatching(/guests.*couple/i))
    // Nothing is made, and nothing heard, until it is asked for.
    expect(contexts).toHaveLength(0)
    expect(screen.queryByRole('slider', { name: 'Scene volume' })).toBeNull()
    fireEvent.click(button)
    expect(contexts).toHaveLength(1)
    expect(contexts[0].resume).toHaveBeenCalled()
    expect(button).toHaveAttribute('aria-pressed', 'true')
    const slider = screen.getByRole('slider', { name: 'Scene volume' })
    fireEvent.change(slider, { target: { value: '0.4' } })
    expect(slider).toHaveValue('0.4')
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('slider', { name: 'Scene volume' })).toBeNull()
    // Turned on again, the same mixer: one context for the visit.
    fireEvent.click(button)
    expect(contexts).toHaveLength(1)
  })

  it('is not offered with reduced motion, where nothing in the scene moves to be heard', ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, true)
    standInAudio(onTestFinished)
    render(<WeddingSceneViewer />, { wrapper: Providers })
    expect(screen.queryByRole('button', { name: 'Sound' })).toBeNull()
  })
})
