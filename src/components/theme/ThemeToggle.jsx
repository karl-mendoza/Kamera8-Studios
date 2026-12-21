import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'

const ICON = 'absolute size-[1.15rem] transition-[rotate,scale,opacity] duration-500 ease-out-expo'

/**
 * Switches between the light and dark themes: a sun by day, a moon by night.
 * A switch to assistive technology, announced as "Dark mode, on" or "off".
 */
export function ThemeToggle({ className }) {
  const { theme, toggleTheme } = useTheme()
  const { t } = useI18n()
  const dark = theme === 'dark'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t('theme.dark')}
      title={t(dark ? 'theme.toLight' : 'theme.toDark')}
      onClick={toggleTheme}
      className={cn(
        'relative flex size-11 shrink-0 items-center justify-center rounded-full transition-[background-color] duration-300 hover:bg-current/10',
        className,
      )}
    >
      <Sun aria-hidden="true" strokeWidth={1.5} className={cn(ICON, dark ? 'scale-50 -rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100')} />
      <Moon aria-hidden="true" strokeWidth={1.5} className={cn(ICON, dark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 rotate-90 opacity-0')} />
    </button>
  )
}
