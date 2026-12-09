import logoUrl from '@/assets/logo.png'
import { site } from '@/data/site'
import { cn } from '@/utils/cn'

/**
 * Image logo. The artwork is white on transparent, so it's used as a mask and
 * painted with currentColor — it stays visible on both the dark hero and the light page.
 */
export function Logo({ className }) {
  return (
    <span
      role="img"
      aria-label={site.name}
      className={cn('block aspect-[851/364] h-12 bg-current', className)}
      style={{
        maskImage: `url(${logoUrl})`,
        WebkitMaskImage: `url(${logoUrl})`,
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'left center',
        WebkitMaskPosition: 'left center',
      }}
    />
  )
}
