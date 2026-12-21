import { ChevronDown, ListFilter, LocateFixed, Maximize2, Minimize2, Minus, PersonStanding, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'

// The same panels and buttons as the 3D scenes' view controls (SceneViewControls), over the map.
export const PANEL = 'rounded-2xl border border-border/80 bg-background/85 shadow-[0_6px_24px_-12px_--alpha(var(--foreground)/35%)] backdrop-blur-md'
const ICON_BUTTON =
  'flex size-9 cursor-pointer items-center justify-center text-foreground/80 transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground'
const PILL =
  'flex h-8 min-w-11 cursor-pointer items-center justify-center rounded-full px-3 text-[0.68rem] font-semibold tracking-[0.18em] uppercase transition-[background-color,color] duration-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground'
const ICON = { 'aria-hidden': true, className: 'size-4', strokeWidth: 1.6 }

/** A compass needle, its red end to the north. */
function Needle({ needleRef }) {
  return (
    <svg ref={needleRef} viewBox="0 0 24 24" className="size-5" aria-hidden="true" focusable="false">
      <path d="M12 2.5 15.2 12H8.8Z" className="fill-destructive" />
      <path d="M12 21.5 8.8 12h6.4Z" fill="currentColor" opacity="0.45" />
    </svg>
  )
}

/**
 * The map's own controls, as on Google Maps, for its lower right corner: a compass that turns with the view
 * (press it to face north), a button back to the chosen place (or the whole region), zoom, and 2D / 3D
 * (straight down or tilted), and Street View when `onStreetView` is given. They work without exploring the map
 * first. `map` is the map from cesiumMap.js; `place` the chosen place, if any.
 */
export function MapControls({ map, place, onStreetView, className }) {
  const { t } = useI18n()
  const needleRef = useRef(null)
  const [tilted, setTilted] = useState(true)

  // The needle turns every frame the view does, so it is moved directly rather than through React.
  useEffect(
    () =>
      map?.watchView(({ heading, tilted: now }) => {
        if (needleRef.current) needleRef.current.style.transform = `rotate(${-heading}deg)`
        setTilted(now)
      }),
    [map],
  )

  return (
    <div className={cn('flex flex-col items-end gap-2', className)}>
      {onStreetView ? (
        <div className={cn(PANEL, 'overflow-hidden')}>
          <button type="button" className={ICON_BUTTON} onClick={onStreetView} aria-label={t('map.streetView')} title={t('map.streetViewTitle')}>
            <PersonStanding {...ICON} />
          </button>
        </div>
      ) : null}
      <div className={cn(PANEL, 'overflow-hidden rounded-full')}>
        <button type="button" className={cn(ICON_BUTTON, 'rounded-full')} onClick={() => map?.faceNorth()} aria-label={t('map.faceNorth')} title={t('map.faceNorth')}>
          <Needle needleRef={needleRef} />
        </button>
      </div>
      <div className={cn(PANEL, 'overflow-hidden')}>
        <button
          type="button"
          className={ICON_BUTTON}
          onClick={() => map?.recenter()}
          aria-label={place ? t('map.backTo', { place: place.name }) : t('map.allPlaces')}
          title={place ? t('map.backTo', { place: place.name }) : t('map.allPlaces')}
        >
          <LocateFixed {...ICON} />
        </button>
      </div>
      <div role="group" aria-label={t('map.zoom')} className={cn(PANEL, 'flex flex-col overflow-hidden')}>
        <button type="button" className={ICON_BUTTON} onClick={() => map?.zoom(1)} aria-label={t('map.zoomIn')} title={t('map.zoomIn')}>
          <Plus {...ICON} />
        </button>
        <span aria-hidden="true" className="mx-2 h-px bg-border" />
        <button type="button" className={ICON_BUTTON} onClick={() => map?.zoom(-1)} aria-label={t('map.zoomOut')} title={t('map.zoomOut')}>
          <Minus {...ICON} />
        </button>
      </div>
      <div role="group" aria-label={t('map.view')} className={cn(PANEL, 'flex rounded-full p-1')}>
        {[false, true].map((tilt) => {
          const active = tilted === tilt
          return (
            <button
              key={String(tilt)}
              type="button"
              aria-pressed={active}
              onClick={() => map?.setTilted(tilt)}
              title={t(tilt ? 'map.tilt3d' : 'map.overhead')}
              className={cn(PILL, active ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}
            >
              {tilt ? '3D' : '2D'}
              <span className="sr-only"> {t(tilt ? 'map.tiltedView' : 'map.viewFromAbove')}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function PlacePicker({ places, value, onChange }) {
  const { t } = useI18n()
  return (
    <label className={cn(PANEL, 'absolute top-3 left-3 z-10 flex h-10 items-center gap-2 px-3 text-sm font-medium focus-within:outline-2 focus-within:outline-foreground')}>
      <ListFilter {...ICON} />
      {t('map.places')}
      <ChevronDown {...ICON} />
      <select
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">{t('map.allPlacesOption')}</option>
        {places.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  )
}

/** Full screen, or back: for the map's upper right corner. */
export function FullscreenButton({ fullscreen, onClick, className }) {
  const { t } = useI18n()
  const label = t(fullscreen ? 'map.exitFullscreen' : 'map.fullscreen')
  return (
    <div className={cn(PANEL, 'overflow-hidden', className)}>
      <button type="button" className={ICON_BUTTON} onClick={onClick} aria-label={label} title={label}>
        {fullscreen ? <Minimize2 {...ICON} /> : <Maximize2 {...ICON} />}
      </button>
    </div>
  )
}
