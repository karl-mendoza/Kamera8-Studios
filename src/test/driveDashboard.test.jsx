import { act, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DriveDashboard } from '@/components/contact/map/DriveDashboard'
import { I18nProvider } from '@/i18n/I18nProvider'

afterEach(() => vi.useRealTimers())

it('keeps local time when parked and displays the active session in seconds and kilometres', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 5, 2, 13, 5, 9))
  const stats = { elapsed: 0, metres: 0 }
  const map = { getDriveStats: () => stats }
  const { unmount } = render(<I18nProvider><DriveDashboard map={map} /></I18nProvider>)
  const values = () => within(screen.getByLabelText('Driving dashboard')).getAllByRole('definition')
    .map((dd) => dd.querySelector('.sr-only').textContent)
  expect(values()).toEqual(['13:05:09', '00:00:00', '0.00 km'])
  Object.assign(stats, { elapsed: 65.9, metres: 12345.6 })
  act(() => vi.advanceTimersByTime(1000))
  expect(values()).toEqual(['13:05:10', '00:01:05', '12.35 km'])
  act(() => vi.advanceTimersByTime(2000))
  expect(values()).toEqual(['13:05:12', '00:01:05', '12.35 km'])
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
