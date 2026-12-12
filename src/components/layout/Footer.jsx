import { ArrowUp, ArrowUpRight } from 'lucide-react'
import { NAV_LINKS } from '@/data/navigation'
import { site } from '@/data/site'
import { useMediaLibrary } from '@/hooks/useMediaLibrary'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { SocialLinks } from '@/components/social/SocialLinks'
import { Reveal } from '@/components/ui/reveal'

const YEAR = new Date().getFullYear()

function ColumnTitle({ children }) {
  return <h2 className="label-caps mb-5 text-white/55">{children}</h2>
}

/** Closing call to action + contact details, links and copyright. */
export function Footer() {
  const { mode, profiles } = useMediaLibrary({ load: false })
  const showCredits = mode === 'sample' || site.usesSampleImagery

  return (
    <footer className="on-ink bg-ink text-white dark:border-t dark:border-border">
      <div className="shell pt-24 pb-10 md:pt-32">
        <Reveal className="border-b border-white/15 pb-16 md:pb-24">
          <p className="label-caps mb-6 text-white/55">Available for commissions</p>
          <PrefetchLink to="/contact" className="group inline-flex items-end gap-4 md:gap-6">
            <span className="font-display text-[clamp(2.75rem,8vw,7.5rem)] leading-[0.95] tracking-[-0.02em]">
              Let’s make something <em className="italic">lasting</em>
            </span>
            <ArrowUpRight
              className="mb-2 size-9 shrink-0 transition-transform duration-700 ease-out-expo group-hover:translate-x-1 group-hover:-translate-y-1 md:size-14"
              strokeWidth={1}
            />
          </PrefetchLink>
        </Reveal>

        <div className="grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <ColumnTitle>Contact</ColumnTitle>
            <a href={`mailto:${site.email}`} className="link-underline text-lg">
              {site.email}
            </a>
            <p className="mt-3 text-sm text-white/55">{site.location}</p>
          </div>
          <nav aria-label="Footer">
            <ColumnTitle>Navigate</ColumnTitle>
            <ul className="space-y-2.5">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <PrefetchLink to={link.to} className="link-underline text-sm text-white/80 hover:text-white">
                    {link.label}
                  </PrefetchLink>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <ColumnTitle>Follow</ColumnTitle>
            <SocialLinks tone="light" profiles={profiles} />
          </div>
          <div className="lg:text-right">
            <ColumnTitle>Studio</ColumnTitle>
            <p className="text-sm leading-relaxed text-white/55">{site.description}</p>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/15 pt-8 text-xs text-white/55 md:flex-row md:items-center md:justify-between">
          <p>
            © {YEAR} {site.name}. All rights reserved.
            <PrefetchLink to="/disclaimer" className="link-underline block text-white/70 hover:text-white md:ml-3 md:inline">
              Disclaimer
            </PrefetchLink>
            {showCredits ? <span className="block md:ml-3 md:inline">Sample imagery from Unsplash & Mixkit.</span> : null}
          </p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="label-caps inline-flex items-center gap-2 self-start text-white/60 transition-colors hover:text-white md:self-auto"
          >
            Back to top <ArrowUp className="size-3.5" />
          </button>
        </div>
      </div>
    </footer>
  )
}
