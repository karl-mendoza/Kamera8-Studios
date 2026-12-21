import { ArrowRight, Clock3, Route } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { PLACES } from './places'
import { useI18n } from '@/i18n/useI18n'

const names = new Map(PLACES.map(({ id, label }) => [id, label]))
export function VehicleTooltip({ map }) {
  const { language, t } = useI18n()
  const ref = useRef(null)
  const [route, setRoute] = useState(null)
  const kilometres = useMemo(() => new Intl.NumberFormat(language, { maximumFractionDigits: 1 }), [language])
  useEffect(() => {
    const card = ref.current
    let lastRoute
    return map.watchVehicle((next, x, y, viewportWidth, radius) => {
      card.hidden = !next
      if (!next) return
      if (next !== lastRoute) {
        lastRoute = next
        setRoute(next)
      }
      // Let the pointer track the roof even when the card slides away from a map edge.
      const width = Math.min(194, viewportWidth - 12)
      const distance = kilometres.format(next.metres / 1000)
      const minutes = Math.max(next.seconds > 0 ? 1 : 0, Math.round(next.seconds / 60))
      const hours = Math.floor(minutes / 60)
      const remaining = minutes % 60
      const time = !hours
        ? t('map.durationMinutes', { minutes })
        : remaining
          ? t('map.durationHoursMinutes', { hours, minutes: remaining })
          : t('map.durationHours', { hours })
      setRoute((last) => last?.from === next.from && last?.to === next.to && last.distance === distance && last.time === time
        ? last
        : { ...next, distance, time })
      const left = Math.max(6, Math.min(x - width / 2, viewportWidth - width - 6))
      const below = y - radius < 80
      card.dataset.below = String(below)
      card.style.width = width + 'px'
      card.style.transform = `translate3d(${left}px,${y + (below ? 1 : -1) * (radius + 5)}px,0)${below ? '' : ' translateY(-100%)'}`
      card.style.setProperty('--pointer', Math.max(9, Math.min(width - 9, x - left)) + 'px')
    })
  }, [map, kilometres, t])

  return (
    <aside ref={ref} hidden={!route} aria-label={t('map.routeEstimate')}
      className="group pointer-events-none absolute top-0 left-0 z-[4] rounded-xl border border-white/20 bg-zinc-950/90 px-3 py-2 text-white shadow-lg backdrop-blur-sm">
      {route && <>
        <div className="flex items-center gap-1.5 text-xs leading-tight font-semibold">
          <span className="text-stone-300">{names.get(route.from) ?? t('map.enRoute')}</span>
          <ArrowRight className="size-3 shrink-0 text-amber-300" aria-hidden />
          <span>{names.get(route.to)}</span>
        </div>
        <div className="mt-1.5 flex items-center gap-2 border-t border-white/15 pt-1.5 text-[0.7rem] leading-none whitespace-nowrap tabular-nums">
          <span className="inline-flex items-center gap-1"><Route aria-hidden className="size-3 text-amber-200" />{route.distance} {t('map.kilometres')}</span>
          <span className="inline-flex items-center gap-1 border-l border-white/20 pl-2"><Clock3 aria-hidden className="size-3 text-amber-200" /><span>{t('map.estimate', { time: route.time })}</span></span>
        </div>
        <span aria-hidden className="absolute bottom-[-4px] left-(--pointer) size-2 -translate-x-1/2 rotate-45 border-r border-b border-white/20 bg-zinc-950 group-data-[below=true]:top-[-4px] group-data-[below=true]:rotate-[225deg]" />
      </>}
    </aside>
  )
}
