import { Users } from 'lucide-react'
import { motion } from 'motion/react'
import { useSyncExternalStore } from 'react'
import { languageTag } from '@/i18n/languageTag'
import { useI18n } from '@/i18n/useI18n'
import { presence } from '@/services/presence'
import { cn } from '@/utils/cn'
import { EASE_OUT_EXPO } from '@/utils/motion'

/**
 * How many visitors are on the site now, on the dark hero and footer. Shows the server's number or says there is
 * none; with `quiet`, shows nothing until there is one.
 */
export function LiveVisitors({ className, quiet = false }) {
  const { language, t } = useI18n()
  const { status, count } = useSyncExternalStore(presence.subscribe, presence.getState)
  const live = status === 'live'
  if (quiet && !live) return null
  const plural = live && new Intl.PluralRules(language).select(count) === 'one' ? 'one' : 'other'

  return (
    <div
      data-presence={status}
      className={cn('inline-flex h-10 items-center gap-3 rounded-full border border-white/18 bg-white/[0.05] px-4 text-sm text-white/75', className)}
    >
      <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="relative flex size-2">
          {live ? <span className="absolute inset-0 animate-ping rounded-full bg-[#5fd08a] opacity-60 [animation-duration:2.4s] motion-reduce:hidden" /> : null}
          <span className={cn('relative size-2 rounded-full', live ? 'bg-[#5fd08a] shadow-[0_0_8px_rgb(95_208_138/0.65)]' : 'bg-white/35')} />
        </span>
        {live ? <span className="text-[0.66rem] font-semibold tracking-[0.18em] uppercase">{t('presence.live')}</span> : null}
      </span>
      {live ? (
        <span className="inline-flex items-center gap-2 border-s border-white/18 ps-3 whitespace-nowrap">
          <Users aria-hidden="true" className="size-4 text-white/60" strokeWidth={1.5} />
          <motion.span
            key={count}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="font-medium text-white tabular-nums"
          >
            {count.toLocaleString(languageTag(language))}
          </motion.span>{' '}
          {t(`presence.${plural}`)}
        </span>
      ) : (
        <span>{t(status === 'loading' ? 'presence.loading' : 'presence.unavailable')}</span>
      )}
    </div>
  )
}
