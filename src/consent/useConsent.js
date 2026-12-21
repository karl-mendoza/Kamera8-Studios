import { useSyncExternalStore } from 'react'
import { arePreferencesOpen, getConsent, isAllowed, subscribeConsent, subscribePreferences } from './consent'

/** The visitor's privacy choice, or null while there is none. */
export const useConsent = () => useSyncExternalStore(subscribeConsent, getConsent)

/** Whether an optional category may run now; follows every change of mind. */
export const useAllowed = (category) => useSyncExternalStore(subscribeConsent, () => isAllowed(category))

export const usePreferencesOpen = () => useSyncExternalStore(subscribePreferences, arePreferencesOpen)
