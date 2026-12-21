import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, Moon, Navigation2, RotateCcw, Snowflake, Sun, SunDim, SunMoon, Sunrise, Sunset, Wind } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useId } from 'react'
import { cn } from '@/utils/cn'
import { compassPoint, CONDITIONS, precipitation, TIMES } from './weather'
import { resetWeather, selectCondition, updateWeather, useWeather } from './weatherStore'
import { useI18n } from '@/i18n/useI18n'

// The scene controls' own panels and buttons (SceneViewControls).
const PANEL = 'pointer-events-auto rounded-2xl border border-border/80 bg-background/80 shadow-[0_6px_24px_-12px_--alpha(var(--foreground)/35%)] backdrop-blur-md'
const ICON_BUTTON =
  'flex size-9 items-center justify-center text-foreground/80 transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground disabled:opacity-40'
const HEADING = 'px-3.5 pt-2 pb-1 text-[0.62rem] font-semibold tracking-[0.22em] text-muted-foreground uppercase'
const ICON = { 'aria-hidden': true, className: 'size-4 shrink-0', strokeWidth: 1.6 }

const CONDITION_ICONS = { clear: Sun, 'partly-cloudy': CloudSun, overcast: Cloud, fog: CloudFog, windy: Wind, rain: CloudRain, thunderstorm: CloudLightning, snow: Snowflake }
const TIME_ICONS = { auto: SunMoon, sunrise: Sunrise, morning: SunDim, afternoon: Sun, sunset: Sunset, night: Moon }
// On the button, clear weather shows the sun with a cloud: the sun alone would read as the theme's light/dark switch.
const BUTTON_ICONS = { ...CONDITION_ICONS, clear: CloudSun }
/** The icon of a condition, as the weather button shows it. */
export function ConditionIcon({ condition, className }) {
  const Icon = BUTTON_ICONS[condition] ?? CloudSun
  return <Icon {...ICON} className={cn(ICON.className, className)} />
}

/** One list of choices, as an instrument panel has it: a round mark beside each, filled for the one chosen. */
function Choices({ legend, name, options, value, icons, onChange, labelFor, noteFor }) {
  return (
    <fieldset className="pb-1">
      <legend className={HEADING}>{legend}</legend>
        {options.map(({ id, label, note }) => {
        const Icon = icons[id]
        const active = value === id
        return (
          <label
            key={id}
            className={cn(
              'relative flex h-9 cursor-pointer items-center gap-2.5 ps-3.5 pe-4 text-[0.68rem] font-medium tracking-[0.16em] uppercase transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-foreground',
              active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <input type="radio" name={name} value={id} checked={active} onChange={() => onChange(id)} className="peer sr-only" />
            <span aria-hidden="true" className="grid size-3.5 shrink-0 place-items-center rounded-full border border-current">
              <span className={cn('size-1.5 rounded-full bg-current transition-transform duration-200', active ? 'scale-100' : 'scale-0')} />
            </span>
            {Icon ? <Icon {...ICON} /> : null}
            <span>
              {labelFor ? labelFor(id) : label}
              {noteFor?.(id) || note ? <span className="ms-1.5 font-normal tracking-normal normal-case opacity-70">({noteFor?.(id) || note})</span> : null}
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}

/** A setting from 0 to 1, shown as a percentage, or in its own words (`describe`). */
function Setting({ label, value, onChange, disabled = false, max = 1, step = 0.01, describe, note }) {
  const id = useId()
  const shown = describe ? describe(value) : `${Math.round((value / max) * 100)}%`
  return (
    <div className={cn('px-3.5 py-1.5', disabled && 'opacity-45')}>
      <div className="flex items-baseline justify-between gap-3 text-[0.68rem]">
        <label htmlFor={id} className="font-medium tracking-[0.16em] uppercase">
          {label}
        </label>
        <output htmlFor={id} className="text-muted-foreground tabular-nums">
          {shown}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min="0"
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={shown}
        aria-describedby={note ? `${id}-note` : undefined}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-current disabled:cursor-not-allowed"
      />
      {note ? (
        <p id={`${id}-note`} className="text-[0.62rem] text-muted-foreground">
          {note}
        </p>
      ) : null}
    </div>
  )
}

/**
 * The weather button for a scene's controls, and its panel: the weather (clear, cloud, fog, wind, rain, storm,
 * snow), the time of day, and the settings beneath them (how hard it rains or snows, the wind and where it blows
 * from, the cloud, how far one can see). One weather for every scene, in the drawing and in 3D (weatherStore.js).
 */
export function WeatherMenu() {
  const { t } = useI18n()
  const weather = useWeather()
  const condition = CONDITIONS.find(({ id }) => id === weather.condition) ?? CONDITIONS[0]
  const time = TIMES.find(({ id }) => id === weather.time) ?? TIMES[0]
  const falling = precipitation(weather.condition)
  const conditionKeys = { clear: 'weather.clear', 'partly-cloudy': 'weather.partlyCloudy', overcast: 'weather.overcast', fog: 'weather.fog', windy: 'weather.windy', rain: 'weather.rainy', thunderstorm: 'weather.thunderstorm', snow: 'weather.snowy' }
  const timeKeys = { auto: 'weather.auto', sunrise: 'weather.sunrise', morning: 'weather.morning', afternoon: 'weather.afternoon', sunset: 'weather.sunset', night: 'weather.night' }
  return (
    <Popover.Root>
      {/* Named on the button where there is room for it (the 2D/3D switch beside it is in words too); a round icon on a narrower screen. */}
      <Popover.Trigger
        className={cn(PANEL, ICON_BUTTON, 'h-[38px] w-[38px] gap-2 rounded-full hover:bg-background data-[state=open]:bg-background md:w-auto md:ps-3 md:pe-4')}
        aria-label={`${t('weather.label')}: ${t(conditionKeys[condition.id])}, ${time.id === 'auto' ? t('weather.automaticTime') : t(timeKeys[time.id])}`}
        title={t('weather.andTimeOfDay')}
      >
        <ConditionIcon condition={weather.condition} />
        <span className="hidden text-[0.68rem] font-semibold tracking-[0.18em] uppercase md:inline">{t('weather.label')}</span>
      </Popover.Trigger>
      <Popover.Content
        side="top"
        align="end"
        sideOffset={8}
        collisionPadding={8}
        // Open on the weather chosen, as a radio group does, so the arrow keys go on from it.
        onOpenAutoFocus={(event) => {
          const chosen = event.currentTarget.querySelector('input[name="weather-condition"]:checked')
          if (!chosen) return
          event.preventDefault()
          chosen.focus()
        }}
        aria-label={t('weather.label')}
        className={cn(PANEL, 'z-10 max-h-[min(72vh,40rem)] w-64 overflow-y-auto overscroll-contain py-1.5')}
      >
        <Choices legend={t('weather.label')} name="weather-condition" options={CONDITIONS} value={weather.condition} icons={CONDITION_ICONS} onChange={selectCondition} labelFor={(id) => t(conditionKeys[id])} />
        <div aria-hidden="true" className="mx-3.5 my-1 h-px bg-border" />
        <Choices legend={t('weather.time')} name="weather-time" options={TIMES} value={weather.time} icons={TIME_ICONS} onChange={(id) => updateWeather({ time: id })} labelFor={(id) => t(timeKeys[id])} noteFor={(id) => id === 'auto' ? t('weather.dayNight') : ''} />
        <div aria-hidden="true" className="mx-3.5 my-1 h-px bg-border" />
        <fieldset className="pb-1">
          <legend className={HEADING}>{t('weather.adjust')}</legend>
          <Setting
            label={t('weather.intensity')}
            value={weather.intensity}
            disabled={!falling}
            note={falling ? null : t('weather.forPrecipitation')}
            onChange={(value) => updateWeather({ intensity: value })}
          />
          <Setting label={t('weather.wind')} value={weather.wind} onChange={(value) => updateWeather({ wind: value })} describe={(value) => `${Math.round(value * 20)} m/s`} />
          <div className="flex items-end gap-2 pe-3.5">
            <div className="min-w-0 flex-1">
              <Setting
                label={t('weather.from')}
                value={weather.direction}
                max={359}
                step={1}
                onChange={(value) => updateWeather({ direction: value })}
                describe={(value) => `${compassPoint(value)} · ${Math.round(value)}°`}
              />
            </div>
            {/* The way the wind blows, as a weather map's arrow. */}
            <Navigation2
              aria-hidden="true"
              className="mb-2.5 size-4 shrink-0 text-muted-foreground transition-transform duration-300"
              strokeWidth={1.6}
              style={{ transform: `rotate(${weather.direction + 180}deg)` }}
            />
          </div>
          <Setting label={t('weather.cloudCover')} value={weather.clouds} onChange={(value) => updateWeather({ clouds: value })} />
          <Setting label={t('weather.visibility')} value={weather.visibility} onChange={(value) => updateWeather({ visibility: value })} />
          <button
            type="button"
            onClick={resetWeather}
            className="mx-3.5 mt-1 mb-1 flex h-8 cursor-pointer items-center gap-2 rounded-full px-2 text-[0.62rem] font-semibold tracking-[0.18em] text-muted-foreground uppercase transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" strokeWidth={1.6} />
            {t('weather.reset', { condition: t(conditionKeys[condition.id]) })}
          </button>
        </fieldset>
      </Popover.Content>
    </Popover.Root>
  )
}
