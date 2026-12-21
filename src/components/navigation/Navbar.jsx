import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { NAV_LINKS } from '@/data/navigation'
import { site } from '@/data/site'
import { ThemeToggle } from '@/components/theme/ThemeToggle'
import { useNavScroll } from '@/hooks/useNavScroll'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'
import { MobileMenu } from './MobileMenu'
import { PrefetchNavLink } from './PrefetchLink'
import { LanguageSwitcher } from './LanguageSwitcher'
import { useI18n } from '@/i18n/useI18n'

// Half the links sit left of the centred logo, half on the right.
const half = Math.ceil(NAV_LINKS.length / 2)
const leftLinks = NAV_LINKS.slice(0, half)
const rightLinks = NAV_LINKS.slice(half)

function NavLinks({ links, className }) {
  const { t } = useI18n()
  return (
    <ul className={cn('hidden items-center gap-4 min-[940px]:flex lg:gap-10', className)}>
      {links.map((link) => (
        <li key={link.to}>
          <PrefetchNavLink to={link.to} end={link.end} className="label-caps link-underline py-2">
            {t(`nav.${link.key}`)}
          </PrefetchNavLink>
        </li>
      ))}
    </ul>
  )
}

/**
 * Links spread to both edges with the logo centred between them. Transparent with light text over the home hero,
 * clear over the page's own paper at the top of a page (so what flies over the page passes behind the links),
 * solid paper once scrolled; tucks away while scrolling down and returns on scroll up.
 * The theme and language switches end the row. Below 940px, where the longest translations no longer fit in one row,
 * the links move into the menu and the theme switch sits opposite its button.
 */
export function Navbar() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const { pastHero, scrolled, hidden } = useNavScroll()
  const overHero = pathname === '/' && !pastHero

  // Lets sticky elements (e.g. the gallery filters) sit right under the bar.
  useEffect(() => {
    document.documentElement.style.setProperty('--nav-offset', hidden ? '0px' : 'var(--nav-height)')
  }, [hidden])

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-[translate,background-color,color,border-color] duration-500 ease-out-expo',
        hidden && '-translate-y-full',
        overHero
          ? 'on-ink border-b border-transparent bg-transparent text-white'
          : cn('border-b text-foreground', scrolled ? 'border-border/70 bg-background/88 backdrop-blur-md' : 'border-transparent bg-transparent'),
      )}
    >
      {overHero ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-32 bg-linear-to-b from-black/35 to-transparent"
        />
      ) : null}
      <nav aria-label={t('nav.main')} className="shell grid h-(--nav-height) grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
        <div className="flex justify-start">
          <NavLinks links={leftLinks} />
          <ThemeToggle className="-ml-3 min-[940px]:hidden" />
        </div>

        <Link to="/" aria-label={`${site.name} — ${t('nav.home').toLocaleLowerCase()}`} className="col-start-2 -my-2 py-2">
          <Logo />
        </Link>

        <div className="col-start-3 flex items-center justify-end gap-2 lg:gap-6">
          <NavLinks links={rightLinks} />
          <ThemeToggle className="hidden min-[940px]:flex lg:-mr-3" />
          <LanguageSwitcher />
          <MobileMenu className="min-[940px]:hidden" />
        </div>
      </nav>
    </header>
  )
}
