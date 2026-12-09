import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { NAV_LINKS } from '@/data/navigation'
import { site } from '@/data/site'
import { useNavScroll } from '@/hooks/useNavScroll'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'
import { MobileMenu } from './MobileMenu'
import { PrefetchNavLink } from './PrefetchLink'

// Half the links sit left of the centred logo, half on the right.
const half = Math.ceil(NAV_LINKS.length / 2)
const leftLinks = NAV_LINKS.slice(0, half)
const rightLinks = NAV_LINKS.slice(half)

function NavLinks({ links, className }) {
  return (
    <ul className={cn('hidden items-center gap-10 md:flex', className)}>
      {links.map((link) => (
        <li key={link.to}>
          <PrefetchNavLink to={link.to} end={link.end} className="label-caps link-underline py-2">
            {link.label}
          </PrefetchNavLink>
        </li>
      ))}
    </ul>
  )
}

/**
 * Links spread to both edges with the logo centred between them. Transparent with light text over the home hero,
 * solid paper once scrolled; tucks away while scrolling down and returns on scroll up.
 */
export function Navbar() {
  const { pathname } = useLocation()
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
          ? 'border-b border-transparent bg-transparent text-white'
          : cn('border-b text-foreground', scrolled ? 'border-border/70 bg-background/88 backdrop-blur-md' : 'border-transparent bg-background'),
      )}
    >
      {overHero ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-32 bg-linear-to-b from-black/35 to-transparent"
        />
      ) : null}
      <nav aria-label="Main" className="shell grid h-(--nav-height) grid-cols-[1fr_auto_1fr] items-center gap-6">
        <NavLinks links={leftLinks} className="justify-self-start" />

        <Link to="/" aria-label={`${site.name} — home`} className="col-start-2 -my-2 py-2">
          <Logo />
        </Link>

        <div className="col-start-3 flex justify-end">
          <NavLinks links={rightLinks} />
          <MobileMenu className="md:hidden" />
        </div>
      </nav>
    </header>
  )
}
