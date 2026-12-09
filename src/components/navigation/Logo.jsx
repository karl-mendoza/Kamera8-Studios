import { site } from '@/data/site'
import { cn } from '@/utils/cn'

/** Typographic wordmark: serif name + spaced caps. */
export function Logo({ className }) {
  return (
    <span className={cn('inline-flex items-baseline gap-2 leading-none whitespace-nowrap', className)}>
      <span className="font-display text-[1.7rem] tracking-[-0.01em]">{site.logo.primary}</span>
      <span className="label-caps text-[0.6rem] opacity-75">{site.logo.secondary}</span>
    </span>
  )
}
