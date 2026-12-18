import { render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WorkSketch } from '@/components/work/sketch/WorkSketch'
import { mockReducedMotion } from './reducedMotion'

const frameOf = (container) => container.querySelector('.work-sketch-frame')
/** The drawings on the page, by name (`wk-lake` …), the one giving way first. */
const drawingsIn = (container) => [...container.querySelectorAll('.work-sketch')].map((root) => [...root.classList].find((name) => name.startsWith('wk-')))

describe('Work page header sketch', () => {
  it('draws the scene for the filter, hidden from assistive technology and never in the way', () => {
    const { container } = render(<WorkSketch category="photography" />)
    const frame = frameOf(container)
    expect(frame).toHaveAttribute('aria-hidden', 'true')
    expect(frame).toHaveAttribute('data-variant', 'lake')
    expect(frame).toHaveClass('pointer-events-none')
    expect(drawingsIn(container)).toEqual(['wk-lake'])
    expect(frame.querySelectorAll('svg path').length).toBeGreaterThan(20)
    expect(frame.querySelector('a, button, input, [tabindex]')).toBeNull()
  })

  it('changes its scene when the filter changes, the old one giving way', async () => {
    const { container, rerender } = render(<WorkSketch category="photography" />)
    rerender(<WorkSketch category="events" />)
    expect(frameOf(container)).toHaveAttribute('data-variant', 'meadow')
    await waitFor(() => expect(drawingsIn(container)).toEqual(['wk-meadow']))
    rerender(<WorkSketch category="videography" />)
    await waitFor(() => expect(drawingsIn(container)).toEqual(['wk-river']))
  })

  it('draws the range for All Work, and for a filter it does not know', () => {
    const { container, unmount } = render(<WorkSketch category="all" />)
    expect(frameOf(container)).toHaveAttribute('data-variant', 'range')
    unmount()
    const other = render(<WorkSketch category="portraits" />)
    expect(frameOf(other.container)).toHaveAttribute('data-variant', 'range')
  })

  it('sets the pen going and rings spreading on the water when motion is allowed', ({ onTestFinished }) => {
    mockReducedMotion(onTestFinished, false)
    const { container } = render(<WorkSketch category="photography" />)
    expect(container.querySelector('.work-sketch')).not.toHaveAttribute('data-play', 'static')
    expect(container.querySelectorAll('.wk-ripple').length).toBeGreaterThan(0)
  })

  it('appears finished and still with reduced motion', ({ onTestFinished }) => {
    const reduce = mockReducedMotion(onTestFinished, true)
    const { container } = render(<WorkSketch category="photography" />)
    const root = container.querySelector('.work-sketch')
    expect(root).toHaveAttribute('data-play', 'static')
    expect(root).toHaveAttribute('data-drawn')
    expect(container.querySelectorAll('.wk-ripple')).toHaveLength(0)
    // Allowing motion again does not draw it over again.
    reduce(false)
    expect(container.querySelector('.work-sketch')).toHaveAttribute('data-drawn')
  })
})
