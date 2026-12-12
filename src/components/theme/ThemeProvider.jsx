import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { ThemeContext } from '@/hooks/themeContext'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { applyTheme, DARK_QUERY, isTheme, readSavedTheme, saveTheme, THEME_STORAGE_KEY } from '@/utils/theme'

/**
 * Holds the site's theme: the visitor's saved choice, else whatever their
 * system prefers (and follows it as it changes). A choice made in another tab
 * applies here too. Changing it re-renders only what calls useTheme().
 */
export function ThemeProvider({ children }) {
  const [choice, setChoice] = useState(readSavedTheme)
  const systemDark = useMediaQuery(DARK_QUERY)
  const theme = choice ?? (systemDark ? 'dark' : 'light')

  useLayoutEffect(() => applyTheme(theme), [theme])

  useEffect(() => {
    const onStorage = (event) => {
      // `key` is null when all of storage was cleared.
      if (event.key === THEME_STORAGE_KEY || event.key === null) setChoice(isTheme(event.newValue) ? event.newValue : null)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setTheme = useCallback((next) => {
    saveTheme(next)
    setChoice(next)
  }, [])

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark') }),
    [theme, setTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
