import { act } from '@testing-library/react'
import { vi } from 'vitest'

export function mockReducedMotion(onTestFinished, matches = false) {
  const motion = Object.assign(new EventTarget(), { matches })
  const matchMedia = window.matchMedia
  const media = vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    query === '(prefers-reduced-motion: reduce)' ? motion : matchMedia(query),
  )
  onTestFinished(() => media.mockRestore())
  return (value) => {
    motion.matches = value
    act(() => motion.dispatchEvent(new Event('change')))
  }
}
