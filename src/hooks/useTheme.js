import { useContext } from 'react'
import { ThemeContext } from './themeContext'

/**
 * The theme and how to change it: { theme: 'light' | 'dark', setTheme, toggleTheme }.
 * Only needed to show or change the theme; to be coloured by it, use the design
 * tokens (`bg-background`, `text-foreground`, …) or the `dark:` variant.
 */
export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>.')
  return value
}
