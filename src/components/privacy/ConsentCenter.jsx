import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Dialog, Switch } from 'radix-ui'
import { useEffect, useId, useState } from 'react'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { OPTIONAL_CATEGORIES, acceptAll, closePreferences, openPreferences, preferencesOpener, rejectOptional, saveConsent } from '@/consent/consent'
import { useConsent, usePreferencesOpen } from '@/consent/useConsent'
import { languageTag } from '@/i18n/languageTag'
import { useI18n } from '@/i18n/useI18n'
import { cn } from '@/utils/cn'
import { EASE_OUT_EXPO } from '@/utils/motion'

/** Dark charcoal in both themes, like the site's other stages. */
const SURFACE = 'on-ink border border-white/12 bg-[#1a1918] text-white shadow-2xl shadow-black/40'
/** Every choice looks the same: none is pushed forward and none is hidden. */
const CHOICE =
  'inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-white/45 bg-white/[0.07] px-4 py-2 text-center text-[0.68rem] leading-snug font-medium tracking-[0.12em] uppercase transition-colors duration-300 hover:border-white hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
const LINK = 'underline underline-offset-4 decoration-white/40 transition-colors hover:text-white hover:decoration-white'
const NOTICE_MS = 4000

/** Focus goes back to what opened the window or, when that is gone, to the page. */
function returnFocus() {
  const target = preferencesOpener() ?? document.getElementById('main')
  target?.focus({ preventScroll: true })
}

function Category({ name, checked, onChange }) {
  const { t } = useI18n()
  const id = useId()
  const essential = name === 'essential'
  return (
    <li className="flex items-start justify-between gap-6 py-5">
      <div>
        <h3 id={`${id}-name`} className="text-sm font-medium">
          {t(`consent.${name}.name`)}
        </h3>
        <p id={`${id}-text`} className="mt-1.5 text-sm leading-relaxed text-white/65">
          {t(`consent.${name}.text`)}
        </p>
      </div>
      {essential ? (
        <span className="mt-0.5 shrink-0 text-xs text-white/65">{t('consent.alwaysOn')}</span>
      ) : (
        <Switch.Root
          dir="ltr"
          checked={checked}
          onCheckedChange={onChange}
          aria-labelledby={`${id}-name`}
          aria-describedby={`${id}-text`}
          className="relative h-7 w-12 shrink-0 cursor-pointer rounded-full border border-white/45 bg-white/10 transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-[state=checked]:border-white data-[state=checked]:bg-white"
        >
          <Switch.Thumb className="block size-5 translate-x-[3px] rounded-full bg-white transition-transform duration-300 ease-out-expo data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-ink" />
        </Switch.Root>
      )}
    </li>
  )
}

function Preferences({ onSaved }) {
  const { language, t } = useI18n()
  const consent = useConsent()
  const [draft, setDraft] = useState(() => ({ ...consent?.categories }))
  const finish = (save) => () => {
    save()
    onSaved()
  }
  return (
    <>
      <div className="flex items-start justify-between gap-6">
        <Dialog.Title className="font-display text-3xl leading-tight">{t('footer.preferences')}</Dialog.Title>
        <Dialog.Close
          aria-label={t('nav.close')}
          className="-mt-1 -me-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </Dialog.Close>
      </div>
      <Dialog.Description className="mt-3 text-sm leading-relaxed text-white/75">{t('consent.intro')}</Dialog.Description>
      <ul className="mt-4 divide-y divide-white/12 border-y border-white/12">
        <Category name="essential" />
        {OPTIONAL_CATEGORIES.map((name) => (
          <Category key={name} name={name} checked={draft[name] === true} onChange={(on) => setDraft((current) => ({ ...current, [name]: on }))} />
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-white/65">
        <PrefetchLink to="/privacy-policy" onClick={closePreferences} className={LINK}>
          {t('footer.privacy')}
        </PrefetchLink>
        {consent ? (
          <span className="ms-3">
            {t('consent.lastSaved', {
              date: new Intl.DateTimeFormat(languageTag(language), { dateStyle: 'long', timeStyle: 'short' }).format(new Date(consent.updatedAt)),
            })}
          </span>
        ) : null}
      </p>
      <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
        <button type="button" className={CHOICE} onClick={finish(acceptAll)}>
          {t('consent.acceptAll')}
        </button>
        <button type="button" className={CHOICE} onClick={finish(rejectOptional)}>
          {t('consent.reject')}
        </button>
        <button type="button" className={CHOICE} onClick={finish(() => saveConsent(draft))}>
          {t('consent.save')}
        </button>
      </div>
    </>
  )
}

/**
 * The privacy choices: a card asking for them until one is made (it does not block the page, and comes first in the
 * keyboard's order), and the preferences window, which the footer and the privacy policy open too.
 */
export function ConsentCenter() {
  const { t } = useI18n()
  const consent = useConsent()
  const open = usePreferencesOpen()
  const id = useId()
  const [notice, setNotice] = useState(false)

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(false), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  const choose = (save) => () => {
    save()
    setNotice(true)
    // The card, and the button pressed in it, are gone.
    document.getElementById('main')?.focus({ preventScroll: true })
  }

  return (
    <>
      <AnimatePresence>
        {!consent && !open ? (
          <motion.section
            key="consent"
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-text`}
            data-consent=""
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className={cn(
              SURFACE,
              'fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[65] mx-auto max-h-[calc(100svh-1.5rem)] max-w-[44rem] overflow-y-auto rounded-2xl p-5 sm:bottom-6 sm:p-7',
            )}
          >
            <h2 id={`${id}-title`} className="font-display text-[1.75rem] leading-tight">
              {t('consent.title')}
            </h2>
            <p id={`${id}-text`} className="mt-2 text-sm leading-relaxed text-white/75">
              {t('consent.description')}{' '}
              <PrefetchLink to="/privacy-policy" className={LINK}>
                {t('footer.privacy')}
              </PrefetchLink>
            </p>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
              <button type="button" className={CHOICE} onClick={choose(acceptAll)}>
                {t('consent.acceptAll')}
              </button>
              <button type="button" className={CHOICE} onClick={choose(rejectOptional)}>
                {t('consent.reject')}
              </button>
              <button type="button" className={CHOICE} onClick={openPreferences}>
                {t('consent.customize')}
              </button>
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>

      <Dialog.Root open={open} onOpenChange={(next) => !next && closePreferences()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[85] bg-black/60 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
          <Dialog.Content
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              returnFocus()
            }}
            className={cn(
              SURFACE,
              'fixed inset-x-3 top-1/2 z-[86] mx-auto max-h-[calc(100svh-1.5rem)] max-w-[40rem] -translate-y-1/2 overflow-y-auto rounded-2xl p-5 outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in sm:p-8',
            )}
          >
            <Preferences
              onSaved={() => {
                closePreferences()
                setNotice(true)
              }}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Always on the page, so assistive technology hears the message when it is filled in. */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[65] flex justify-center">
        {notice ? <p className={cn(SURFACE, 'animate-fade-in rounded-full px-5 py-3 text-center text-sm')}>{t('consent.saved')}</p> : null}
      </div>
    </>
  )
}
