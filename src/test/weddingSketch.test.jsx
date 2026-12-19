import { act, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PACE } from '@/components/sketch/pencil'
import { WeddingSketch } from '@/components/weddings/WeddingSketch'
import { HOLD, TIMING } from '@/components/weddings/weddingScene'
import { mockReducedMotion } from './reducedMotion'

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
    const { container } = render(<WeddingSketch />)
    const root = rootOf(container)
    expect(root).toHaveAttribute('role', 'img')
    expect(root.getAttribute('aria-label')).toMatch(/wedding/i)
    expect(root).toHaveClass('pointer-events-none')
    expect(root.querySelectorAll('svg path').length).toBeGreaterThan(200)
    expect(root.querySelector('a, button, input, [tabindex]')).toBeNull()
  })

  it('opens on the couple coming back down the aisle, with petals falling over them', ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, false)
    const { container } = render(<WeddingSketch />)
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
    const { container } = render(<WeddingSketch />)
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
    const { container } = render(<WeddingSketch />)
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
    const { container } = render(<WeddingSketch />)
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
