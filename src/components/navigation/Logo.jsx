import logoUrl from '@/assets/logo.png'
import { site } from '@/data/site'
import { cn } from '@/utils/cn'

// logo.png is 851×364 with transparent margins; the artwork itself sits at x 45–744, y 50–259.
const IMG = { w: 851, h: 364 }
const ART = { x: 45, y: 50, w: 700, h: 210 }

const pct = (n) => `${n * 100}%`
// Scale the image so the artwork fills the box, then shift it so the margins fall outside.
const maskSize = `${pct(IMG.w / ART.w)} ${pct(IMG.h / ART.h)}`
const maskPosition = `${pct(ART.x / (IMG.w - ART.w))} ${pct(ART.y / (IMG.h - ART.h))}`

/**
 * Image logo, sized to the artwork (no transparent padding). The artwork is white on
 * transparent, so it's used as a mask and painted with currentColor: it stays visible
 * on both the dark hero and the light page.
 */
export function Logo({ className }) {
  return (
    <span
      role="img"
      aria-label={site.name}
      className={cn('block aspect-[700/210] h-9.5 bg-current', className)}
      style={{
        maskImage: `url(${logoUrl})`,
        WebkitMaskImage: `url(${logoUrl})`,
        maskSize,
        WebkitMaskSize: maskSize,
        maskPosition,
        WebkitMaskPosition: maskPosition,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
      }}
    />
  )
}
