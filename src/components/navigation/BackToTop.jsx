import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useConsent } from '@/consent/useConsent'
import { useI18n } from '@/i18n/useI18n'
import { cn } from '@/utils/cn'

/** The six blades of a lens's iris: each runs from the rim to the next blade, leaving a hexagon open in the middle. */
const BLADES = [0, 60, 120, 180, 240, 300]
const RIM = 25

/**
 * A lens in the corner of long pages: the ring round it fills as the page is read, its iris turns with the
 * scrolling, and pressing it goes back to the top. Scrolling writes one CSS variable, so React renders only when the
 * button appears or goes. It stays away from the top of the page, and from anything marked `data-keep-corner` (the
 * map, whose own controls are in that corner).
 */
export function BackToTop() {
  const { t } = useI18n()
  const reduceMotion = useReducedMotion()
  const asking = !useConsent()
  const ref = useRef(null)
  const [scrolled, setScrolled] = useState(false)
  const shown = scrolled && !asking

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const button = ref.current
      if (!button) return
      const y = window.scrollY
      const height = window.innerHeight
      const length = document.documentElement.scrollHeight - height
      button.style.setProperty('--read', String(length > 0 ? Math.min(1, Math.max(0, y / length)) : 0))
      // The corner the button takes, with its margins.
      const covered = [...document.querySelectorAll('[data-keep-corner]')].some((element) => {
        const box = element.getBoundingClientRect()
        return box.top < height - 16 && box.bottom > height - 88 && box.right > window.innerWidth - 88
      })
      setScrolled(y > Math.min(600, height * 0.75) && !covered)
    }
    const request = () => {
      frame ||= requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', request, { passive: true })
    window.addEventListener('resize', request)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', request)
      window.removeEventListener('resize', request)
    }
  }, [])

  return (
    <button
      ref={ref}
      type="button"
      aria-label={t('footer.top')}
      title={t('footer.top')}
      inert={!shown}
      data-shown={shown}
      onClick={() => {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
        // The button goes away at the top: the keyboard carries on from the page's start.
        document.getElementById('main')?.focus({ preventScroll: true })
      }}
      className={cn(
        'group on-ink fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 size-14 cursor-pointer rounded-full bg-[#1a1918]/90 text-white shadow-lg shadow-black/25 ring-1 ring-white/12 backdrop-blur-md md:right-6 md:bottom-6',
        'transition-[opacity,translate,scale,box-shadow] duration-500 ease-out-expo hover:scale-105 hover:shadow-[0_0_26px_rgb(246_245_241/0.28)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground motion-reduce:transition-none',
        shown ? 'opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
      )}
    >
      <svg viewBox="0 0 56 56" fill="none" stroke="currentColor" aria-hidden="true" focusable="false" className="size-full">
        <circle cx="28" cy="28" r={RIM} strokeWidth="1.5" className="opacity-20" />
        <circle
          cx="28"
          cy="28"
          r={RIM}
          pathLength="1"
          strokeWidth="1.75"
          strokeDasharray="1"
          transform="rotate(-90 28 28)"
          style={{ strokeDashoffset: 'calc(1 - var(--read, 0))' }}
        />
        <g
          strokeWidth="1"
          className="opacity-40 transition-opacity duration-500 group-hover:opacity-75"
          style={{ rotate: 'calc(var(--read, 0) * 120deg)', transformOrigin: '28px 28px' }}
        >
          {BLADES.map((turn) => (
            <path key={turn} d="M17.61 22 42.5 7.63" transform={`rotate(${turn} 28 28)`} />
          ))}
        </g>
        <g
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-transform duration-500 ease-out-expo group-hover:-translate-y-[3px] motion-reduce:transition-none"
        >
          <path d="M28 34V22.5" />
          <path d="m23.5 27 4.5-4.5 4.5 4.5" />
        </g>
      </svg>
    </button>
  )
}
