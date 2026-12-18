import { LoaderCircle, LocateFixed, Layers, Maximize2, Minimize2, Minus, Plus, Volume2, VolumeX } from 'lucide-react'
import { Popover } from 'radix-ui'
import { cn } from '@/utils/cn'

/** Small cube icons for the views, each with the face it looks at filled, as a draughtsman's views are drawn. */
function ViewIcon({ name }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round' }
  return (
    <svg viewBox="0 0 20 20" className="size-4 shrink-0" aria-hidden="true" focusable="false">
      {name === 'front' ? (
        <>
          <rect x="4" y="5" width="12" height="11" {...common} />
          <rect x="4" y="5" width="12" height="11" fill="currentColor" opacity="0.28" />
        </>
      ) : null}
      {name === 'iso' ? (
        <>
          <path d="M10 2.8 16.4 6.4v7.2L10 17.2 3.6 13.6V6.4Z" {...common} />
          <path d="M3.6 6.4 10 10l6.4-3.6M10 10v7.2" {...common} />
          <path d="M10 2.8 16.4 6.4 10 10 3.6 6.4Z" fill="currentColor" opacity="0.28" />
        </>
      ) : null}
      {name === 'side' ? (
        <>
          <path d="M4 5h8v11H4Z" {...common} />
          <path d="M12 5l4-2.4v11L12 16" {...common} />
          <path d="M12 5l4-2.4v11L12 16Z" fill="currentColor" opacity="0.28" />
        </>
      ) : null}
      {name === 'top' ? (
        <>
          <path d="M3.5 8.5 10 4l6.5 4.5L10 13Z" {...common} />
          <path d="M3.5 8.5v3.4L10 16.4l6.5-4.5V8.5" {...common} />
          <path d="M3.5 8.5 10 4l6.5 4.5L10 13Z" fill="currentColor" opacity="0.28" />
        </>
      ) : null}
    </svg>
  )
}

const PANEL = 'pointer-events-auto rounded-2xl border border-border/80 bg-background/80 shadow-[0_6px_24px_-12px_--alpha(var(--foreground)/35%)] backdrop-blur-md'
const ICON_BUTTON =
  'flex size-9 items-center justify-center text-foreground/80 transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground disabled:opacity-40'

/**
 * The scene's view controls, over its lower right corner: the 2D / 3D switch
 * (where the 3D view can be shown: `switchable`), and the scene's sound, on or
 * off (`sound`, where it can be heard; null where not), with a volume slider
 * beside it while it is on (`volume`, 0 … 1, if `onVolume`); in 3D, the camera's
 * views (front, iso, side, top), returning to the view, zoom and full screen.
 */
export function SceneViewControls({
  mode,
  loading,
  showViews,
  view,
  views,
  fullscreen,
  switchable = true,
  sound = null,
  soundTitle = 'Hear the scene: the eagle, the river',
  onMode,
  drawingRef,
  onView,
  onOpenViews,
  onRecenter,
  onZoom,
  onFullscreen,
  onSound,
  volume = 1,
  onVolume,
  onPrefetch,
  className,
}) {
  const in3d = showViews
  return (
    <div className={cn('flex flex-col items-end gap-2', className)}>
      {in3d ? (
        <>
          <div className={cn(PANEL, 'hidden overflow-hidden sm:block')}>
            <button type="button" className={ICON_BUTTON} onClick={onRecenter} aria-label="Return to the view" title="Return to the view">
              <LocateFixed aria-hidden="true" className="size-4" strokeWidth={1.6} />
            </button>
          </div>
          <div role="group" aria-label="Zoom" className={cn(PANEL, 'hidden flex-col overflow-hidden sm:flex')}>
            <button type="button" className={ICON_BUTTON} onClick={() => onZoom(1.35)} aria-label="Zoom in" title="Zoom in">
              <Plus aria-hidden="true" className="size-4" strokeWidth={1.6} />
            </button>
            <span aria-hidden="true" className="mx-2 h-px bg-border" />
            <button type="button" className={ICON_BUTTON} onClick={() => onZoom(1 / 1.35)} aria-label="Zoom out" title="Zoom out">
              <Minus aria-hidden="true" className="size-4" strokeWidth={1.6} />
            </button>
          </div>
        </>
      ) : null}
      <div className="flex items-center gap-2">
        {in3d ? (
          <div className={cn(PANEL, 'overflow-hidden')}>
            <button
              type="button"
              className={ICON_BUTTON}
              onClick={onFullscreen}
              aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
              title={fullscreen ? 'Exit full screen' : 'Full screen'}
            >
              {fullscreen ? <Minimize2 aria-hidden="true" className="size-4" strokeWidth={1.6} /> : <Maximize2 aria-hidden="true" className="size-4" strokeWidth={1.6} />}
            </button>
          </div>
        ) : null}
        {in3d ? (
          <Popover.Root onOpenChange={(open) => open && onOpenViews?.()}>
            <Popover.Trigger
              className={cn(PANEL, ICON_BUTTON, 'size-[38px] rounded-full hover:bg-background data-[state=open]:bg-background')}
              aria-label="Camera view options"
              title="Camera views"
            >
              <Layers aria-hidden="true" className="size-4" strokeWidth={1.6} />
            </Popover.Trigger>
            <Popover.Content side="top" sideOffset={8} collisionPadding={8} aria-label="Camera views" className={cn(PANEL, 'z-10 overflow-hidden py-1')}>
              <div role="group" aria-label="Camera view">
                {views.map(({ name, label }) => {
                  const active = view === name
                  return (
                    <Popover.Close key={name} asChild>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => onView(name)}
                        className={cn(
                          'relative flex h-9 w-full items-center gap-2.5 pr-4 pl-3.5 text-left text-[0.68rem] font-medium tracking-[0.18em] uppercase transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground',
                          active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {/* The active view's mark, as an instrument panel has it. */}
                        <span
                          aria-hidden="true"
                          className={cn('absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-foreground transition-opacity', active ? 'opacity-100' : 'opacity-0')}
                        />
                        <ViewIcon name={name} />
                        {label}
                      </button>
                    </Popover.Close>
                  )
                })}
              </div>
            </Popover.Content>
          </Popover.Root>
        ) : null}
        {sound && onVolume ? (
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            aria-label="Scene volume"
            title="Volume"
            value={volume}
            onChange={(event) => onVolume(Number(event.target.value))}
            className="pointer-events-auto w-20 accent-current"
          />
        ) : null}
        {sound !== null ? (
          <div className={cn(PANEL, 'overflow-hidden rounded-full')}>
            <button
              type="button"
              className={cn(ICON_BUTTON, 'rounded-full')}
              aria-pressed={sound}
              aria-label="Sound"
              title={sound ? 'Turn the sound off' : soundTitle}
              onClick={() => onSound(!sound)}
            >
              {sound ? <Volume2 aria-hidden="true" className="size-4" strokeWidth={1.6} /> : <VolumeX aria-hidden="true" className="size-4" strokeWidth={1.6} />}
            </button>
          </div>
        ) : null}
        {switchable ? (
          <div role="group" aria-label="Scene" className={cn(PANEL, 'flex rounded-full p-1')}>
            {['2d', '3d'].map((each) => {
              const active = mode === each
              return (
                <button
                  key={each}
                  ref={each === '2d' ? drawingRef : undefined}
                  type="button"
                  aria-pressed={active}
                  aria-busy={each === '3d' && loading ? true : undefined}
                  onClick={(event) => onMode(each, event)}
                  onPointerEnter={each === '3d' ? onPrefetch : undefined}
                  onFocus={each === '3d' ? onPrefetch : undefined}
                  title={each === '2d' ? 'The drawing' : 'Explore the scene in 3D'}
                  className={cn(
                    'flex h-8 min-w-12 items-center justify-center gap-1.5 rounded-full px-3.5 text-[0.68rem] font-semibold tracking-[0.18em] uppercase transition-[background-color,color] duration-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground',
                    active ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {each === '3d' && loading ? <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" /> : null}
                  {each.toUpperCase()}
                  <span className="sr-only">{each === '2d' ? ' drawing' : ' scene'}</span>
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
    </div>
  )
}
