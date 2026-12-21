import { Hand, LocateFixed, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { preferenceStorage } from '@/consent/consent'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/ui/reveal'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useSceneFullscreen } from '@/hooks/useSceneFullscreen'
import { cn } from '@/utils/cn'
import { FullscreenButton, MapControls, PlacePicker } from './MapControls'
import { DriveDashboard } from './DriveDashboard'
import { RenderingSettings } from './MapRenderingSettings'
import { VehicleTooltip } from './VehicleTooltip'
import { MapLayers } from './MapLayers'
import { PLACES } from './places'
import { loadRenderingSettings, saveRenderingSettings } from './renderingSettings'
import { loadSeason, saveSeason } from './seasonalRendering'
import { StreetView } from './StreetView.jsx'
import { STREET_VIEW, streetSpot } from './streetView'
import { MAP_STYLES, styleOrDefault } from './styles'
import { useI18n } from '@/i18n/useI18n'

// The buttons list places A to Z.
const BY_NAME = [...PLACES].sort((a, b) => a.name.localeCompare(b.name, 'en'))
const STYLE_KEY = 'kamera8-contact-map-style'

function savedStyle() {
  try {
    return styleOrDefault(preferenceStorage.getItem(STYLE_KEY))
  } catch {
    return styleOrDefault(null)
  }
}

function webglWorks() {
  if (!('WebGLRenderingContext' in window)) return false
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    return typeof gl?.getParameter === 'function'
  } catch {
    return false
  }
}

/**
 * A 3D map of where the studio works, below the Contact form. CesiumJS is large, so it loads only when the
 * map nears the screen. The map ignores the wheel and touch until the visitor chooses to explore it, so
 * scrolling the page never gets caught in it.
 */
export function RockiesMap() {
  const { t } = useI18n()
  const sectionRef = useRef(null)
  const frameRef = useRef(null)
  const holderRef = useRef(null)
  const mapRef = useRef(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const motionRef = useRef(reduceMotion)
  const [state, setState] = useState('waiting')
  // The same map as mapRef, for the controls drawn over it.
  const [map, setMap] = useState(null)
  const [place, setPlace] = useState(null)
  const [steering, setSteering] = useState(false)
  const [mapStyle, setMapStyle] = useState(savedStyle)
  const [renderingSettings, setRenderingSettings] = useState(loadRenderingSettings)
  const [season, setSeason] = useState(loadSeason)
  const [renderingOpen, setRenderingOpen] = useState(false)
  // Where Street View is open (`{ lat, lon, name }`), or null while the map shows.
  const [street, setStreet] = useState(null)
  const streetOpen = street !== null
  const styleRef = useRef(mapStyle)
  const renderingSettingsRef = useRef(renderingSettings)
  const seasonRef = useRef(season)
  const { fullscreen, toggleFullscreen, exitFullscreen } = useSceneFullscreen(frameRef, state === 'ready')
  // Full screen is for exploring: the map takes the wheel and touch until it ends.
  const exploring = steering || fullscreen !== null

  useEffect(() => {
    motionRef.current = reduceMotion
  }, [reduceMotion])

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return undefined
    let cancelled = false
    const start = async () => {
      if (!webglWorks()) return setState('unavailable')
      setState('loading')
      try {
        globalThis.CESIUM_BASE_URL = `${import.meta.env.BASE_URL}cesium/`
        const { createRockiesMap } = await import('./cesiumMap')
        if (cancelled || !holderRef.current) return
        mapRef.current = createRockiesMap(holderRef.current, {
          style: styleRef.current,
          renderingSettings: renderingSettingsRef.current,
          season: seasonRef.current,
          reduceMotion: motionRef.current,
          font: getComputedStyle(document.body).fontFamily,
          onPick: (id) => {
            setPlace(id)
            mapRef.current?.show(id)
          },
        })
        setMap(mapRef.current)
        setState('ready')
      } catch (error) {
        console.error('The map could not start.', error)
        if (!cancelled) setState('unavailable')
      }
    }
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        watch.disconnect()
        start()
      },
      { rootMargin: '600px 0px' },
    )
    watch.observe(section)
    return () => {
      cancelled = true
      watch.disconnect()
      mapRef.current?.destroy()
      mapRef.current = null
      setMap(null)
    }
  }, [])

  // The map animates only while a good part of it is on screen, the tab is in front and Street View is shut;
  // its opening plays the first time that happens.
  useEffect(() => {
    const holder = holderRef.current
    if (state !== 'ready' || !holder) return undefined
    let onScreen = false
    const update = () => mapRef.current?.setVisible(onScreen && document.visibilityState === 'visible' && !streetOpen)
    const watch = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting
        update()
      },
      { threshold: 0.35 },
    )
    watch.observe(holder)
    document.addEventListener('visibilitychange', update)
    return () => {
      watch.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [state, streetOpen])

  // Hand the wheel and touch back to the page once the map leaves the screen or the visitor presses Escape
  // (in full screen, once it ends).
  useEffect(() => {
    mapRef.current?.steer(exploring)
    if (!exploring) return undefined
    const section = sectionRef.current
    const away = new IntersectionObserver(([entry]) => entry.isIntersecting || setSteering(false), { threshold: 0.15 })
    if (section) away.observe(section)
    const escape = (event) => event.key === 'Escape' && setSteering(false)
    window.addEventListener('keydown', escape)
    return () => {
      away.disconnect()
      window.removeEventListener('keydown', escape)
    }
  }, [exploring])

  const stopExploring = () => {
    setSteering(false)
    exitFullscreen()
  }

  const go = (id) => {
    setStreet(null)
    setPlace(id)
    mapRef.current?.show(id)
    // The SUV's drive plays on the map: bring all of it into view (on phones the buttons push it down).
    if (id && !fullscreen) holderRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' })
  }

  const openStreetView = () => {
    setStreet(streetSpot(mapRef.current?.centre(), PLACES.find(({ id }) => id === place)))
  }

  const chooseStyle = (id) => {
    styleRef.current = id
    setMapStyle(id)
    mapRef.current?.setStyle(id)
    try {
      preferenceStorage.setItem(STYLE_KEY, id)
    } catch {
      // Chosen for this visit only.
    }
  }

  const changeRenderingSettings = (next) => {
    const saved = saveRenderingSettings(next)
    renderingSettingsRef.current = saved
    setRenderingSettings(saved)
    mapRef.current?.setRenderingSettings(saved)
  }

  const changeSeason = (next) => {
    const saved = saveSeason(next)
    seasonRef.current = saved
    setSeason(saved)
    mapRef.current?.setSeason(saved)
  }

  return (
    <section ref={sectionRef} aria-labelledby="where-we-shoot" className="shell pb-20 md:pb-28">
      <Reveal className="border-t border-border pt-12 md:pt-16">
        <p className="label-caps mb-4 text-muted-foreground">{t('map.whereShoot')}</p>
        <h2 id="where-we-shoot" className="font-display text-[clamp(2rem,4.6vw,3.5rem)] leading-[1] tracking-[-0.02em] text-balance">
          {t('map.heading')}
        </h2>
        <p className="reading-copy mt-4 max-w-[40rem] text-muted-foreground">
          {t('map.intro')}
        </p>

        <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label={t('map.placesOnMap')}>
          {BY_NAME.map(({ id, name }) => (
            <Button key={id} size="sm" variant={place === id ? 'default' : 'outline'} aria-pressed={place === id} disabled={state !== 'ready'} onClick={() => go(id)} title={t(`map.placeNote.${id}`)}>
              {name}
            </Button>
          ))}
          <Button size="sm" variant="ghost" disabled={state !== 'ready' || place === null} onClick={() => go(null)}>
            <LocateFixed aria-hidden />
            {t('map.allPlacesOption')}
          </Button>
        </div>

        <div
          ref={frameRef}
          data-fullscreen={fullscreen || undefined}
          data-keep-corner=""
          className={cn(
            'relative flex flex-col overflow-hidden bg-[#0f1115] [&:fullscreen]:rounded-none [&:fullscreen]:border-0',
            // Filling the window, where the browser offers no full screen for a part of the page (as on iPhone).
            fullscreen === 'window' ? 'fixed inset-0 z-[70]' : 'mt-6 rounded-2xl border border-border',
          )}
        >
          <div className={cn('relative min-h-0', fullscreen ? 'flex-1' : 'aspect-square sm:aspect-[4/3] md:aspect-[16/9] lg:aspect-[21/9]')}>
            <div
              ref={holderRef}
              // The credits stay over the "Explore the map" cover, so their "Data attribution" can always be opened.
              className="absolute inset-0 [&_.cesium-credit-lightbox-overlay]:z-20 [&_.cesium-widget-credits]:z-[5] [&_.cesium-widget-credits]:pl-3"
              aria-label={t('map.description')}
              role="img"
            />

            {state !== 'ready' && (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/70">
                {state === 'unavailable' ? t('map.webglUnavailable') : t('map.loading')}
              </div>
            )}

            {state === 'ready' && !exploring && !streetOpen && (
              // Keep camera gestures off until the visitor asks to explore; the car can still be dragged.
              <button
                type="button"
                onClick={() => setSteering(true)}
                className="group absolute top-14 left-3 z-10 cursor-pointer rounded-full focus-visible:outline-none"
              >
                <span className={cn('inline-flex items-center gap-2 rounded-full bg-black/60 px-4 py-2 text-xs font-medium uppercase tracking-[0.16em] text-white backdrop-blur-sm transition', 'group-hover:bg-black/75 group-focus-visible:ring-2 group-focus-visible:ring-white')}>
                  <Hand className="size-4" aria-hidden />
                  {t('map.explore')}
                </span>
              </button>
            )}

            {streetOpen && <StreetView spot={street} reduceMotion={reduceMotion} onClose={() => setStreet(null)} />}

            {state === 'ready' && (
              <>
                {map && !streetOpen && <VehicleTooltip map={map} />}
                {!streetOpen && <PlacePicker places={BY_NAME} value={place} onChange={go} />}
                <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
                  {map && !streetOpen && (
                    <RenderingSettings
                      map={map}
                      settings={renderingSettings}
                      season={season}
                      onChange={changeRenderingSettings}
                      onSeasonChange={changeSeason}
                      open={renderingOpen}
                      onOpenChange={setRenderingOpen}
                    />
                  )}
                  {exploring && (
                    <Button size="sm" variant="light" onClick={stopExploring}>
                      <X aria-hidden />
                      {t('map.done')}
                    </Button>
                  )}
                  <FullscreenButton fullscreen={fullscreen !== null} onClick={toggleFullscreen} />
                </div>
                {/* Hidden, not removed, under Street View: its button gets focus back when Street View closes. */}
                {MAP_STYLES.length > 1 ? <MapLayers value={mapStyle} onChange={chooseStyle} className={cn('absolute bottom-7 left-3 z-10', streetOpen && 'invisible')} /> : null}
                <MapControls
                  map={map}
                  place={PLACES.find(({ id }) => id === place)}
                  onStreetView={STREET_VIEW ? openStreetView : undefined}
                  className={cn('absolute right-3 bottom-7 z-10', streetOpen && 'invisible')}
                />
              </>
            )}
          </div>
          {map && !streetOpen && <DriveDashboard map={map} />}
        </div>
        <p className="mt-3 min-h-4 text-xs text-muted-foreground" aria-live="polite">
          {streetOpen
            ? t('map.helpStreet')
            : exploring
              ? t('map.helpExplore')
              : ''}
        </p>
      </Reveal>
    </section>
  )
}
