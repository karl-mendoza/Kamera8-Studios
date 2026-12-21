import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_WEATHER } from '@/components/weather/weather'
import { I18nProvider } from '@/i18n/I18nProvider'
import { WeatherMenu } from '@/components/weather/WeatherMenu'
import { getWeather, selectCondition, subscribeWeather, updateWeather } from '@/components/weather/weatherStore'

afterEach(() => {
  act(() => {
    selectCondition('clear')
    updateWeather({ time: 'auto' })
  })
  window.localStorage.clear()
})

describe('the weather menu', () => {
  it('says it is the weather: named, and a sun with a cloud even in clear weather, not the theme switch\'s sun', () => {
    render(<WeatherMenu />, { wrapper: I18nProvider })
    const button = screen.getByRole('button', { name: 'Weather: Clear, time of day automatic' })
    expect(button).toHaveTextContent('Weather')
    expect(button.querySelector('svg')).toHaveClass('lucide-cloud-sun')
  })

  it('opens on the weather chosen, so the arrow keys go on from it', async () => {
    act(() => selectCondition('rain'))
    render(<WeatherMenu />, { wrapper: I18nProvider })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Weather: Rain, time of day automatic' }))
    expect(screen.getByRole('radio', { name: 'Rain' })).toHaveFocus()
  })
})

describe('the chosen weather, in every tab', () => {
  it('follows a weather chosen in another tab, and goes back to clear when the site\'s storage is cleared there', () => {
    const changed = vi.fn()
    const stop = subscribeWeather(changed)
    window.localStorage.setItem('kamera8-weather', JSON.stringify({ ...DEFAULT_WEATHER, condition: 'snow' }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'kamera8-weather' }))
    expect(getWeather().condition).toBe('snow')
    expect(changed).toHaveBeenCalledTimes(1)
    // Something else the site keeps changed there: not the weather.
    window.dispatchEvent(new StorageEvent('storage', { key: 'kamera8-theme' }))
    expect(changed).toHaveBeenCalledTimes(1)
    window.localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(getWeather()).toEqual(DEFAULT_WEATHER)
    stop()
  })
})
