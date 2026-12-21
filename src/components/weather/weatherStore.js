import { useSyncExternalStore } from 'react'
import { preferenceStorage } from '@/consent/consent'
import { chooseCondition, DEFAULT_WEATHER, normalizeWeather } from './weather'

/**
 * The weather chosen for the scenes: one for the whole site, so the drawing and the 3D view show the same, and
 * the About, Weddings and Contact scenes too, in every tab open on the site. Kept for the next visit.
 */

const KEY = 'kamera8-weather'
const listeners = new Set()

function load() {
  try {
    const saved = preferenceStorage.getItem(KEY)
    return saved ? normalizeWeather(JSON.parse(saved)) : DEFAULT_WEATHER
  } catch {
    return DEFAULT_WEATHER
  }
}

let current = typeof window === 'undefined' ? DEFAULT_WEATHER : load()

function publish(next) {
  current = next
  try {
    preferenceStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Chosen for this visit only.
  }
  for (const listener of listeners) listener()
}

export const getWeather = () => current

/** Another tab chose a weather (or cleared what the site keeps): show the same here. */
function onStorage(event) {
  if (event.key !== KEY && event.key !== null) return
  current = load()
  for (const listener of listeners) listener()
}

export function subscribeWeather(listener) {
  if (listeners.size === 0 && typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

/** Change some of the settings (time, intensity, wind, direction, clouds, visibility). */
export const updateWeather = (patch) => publish(normalizeWeather({ ...current, ...patch }))

/** Choose a condition: its settings come with it. */
export const selectCondition = (condition) => publish(chooseCondition(current, condition))

/** Back to the chosen condition's own settings. */
export const resetWeather = () => publish(chooseCondition(current, current.condition))

/** The weather settings, kept up to date. */
export const useWeather = () => useSyncExternalStore(subscribeWeather, getWeather, () => DEFAULT_WEATHER)
