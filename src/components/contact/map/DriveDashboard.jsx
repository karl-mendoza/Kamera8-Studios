import { Clock3, Route, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useI18n } from '@/i18n/useI18n'

function readInstruments(map, language) {
  const { elapsed, metres } = map.getDriveStats()
  const clockFormat = new Intl.DateTimeFormat(language, {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  })
  const duration = [elapsed / 3600, (elapsed / 60) % 60, elapsed % 60]
    .map((part) => String(Math.floor(part)).padStart(2, '0')).join(':')
  return { time: clockFormat.format(new Date()), duration, km: (metres / 1000).toFixed(2) }
}

function Instrument({ icon: Icon, label, value, unit }) {
  return (
    <div className="min-w-0 px-1 text-center sm:w-44 sm:px-3">
      <dt className="flex items-center justify-center gap-1 whitespace-nowrap text-[0.6rem] font-medium tracking-[0.06em] text-stone-200 uppercase sm:gap-2 sm:text-[0.68rem] sm:tracking-[0.12em]">
        <Icon aria-hidden className="size-3 shrink-0 text-amber-200 sm:size-3.5" strokeWidth={1.6} />
        {label}
      </dt>
      <dd className="mt-1 whitespace-nowrap font-mono text-[clamp(0.875rem,3.8vw,1.25rem)] leading-none tracking-tight text-white tabular-nums">
        <span className="sr-only">{value}{unit && ' ' + unit}</span>
        <span aria-hidden>{Array.from(value, (digit, index) => (
          <span key={index} className="inline-block">
            <span key={digit} className="drive-digit inline-block">{digit}</span>
          </span>
        ))}{unit && <small className="ml-1 text-[0.7em] text-stone-200">{unit}</small>}</span>
      </dd>
    </div>
  )
}

export function DriveDashboard({ map }) {
  const { language, t } = useI18n()
  const [stats, setStats] = useState(() => readInstruments(map, language))
  useEffect(() => {
    // Sample the simulation for display. Rendering the instruments never advances the vehicle.
    const sample = () => {
      if (document.hidden) return
      const next = readInstruments(map, language)
      setStats((last) => last.time === next.time && last.duration === next.duration && last.km === next.km ? last : next)
    }
    const timer = window.setInterval(sample, 125)
    document.addEventListener('visibilitychange', sample)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', sample)
    }
  }, [map, language])

  return (
    <dl aria-label={t('map.drivingDashboard')} className="relative grid shrink-0 grid-cols-3 divide-x divide-white/15 border-t border-white/15 bg-gradient-to-b from-slate-800/90 to-zinc-950/95 py-3 shadow-inner backdrop-blur-md sm:flex sm:justify-center sm:py-4">
      <Instrument icon={Clock3} label={t('map.time')} value={stats.time} />
      <Instrument icon={Timer} label={t('map.driveDuration')} value={stats.duration} />
      <Instrument icon={Route} label={t('map.distance')} value={stats.km} unit={t('map.kilometres')} />
    </dl>
  )
}
