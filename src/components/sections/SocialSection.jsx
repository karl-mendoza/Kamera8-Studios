import { ArrowUpRight } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { MediaFrame } from '@/components/media/MediaFrame'
import { PlayIndicator } from '@/components/media/PlayIndicator'
import { FacebookIcon, InstagramIcon } from '@/components/social/BrandIcons'
import { SocialLinks } from '@/components/social/SocialLinks'
import { Reveal } from '@/components/ui/reveal'
import { Skeleton } from '@/components/ui/skeleton'
import { useMediaLibrary } from '@/hooks/useMediaLibrary'
import { useI18n } from '@/i18n/useI18n'

const TILE_COUNT = 6
const SOURCE_ICONS = { instagram: InstagramIcon, facebook: FacebookIcon }

function SocialTile({ item }) {
  const external = Boolean(item.permalink)
  const Icon = SOURCE_ICONS[item.source]
  const content = (
    <MediaFrame item={item} aspectRatio={1} sizes="(min-width: 1024px) 20vw, (min-width: 640px) 31vw, 48vw" preview={false}>
      <span className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-black/60 via-black/0 to-black/0 p-3 text-white opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
        <span className="line-clamp-2 text-xs leading-snug">{item.caption || item.title}</span>
      </span>
      {item.type === 'video' ? <PlayIndicator size="sm" /> : null}
      {Icon ? <Icon className="absolute top-3 right-3 size-4 text-white drop-shadow" /> : null}
    </MediaFrame>
  )
  const className = 'group block outline-offset-4'
  return external ? (
    <a href={item.permalink} target="_blank" rel="noopener noreferrer" className={className} aria-label={`${item.title} ${t('social.openNewTab')}`}>
      {content}
    </a>
  ) : (
    <Link to={`/work?view=${encodeURIComponent(item.id)}`} className={className} aria-label={item.title}>
      {content}
    </Link>
  )
}

/** Home: links to the studio's profiles plus the latest posts (from Instagram first when connected). */
export function SocialSection() {
  const { t } = useI18n()
  const { status, items, mode, profiles } = useMediaLibrary()
  const latest = useMemo(() => {
    const fromInstagram = items.filter((item) => item.source === 'instagram')
    return (mode === 'live' && fromInstagram.length >= TILE_COUNT ? fromInstagram : items).slice(0, TILE_COUNT)
  }, [items, mode])
  const handle = profiles.instagram?.username

  return (
    <section aria-labelledby="social-title" className="shell border-t border-border py-24 md:py-36">
      <div className="grid gap-14 lg:grid-cols-12 lg:gap-6">
        <Reveal className="lg:col-span-4">
          <p className="label-caps mb-6 text-muted-foreground">{handle ? `@${handle}` : t('home.social')}</p>
          <h2 id="social-title" className="font-display text-[clamp(2.4rem,4.4vw,4rem)] leading-[1.02] tracking-[-0.015em]">
            {t('home.followWork')}
          </h2>
          <p className="reading-copy mt-6 text-muted-foreground">
            {t('home.socialDescription')}
          </p>
          <SocialLinks variant="list" profiles={profiles} className="mt-10 max-w-sm" />
        </Reveal>

        <div className="lg:col-span-7 lg:col-start-6">
          {status === 'ready' && latest.length > 0 ? (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3" aria-label={t('home.latestPosts')}>
              {latest.map((item) => (
                <li key={item.id}>
                  <SocialTile item={item} />
                </li>
              ))}
            </ul>
          ) : status === 'error' || status === 'ready' ? null : (
            <div aria-hidden="true" className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3">
              {Array.from({ length: TILE_COUNT }, (_, index) => (
                <Skeleton key={index} className="aspect-square" />
              ))}
            </div>
          )}
          {mode === 'live' && profiles.instagram?.url ? (
            <a
              href={profiles.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="label-caps link-underline mt-6 inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
            >
              {t('home.seeMoreInstagram')} <ArrowUpRight className="size-3.5" />
            </a>
          ) : null}
        </div>
      </div>
    </section>
  )
}
