import { cn } from '@/utils/cn'

/** Shimmering placeholder used for loading states. */
export function Skeleton({ className, ...props }) {
  return (
    <div data-slot="skeleton" aria-hidden="true" className={cn('relative overflow-hidden bg-muted', className)} {...props}>
      <div className="absolute inset-0 animate-shimmer bg-linear-to-r from-transparent via-white/45 to-transparent" />
    </div>
  )
}
