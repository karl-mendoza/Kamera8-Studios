import { useContext } from 'react'
import { ThemeContext } from '@/hooks/themeContext'

/** The site's theme, light or dark, for the weather's colours: light where nothing provides one (a drawing on its own). */
export const useThemeName = () => useContext(ThemeContext)?.theme ?? 'light'
