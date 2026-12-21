import { Play } from 'lucide-react'
import { formatDuration } from '@/utils/format'
import { cn } from '@/utils/cn'

const SIZES = { sm: 'size-10', md: 'size-14', lg: 'size-20' }

/** Frosted play badge over video thumbnails (+ running time when known). Decorative. */
export function PlayIndicator({ size = 'md', duration, className }) {
  return (
    <span aria-hidden="true" className={cn('pointer-events-none absolute inset-0', className)}>
      <span className="absolute inset-0 flex items-center justify-center">
        <span
          className={cn(
            'flex items-center justify-center rounded-full border border-white/55 bg-black/15 text-white backdrop-blur-md transition-[scale,background-color,opacity] duration-700 ease-out-expo group-hover:scale-110 group-hover:bg-black/30 group-data-[previewing=true]/frame:opacity-0',
            SIZES[size],
          )}
        >
          <Play className="ml-[6%] size-[34%] fill-current" strokeWidth={0} />
        </span>
      </span>
      {duration ? (
        <span className="label-caps absolute start-3 bottom-3 rounded-full bg-black/45 px-2.5 py-1 text-[0.6rem] text-white tabular-nums backdrop-blur-sm">
          {formatDuration(duration)}
        </span>
      ) : null}
    </span>
  )
}
