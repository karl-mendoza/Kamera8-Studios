import { Layers } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { MAP_STYLES, nextStyle } from './styles'
import { useI18n } from '@/i18n/useI18n'

const PANEL = 'rounded-2xl border border-border/80 bg-background/85 shadow-[0_6px_24px_-12px_--alpha(var(--foreground)/35%)] backdrop-blur-md'
const CAPTION = 'text-[0.6rem] font-semibold tracking-[0.1em] uppercase'
// The row of styles, hidden until the Layers button is hovered, reached by keyboard, or tapped open.
const ROW_HIDDEN = 'pointer-events-none -translate-x-1.5 opacity-0'
const ROW_SHOWN = 'pointer-events-auto translate-x-0 opacity-100'
const ROW_ON_HOVER = 'group-hover:pointer-events-auto group-hover:translate-x-0 group-hover:opacity-100'
const ROW_ON_KEYBOARD = 'group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:translate-x-0 group-has-[:focus-visible]:opacity-100'

/** A style's picture, or a plain swatch while it loads (or if it cannot). */
function Preview({ src, className }) {
  return (
    <span aria-hidden="true" className={cn('block overflow-hidden bg-muted', className)}>
      {src ? <img src={src} alt="" draggable={false} decoding="async" className="size-full scale-[1.3] object-cover" /> : null}
    </span>
  )
}

/**
 * The map's Layers button, as on Google Maps: a picture of another style, which it switches to. Hovering it
 * (or reaching it by keyboard) shows every style; on a touch screen, a tap opens and closes that row.
 */
export function MapLayers({ value, onChange, className }) {
  const { t } = useI18n()
  const canHover = useMediaQuery('(hover: hover)')
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const next = nextStyle(value)
  const styleName = (style) => t(`map.${style.id === 'street' ? 'streetStyle' : style.id}`)
  const pictureOf = (style) => style.preview

  // A tapped-open row closes when the visitor taps elsewhere or presses Escape.
  useEffect(() => {
    if (!open) return undefined
    const away = (event) => rootRef.current?.contains(event.target) || setOpen(false)
    const escape = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', away)
    window.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', escape)
    }
  }, [open])

  const choose = (id) => {
    onChange(id)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={cn('group flex items-end', className)}>
      <button
        type="button"
        onClick={() => (canHover ? choose(next.id) : setOpen((was) => !was))}
        aria-label={canHover ? t('map.showLayer', { style: styleName(next) }) : t('map.layers')}
        aria-expanded={canHover ? undefined : open}
        title={canHover ? `${styleName(next)}: ${t('map.streetStyleNote')}` : t('map.style')}
        className="relative size-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 border-background bg-muted shadow-md transition-transform duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <Preview src={pictureOf(next)} className="absolute inset-0" />
        <span aria-hidden="true" className={cn('absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-linear-to-t from-black/80 to-transparent pt-4 pb-1 text-white', CAPTION)}>
          <Layers className="size-3" strokeWidth={2} />
          {t('map.layers')}
        </span>
      </button>

      <div
        role="group"
        aria-label={t('map.style')}
        className={cn('pl-2 transition-[opacity,translate] duration-200 ease-out motion-reduce:transition-none', open ? ROW_SHOWN : cn(ROW_HIDDEN, ROW_ON_HOVER, ROW_ON_KEYBOARD))}
      >
        <div className={cn(PANEL, 'flex gap-1 p-1.5')}>
          {MAP_STYLES.map((style) => {
            const active = style.id === value
            return (
              <button
                key={style.id}
                type="button"
                aria-pressed={active}
                title={style.id === 'street' ? t('map.streetStyleNote') : styleName(style)}
                onClick={() => choose(style.id)}
                className={cn(
                  'flex cursor-pointer flex-col items-center gap-1 rounded-lg p-1 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground',
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Preview src={pictureOf(style)} className={cn('size-12 rounded-md', active ? 'ring-2 ring-foreground' : 'ring-1 ring-border')} />
                <span className={CAPTION}>{styleName(style)}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
