import { motion } from 'motion/react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { X } from 'lucide-react'
import { NAV_LINKS } from '@/data/navigation'
import { site } from '@/data/site'
import { SocialLinks } from '@/components/social/SocialLinks'
import { ThemeToggle } from '@/components/theme/ThemeToggle'
import { EASE_OUT_EXPO } from '@/utils/motion'
import { pad } from '@/utils/format'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'
import { PrefetchNavLink } from './PrefetchLink'
import { LanguageSwitcher } from './LanguageSwitcher'
import { useI18n } from '@/i18n/useI18n'

/** Full-screen menu for small screens (Radix Dialog: focus trap, Esc, scroll lock). */
export function MobileMenu({ className }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={cn('-me-2 flex h-11 items-center gap-3 px-2', className)}
          aria-label={t('nav.openMenu')}
        >
          <span className="label-caps max-[374px]:hidden">{t('nav.menu')}</span>
          <span aria-hidden="true" className="flex w-6 flex-col gap-[5px]">
            <span className="h-px w-full bg-current" />
            <span className="h-px w-2/3 self-end bg-current" />
          </span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-background text-foreground outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <Dialog.Title className="sr-only">{t('nav.menu')}</Dialog.Title>
          <div className="shell flex h-(--nav-height) shrink-0 items-center justify-between">
            <Logo />
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <LanguageSwitcher />
              <Dialog.Close asChild>
                <button type="button" className="-me-2 flex h-11 items-center gap-3 px-2" aria-label={t('nav.closeMenu')}>
                  <span className="label-caps">{t('nav.close')}</span>
                  <X className="size-5" strokeWidth={1.5} />
                </button>
              </Dialog.Close>
            </div>
          </div>

          <nav aria-label={t('nav.main')} className="shell flex flex-1 flex-col justify-center py-12">
            <ul className="space-y-2">
              {NAV_LINKS.map((link, index) => (
                <motion.li
                  key={link.to}
                  initial={{ opacity: 0, y: 32 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.08 + index * 0.07, ease: EASE_OUT_EXPO }}
                >
                  <PrefetchNavLink
                    to={link.to}
                    end={link.end}
                    onClick={close}
                    className="group flex items-baseline gap-5 py-1 aria-[current=page]:italic"
                  >
                    <span className="label-caps w-6 text-muted-foreground tabular-nums">{pad(index + 1)}</span>
                    <span className="font-display text-[clamp(3.25rem,15vw,5.5rem)] leading-[1.02] tracking-[-0.01em] transition-opacity duration-300 group-hover:opacity-60">
                      {t(`nav.${link.key}`)}
                    </span>
                  </PrefetchNavLink>
                </motion.li>
              ))}
            </ul>
          </nav>

          <motion.div
            className="shell flex flex-wrap items-end justify-between gap-6 border-t border-border py-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.35 }}
          >
            <div className="space-y-1">
              <p className="label-caps text-muted-foreground">{t('nav.sayHello')}</p>
              <a href={`mailto:${site.email}`} className="link-underline text-lg">
                {site.email}
              </a>
            </div>
            <SocialLinks />
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
