import { RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EFFECTS } from './renderingSettings'
import { MAP_HEMISPHERE, resolveSeason } from './seasonalRendering'
import { useI18n } from '@/i18n/useI18n'

const PRESET_ORDER = ['auto', 'high', 'medium', 'low', 'lite']
const SEASON_ORDER = ['auto', 'spring', 'summer', 'autumn', 'winter']

export function RenderingSettings({ map, settings, season = 'auto', onChange, onSeasonChange, open, onOpenChange }) {
  const { t } = useI18n()
  const [info, setInfo] = useState(() => map?.getRenderingInfo() ?? null)
  const activeSeason = info?.resolvedSeason ?? resolveSeason(season)
  const qualityKeys = { auto: 'map.autoMedium', high: 'map.high', medium: 'map.medium', low: 'map.low', lite: 'map.lite' }
  const seasonKeys = { auto: 'map.seasonAuto', spring: 'map.spring', summer: 'map.summer', autumn: 'map.autumn', winter: 'map.winter' }
  const effectKeys = { miniatureFocus: 'map.miniatureFocus', dynamicShadows: 'map.dynamicShadows', ambientOcclusion: 'map.ambientOcclusion' }

  useEffect(() => {
    if (!map) return undefined
    return map.watchRenderingInfo(setInfo)
  }, [map])

  useEffect(() => {
    if (!open) return undefined
    const closeOnEscape = (event) => event.key === 'Escape' && onOpenChange(false)
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open, onOpenChange])

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t('map.renderingSettings')}
        aria-expanded={open}
        aria-controls="contact-rendering-settings"
        title={t('map.renderingSettings')}
        onClick={() => onOpenChange(!open)}
        className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-zinc-950/85 text-white/85 shadow-lg backdrop-blur-md transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <SlidersHorizontal aria-hidden className="size-4" strokeWidth={1.7} />
      </button>

      {open && (
        <section
          id="contact-rendering-settings"
          aria-label={t('map.renderingSettings')}
          className="absolute top-11 right-0 z-40 max-h-[min(72vh,34rem)] w-[min(18rem,calc(100vw-5rem))] overflow-y-auto rounded-xl border border-white/15 bg-zinc-950/95 p-3 text-white shadow-2xl backdrop-blur-xl sm:p-3.5"
        >
          <header className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold tracking-wide">{t('map.rendering')}</h3>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label={t('map.closeRendering')}
              className="flex size-7 cursor-pointer items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              <X aria-hidden className="size-4" />
            </button>
          </header>

          <div role="group" aria-label={t('map.quality')} className="grid grid-cols-3 gap-1.5">
            {PRESET_ORDER.map((preset) => {
              const active = settings.preset === preset
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...settings, preset })}
                  className={`min-h-8 cursor-pointer rounded-lg border px-2 text-[0.67rem] font-medium leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300 ${
                    preset === 'auto' ? 'col-span-3' : ''
                  } ${
                    active
                      ? 'border-amber-300/70 bg-amber-300/15 text-amber-100 shadow-[inset_0_0_0_1px_--alpha(var(--color-amber-300)/20%)]'
                      : 'border-white/10 bg-white/[0.035] text-white/70 hover:border-white/20 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {t(qualityKeys[preset])}
                </button>
              )
            })}
          </div>

          <div className="mt-3 border-t border-white/10 pt-2.5" role="group" aria-label={t('map.season')}>
            <div className="mb-1.5 flex items-center justify-between">
              <h4 className="text-xs font-semibold text-white/90">{t('map.season')}</h4>
              <span className="text-[0.62rem] text-white/45">
                {season === 'auto' ? t('map.autoSeason', { season: t(seasonKeys[activeSeason]) }) : t('map.manual')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {SEASON_ORDER.map((option) => {
                const active = season === option
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSeasonChange(option)}
                    className={`min-h-8 cursor-pointer rounded-lg border px-2 text-[0.67rem] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300 ${
                      active
                        ? 'border-emerald-300/60 bg-emerald-300/12 text-emerald-100'
                        : 'border-white/10 bg-white/[0.035] text-white/70 hover:border-white/20 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    {t(seasonKeys[option])}
                  </button>
                )
              })}
            </div>
            <p className="mt-1.5 text-[0.61rem] leading-snug text-white/45">
              {t(MAP_HEMISPHERE === 'north' ? 'map.northHemisphere' : 'map.southHemisphere')} · {t('map.seasonNote')}
            </p>
          </div>

          <div className="mt-3 border-t border-white/10 pt-2" role="group" aria-label={t('map.effects')}>
            {EFFECTS.map(({ id }) => {
              const label = t(effectKeys[id])
              const available = Boolean(info?.supported?.[id])
              const checked = available && Boolean(info?.effects?.[id])
              const overridden = Object.hasOwn(settings.overrides, id)
              return (
                <div key={id} className="flex min-h-9 items-center justify-between gap-2">
                  <span className={`text-xs ${available ? 'text-white/85' : 'text-white/40'}`}>
                    {label}
                    {!available && <span className="ml-1 text-[0.62rem] text-white/35">{t('map.unavailable')}</span>}
                  </span>
                  <div className="flex items-center gap-1">
                    {overridden && (
                      <button
                        type="button"
                        aria-label={t('map.usePresetFor', { setting: label })}
                        title={t('map.usePreset')}
                        onClick={() => onChange({ ...settings, overrides: Object.fromEntries(Object.entries(settings.overrides).filter(([key]) => key !== id)) })}
                        className="flex size-7 cursor-pointer items-center justify-center rounded-md text-white/45 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                      >
                        <RotateCcw aria-hidden className="size-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      aria-label={label}
                      disabled={!available}
                      title={!available ? t('map.unsupported', { setting: label }) : undefined}
                      onClick={() => onChange({
                        ...settings,
                        overrides: { ...settings.overrides, [id]: !checked },
                      })}
                      className={`relative h-5 w-9 cursor-pointer rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-35 ${
                        checked ? 'border-amber-300/70 bg-amber-300/70' : 'border-white/20 bg-white/10'
                      }`}
                    >
                      <span className={`absolute top-0.5 left-0 size-3.5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[1.125rem]' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-2 border-t border-white/10 pt-2.5 font-mono text-[0.61rem] leading-relaxed text-white/55 tabular-nums">
            <p className="mb-1 font-sans text-[0.62rem] font-semibold tracking-[0.12em] text-white/75 uppercase">{t('map.graphics')}</p>
            <p className="truncate" title={info?.renderer || t('map.detectingRenderer')}>{info?.renderer || t('map.detectingRenderer')}</p>
            <p>{t('map.renderingValue', { quality: t(qualityKeys[settings.preset]) })}</p>
            <p>
              {t('map.resolution', {
                cssWidth: info?.resolution?.cssWidth ?? '—',
                cssHeight: info?.resolution?.cssHeight ?? '—',
                width: info?.resolution?.width ?? '—',
                height: info?.resolution?.height ?? '—',
              })}
            </p>
            <p>{t('map.performance', { value: info?.active ? (info.fps ? `${info.fps} FPS` : t('map.measuring')) : t('map.idle') })}</p>
            <p>{t('map.backend', { backend: info?.backend || t('map.detecting') })}</p>
            {info?.autoLevel > 0 && settings.preset === 'auto' && (
              <p className="mt-1 font-sans text-amber-200/75">{t('map.autoAdjusted')}</p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
