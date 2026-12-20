import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/utils/cn'
import { PANEL } from './MapControls'
import { MAPILLARY_HOME, MAPILLARY_TOKEN, PHOTO_LICENCE, nearestImage, photoCredit } from './streetView'

const MONTH = new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric' })

const MESSAGES = {
  searching: 'Looking for street photos…',
  loading: 'Opening Street View…',
  error: 'Street View could not load just now. Please try again in a moment.',
}

/**
 * Street View over the map: Mapillary's photos of the street nearest `spot` (`{ lat, lon, name }`), which the
 * visitor can walk along and look round in. The viewer (mapillary-js) loads only when Street View is first
 * opened. Escape, or "Back to map", closes it and gives focus back to whatever opened it. Each photo is credited
 * as CC BY-SA 4.0 asks: its photographer, a link to the photo on Mapillary, and the licence. The photos are
 * shown as they were published, unchanged.
 */
export function StreetView({ spot, reduceMotion, onClose }) {
  const holderRef = useRef(null)
  const closeRef = useRef(null)
  const closeWith = useRef(onClose)
  const motion = useRef(reduceMotion)
  const [status, setStatus] = useState('searching')
  // The credit for the photo on screen; it changes as the visitor walks.
  const [credit, setCredit] = useState(null)

  useEffect(() => {
    closeWith.current = onClose
  }, [onClose])

  // Focus moves in, and Escape closes Street View only (not full screen, nor the map's exploring).
  useEffect(() => {
    const opener = document.activeElement
    closeRef.current?.focus()
    const escape = (event) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      closeWith.current()
    }
    window.addEventListener('keydown', escape, true)
    return () => {
      window.removeEventListener('keydown', escape, true)
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  useEffect(() => {
    const holder = holderRef.current
    const abort = new AbortController()
    let viewer = null
    let sizes = null
    let gone = false
    const open = async () => {
      try {
        const [imageId, { Viewer, TransitionMode }] = await Promise.all([
          nearestImage(spot, { signal: abort.signal }),
          import('mapillary-js'),
          import('mapillary-js/dist/mapillary.css'),
        ])
        if (gone) return
        if (!imageId) return setStatus('none')
        setStatus('loading')
        viewer = new Viewer({
          accessToken: MAPILLARY_TOKEN,
          container: holder,
          // Straight into the photos: no cover to press first. No play strip either: the arrows walk the street,
          // and the strip would crowd the header on a phone.
          component: { cover: false, sequence: false },
          transitionMode: motion.current ? TransitionMode.Instantaneous : TransitionMode.Default,
        })
        viewer.on('image', ({ image }) => setCredit(photoCredit(image)))
        // The map's frame changes size with full screen; the viewer follows.
        sizes = new ResizeObserver(() => viewer?.resize())
        sizes.observe(holder)
        await viewer.moveTo(imageId)
        if (!gone) setStatus('ready')
      } catch (error) {
        if (gone || error?.name === 'AbortError') return
        console.error('Street View could not open.', error)
        setStatus('error')
      }
    }
    open()
    return () => {
      gone = true
      abort.abort()
      sizes?.disconnect()
      viewer?.remove()
    }
  }, [spot])

  const title = spot.name ? `Street View near ${spot.name}` : 'Street View'
  const message =
    status === 'none'
      ? `No one has shared street photos ${spot.name ? `near ${spot.name}` : 'here'} yet. Zoom the map in on a road and try again.`
      : MESSAGES[status]

  return (
    <div role="dialog" aria-label={title} className="absolute inset-0 z-20 bg-[#0f1115]">
      {/* The viewer makes its box position: relative, so it fills one that is itself filled. */}
      <div className="absolute inset-0">
        <div ref={holderRef} className="size-full" />
      </div>
      {status !== 'ready' && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/70" aria-live="polite">
          <p className="max-w-[26rem]">{message}</p>
        </div>
      )}
      <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100%-4.5rem)] flex-wrap items-center gap-2">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className={cn(
            PANEL,
            'flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[0.68rem] font-semibold tracking-[0.18em] text-foreground uppercase transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground',
          )}
        >
          <ArrowLeft aria-hidden className="size-4" strokeWidth={1.6} />
          Back to map
        </button>
        <div className={cn(PANEL, 'rounded-2xl px-4 py-2 text-xs leading-relaxed')}>
          <p className="font-medium text-foreground">
            {title}
            {status === 'ready' && credit?.takenAt ? <span className="font-normal text-muted-foreground"> · {MONTH.format(credit.takenAt)}</span> : null}
          </p>
          <p className="text-muted-foreground">
            {status === 'ready' && credit ? (
              <>
                {'Photo by '}
                <a href={credit.page} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
                  {credit.by}
                </a>
                {' on '}
              </>
            ) : (
              'Photos by contributors to '
            )}
            <a href={MAPILLARY_HOME} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
              Mapillary
            </a>
            {', licensed under '}
            <a href={PHOTO_LICENCE.url} target="_blank" rel="noreferrer license" className="underline underline-offset-2 hover:text-foreground">
              {PHOTO_LICENCE.name}
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
