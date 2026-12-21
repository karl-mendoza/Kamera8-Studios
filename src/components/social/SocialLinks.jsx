import { ArrowUpRight } from 'lucide-react'
import { site } from '@/data/site'
import { cn } from '@/utils/cn'
import { FacebookIcon, InstagramIcon } from './BrandIcons'
import { useI18n } from '@/i18n/useI18n'

const SOCIAL_NETWORKS = [
  { id: 'instagram', label: 'Instagram', href: site.social.instagram, Icon: InstagramIcon },
  { id: 'facebook', label: 'Facebook', href: site.social.facebook, Icon: FacebookIcon },
]

const external = { target: '_blank', rel: 'noopener noreferrer' }

/**
 * Social profile links.
 * - variant "icons": round icon buttons (footer, menus)
 * - variant "list": icon + name + arrow rows (contact page, social section)
 */
export function SocialLinks({ variant = 'icons', profiles = {}, className, tone = 'dark' }) {
  const { t } = useI18n()
  if (variant === 'list') {
    return (
      <ul className={cn('divide-y divide-border border-y border-border', className)}>
        {SOCIAL_NETWORKS.map(({ id, label, href, Icon }) => {
          const profile = profiles[id]
          return (
            <li key={id}>
              <a
                href={profile?.url ?? href}
                {...external}
                className="group flex items-center gap-4 py-4 transition-colors hover:text-foreground"
              >
                <Icon className="size-5" />
                <span className="flex-1">
                  <span className="block text-sm">{label}</span>
                  {profile?.username || profile?.name ? (
                    <span className="block text-xs text-muted-foreground">
                      {profile.username ? `@${profile.username}` : profile.name}
                    </span>
                  ) : null}
                </span>
                <ArrowUpRight className="size-4 transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                <span className="sr-only">{t('social.openNewTab')}</span>
              </a>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <ul className={cn('flex items-center gap-2', className)}>
      {SOCIAL_NETWORKS.map(({ id, label, href, Icon }) => (
        <li key={id}>
          <a
            href={profiles[id]?.url ?? href}
            {...external}
            aria-label={`${label} ${t('social.openNewTab')}`}
            className={cn(
              'flex size-10 items-center justify-center rounded-full border transition-colors duration-300',
              tone === 'light'
                ? 'border-white/40 text-white hover:border-white hover:bg-white hover:text-ink'
                : 'border-input hover:border-foreground hover:bg-foreground hover:text-background',
            )}
          >
            <Icon className="size-[1.05rem]" />
          </a>
        </li>
      ))}
    </ul>
  )
}
