import { useReducedMotion } from 'motion/react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { formatTimecode } from '@/utils/format'
import { cn } from '@/utils/cn'

/** Clip lengths on the track (relative) — hairline segments, purely decorative. */
const CLIPS = [3, 1.4, 2.2, 1, 2.6, 1.6, 2]

/** Fine ruler: a faint tick every 12px, a slightly taller one every 120px. */
const RULER = {
  backgroundImage: [
    'linear-gradient(to right, rgba(255,255,255,0.32) 1px, transparent 1px)',
    'linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px)',
  ].join(','),
  backgroundSize: '120px 6px, 12px 3px',
  backgroundRepeat: 'repeat-x',
  backgroundPosition: '0 100%, 0 100%',
}

function Segments({ className }) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex h-px gap-[3px]">
      {CLIPS.map((grow, index) => (
        <span key={index} style={{ flexGrow: grow }} className={cn('basis-0', className)} />
      ))}
    </div>
  )
}

/**
 * A quiet, film-editor style timeline for the hero film: timecode, a hairline
 * ruler and clip track, and a playhead that follows the real playback position.
 * Decorative — hidden from assistive technology.
 */
export function HeroTimeline({ clock }) {
  const reduceMotion = useReducedMotion()
  const sample = useSyncExternalStore(clock.subscribe, clock.get)
  const [now, setNow] = useState(0) // frame clock, only advanced while the film is playing

  // Between the player's reports, glide forward at real time (skipped with reduced motion).
  useEffect(() => {
    if (!sample.playing || reduceMotion) return undefined
    let frame = requestAnimationFrame(function loop(timestamp) {
      setNow(timestamp)
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [sample.playing, reduceMotion])

  const elapsed = sample.playing && !reduceMotion ? Math.max(0, now - sample.at) / 1000 : 0
  const time = sample.duration ? Math.min(sample.duration, sample.time + elapsed) : sample.time
  const progress = sample.duration ? Math.min(100, (time / sample.duration) * 100) : 0
  const played = { clipPath: `inset(0 ${100 - progress}% 0 0)` }

  return (
    <div
      aria-hidden="true"
      dir="ltr"
      data-timeline=""
      data-playing={sample.playing ? 'true' : 'false'}
      className="flex min-w-0 flex-1 items-center gap-4 font-mono text-[0.66rem] leading-none tracking-[0.12em] tabular-nums md:gap-5"
    >
      <span className="flex shrink-0 items-center gap-2 text-white/70">
        <span
          className={cn(
            'size-[5px] rounded-full transition-colors duration-700',
            sample.playing ? 'bg-red-500/90' : 'bg-white/30',
          )}
        />
        {formatTimecode(time)}
      </span>

      <div className="relative h-3 min-w-0 flex-1">
        <div className="absolute inset-x-0 bottom-1 h-1.5 opacity-80" style={RULER} />
        <Segments className="bg-white/20" />
        <div className="absolute inset-0" style={played}>
          <Segments className="bg-white/75" />
        </div>
        {/* Playhead */}
        <div
          className={cn('absolute -top-0.5 bottom-0 w-px bg-white/85', !reduceMotion && 'transition-[left] duration-200 ease-linear')}
          style={{ left: `${progress}%` }}
        >
          <span className="absolute -top-0.5 left-1/2 size-[5px] -translate-x-1/2 rounded-full bg-white" />
        </div>
      </div>

      <span className="hidden shrink-0 text-white/60 md:block">{formatTimecode(sample.duration)}</span>
    </div>
  )
}
