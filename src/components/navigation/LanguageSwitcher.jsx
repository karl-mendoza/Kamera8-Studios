import China from 'country-flag-icons/react/3x2/CN'
import Germany from 'country-flag-icons/react/3x2/DE'
import Spain from 'country-flag-icons/react/3x2/ES'
import France from 'country-flag-icons/react/3x2/FR'
import UnitedKingdom from 'country-flag-icons/react/3x2/GB'
import India from 'country-flag-icons/react/3x2/IN'
import Italy from 'country-flag-icons/react/3x2/IT'
import Japan from 'country-flag-icons/react/3x2/JP'
import Philippines from 'country-flag-icons/react/3x2/PH'
import SaudiArabia from 'country-flag-icons/react/3x2/SA'
import SouthKorea from 'country-flag-icons/react/3x2/KR'
import Portugal from 'country-flag-icons/react/3x2/PT'
import { Popover } from 'radix-ui'
import { useI18n } from '@/i18n/useI18n'

/** A flag to spot each language by. Only a picture: the language codes and names do the work. */
const FLAGS = { en: UnitedKingdom, fr: France, es: Spain, de: Germany, pt: Portugal, it: Italy, ja: Japan, zh: China, fil: Philippines, hi: India, ko: SouthKorea, ar: SaudiArabia }

function Flag({ code }) {
  const Picture = FLAGS[code]
  return <Picture aria-hidden="true" focusable="false" className="h-3 w-[18px] shrink-0 rounded-[2px] ring-1 ring-black/15 dark:ring-white/20" />
}

export function LanguageSwitcher({ className = '' }) {
  const { language, setLanguage, t, languages } = useI18n()
  const selected = languages.find(({ code }) => code === language) ?? languages[0]

  return (
    <Popover.Root>
      <Popover.Trigger
        type="button"
        aria-label={t('language.select')}
        title={t('language.select')}
        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-current/15 px-2.5 text-[0.67rem] font-semibold tracking-[0.08em] text-current/85 transition-[background-color,color,border-color] duration-200 hover:border-current/30 hover:bg-current/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${className}`}
      >
        <Flag code={selected.code} />
        <span>{selected.short}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={10}
          aria-label={t('language.select')}
          onOpenAutoFocus={(event) => {
            const active = event.currentTarget.querySelector('[role="radio"][aria-checked="true"]')
            if (!active) return
            event.preventDefault()
            active.focus()
          }}
          onKeyDown={(event) => {
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            const options = [...event.currentTarget.querySelectorAll('[role="radio"]')]
            const current = Math.max(0, options.indexOf(document.activeElement))
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
            options[next]?.focus()
          }}
          className="z-[80] max-h-(--radix-popover-content-available-height) min-w-44 overflow-y-auto overscroll-contain rounded-xl border border-border bg-background/95 p-1.5 text-foreground shadow-xl backdrop-blur-xl data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <div role="radiogroup" aria-label={t('language.select')}>
            {languages.map(({ code, short, name }) => {
              const active = code === language
              return (
                <Popover.Close asChild key={code}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setLanguage(code)}
                    className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-start text-sm transition-colors focus-visible:outline-2 focus-visible:outline-foreground ${
                      active ? 'bg-foreground text-background' : 'text-foreground/75 hover:bg-foreground/[0.07] hover:text-foreground'
                    }`}
                  >
                    <Flag code={code} />
                    <span className="w-6 text-[0.65rem] font-semibold tracking-wide opacity-65">{short}</span>
                    <span className="flex-1">{name}</span>
                    {active ? <span aria-hidden="true" className="size-1.5 rounded-full bg-current" /> : null}
                  </button>
                </Popover.Close>
              )
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
