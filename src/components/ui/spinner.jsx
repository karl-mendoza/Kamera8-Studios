import { cn } from '@/utils/cn'

/** Thin ring spinner. Decorative — pair it with visible or sr-only text. */
export function Spinner({ className }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block size-5 animate-spin rounded-full border border-current border-t-transparent', className)}
    />
  )
}
