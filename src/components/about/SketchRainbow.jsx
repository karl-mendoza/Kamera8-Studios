import { ANTISOLAR, bowStops, PRIMARY, REACH, ring, SECONDARY } from './banffRainbow'
import { VIEW_H, VIEW_W } from './banffScene'

const VIEW_BOX = `0 0 ${VIEW_W} ${VIEW_H}`
/** A gradient about the antisolar point, out to REACH. */
const ABOUT = { gradientUnits: 'userSpaceOnUse', cx: ANTISOLAR.x, cy: ANTISOLAR.y, fx: ANTISOLAR.x, fy: ANTISOLAR.y, r: REACH }
const offset = (radius) => Math.round((radius / REACH) * 1e5) / 1e5

/** A band of colour as bowStops gives it, its colours the bow's (banffSketch.css). */
function Bow({ id, stops }) {
  return (
    <radialGradient id={id} {...ABOUT}>
      {stops.map(([at, name, strength]) => (
        <stop key={`${at}-${name}`} offset={at} stopOpacity={strength} style={{ stopColor: `var(--sk-bow-${name})` }} />
      ))}
    </radialGradient>
  )
}

/** Seen fully below `from` and fading out to nothing by `to`, higher up: as the shower thins out above. */
function Fade({ id, fade }) {
  return (
    <>
      <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1="0" y1={fade.to} x2="0" y2={fade.from}>
        {[
          [0, 0],
          [0.25, 0.1],
          [0.5, 0.36],
          [0.75, 0.74],
          [1, 1],
        ].map(([at, seen]) => (
          <stop key={at} offset={at} stopColor="#fff" stopOpacity={seen} />
        ))}
      </linearGradient>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="-200" width={VIEW_W} height={VIEW_H + 200}>
        <rect x="0" y="-200" width={VIEW_W} height={VIEW_H + 200} fill={`url(#${id}-g)`} />
      </mask>
    </>
  )
}

/**
 * The rainbow, standing opposite the low morning sun (banffRainbow.js): the
 * bow, the brighter sky within it, the darker sky between it and the fainter
 * second bow, each rising from behind the mountains and fading as it climbs.
 * It lies behind the clouds and all the land, as far off as the sky. Drawn
 * once: only how strongly it shows changes, slowly, by CSS.
 */
export function SketchRainbow() {
  const { r, band } = PRIMARY
  const second = SECONDARY
  return (
    <svg viewBox={VIEW_BOX} className="sk-rainbow absolute inset-0 size-full" aria-hidden="true" focusable="false">
      <defs>
        <Bow id="sk-bow" stops={bowStops(PRIMARY, REACH)} />
        <Bow id="sk-bow-second" stops={bowStops(SECONDARY, REACH, true)} />
        {/* Within the bow the sky is brighter, the more so close to its violet. */}
        <radialGradient id="sk-bow-lift" {...ABOUT}>
          <stop offset={offset(r - band * 0.5 - 420)} stopOpacity="0" style={{ stopColor: 'var(--sk-bow-lift)' }} />
          <stop offset={offset(r - band * 0.5 - 140)} style={{ stopColor: 'var(--sk-bow-lift)', stopOpacity: 'calc(var(--sk-bow-lift-strength) * 0.45)' }} />
          <stop offset={offset(r - band * 0.42)} style={{ stopColor: 'var(--sk-bow-lift)', stopOpacity: 'var(--sk-bow-lift-strength)' }} />
          <stop offset={offset(r - band * 0.2)} stopOpacity="0" style={{ stopColor: 'var(--sk-bow-lift)' }} />
        </radialGradient>
        {/* Between the bows it is darker: no light is turned back from there. */}
        <radialGradient id="sk-bow-between" {...ABOUT}>
          <stop offset={offset(r + band * 0.45)} stopOpacity="0" style={{ stopColor: 'var(--sk-bow-between)' }} />
          <stop offset={offset(r + band * 1.4)} style={{ stopColor: 'var(--sk-bow-between)', stopOpacity: 'var(--sk-bow-between-strength)' }} />
          <stop offset={offset(second.r - second.band * 1.2)} style={{ stopColor: 'var(--sk-bow-between)', stopOpacity: 'var(--sk-bow-between-strength)' }} />
          <stop offset={offset(second.r - second.band * 0.4)} stopOpacity="0" style={{ stopColor: 'var(--sk-bow-between)' }} />
        </radialGradient>
        <Fade id="sk-bow-fade" fade={PRIMARY.fade} />
        <Fade id="sk-bow-fade-second" fade={SECONDARY.fade} />
      </defs>
      <g mask="url(#sk-bow-fade)">
        <path d={ring(r - band * 0.5 - 420, r - band * 0.2)} fill="url(#sk-bow-lift)" />
        <path d={ring(r + band * 0.45, second.r - second.band * 0.4)} fill="url(#sk-bow-between)" />
        <path d={ring(r - band * 0.82, r + band * 0.74)} fill="url(#sk-bow)" />
      </g>
      <g className="sk-bow-second" mask="url(#sk-bow-fade-second)">
        <path d={ring(second.r - second.band * 0.82, second.r + second.band * 0.74)} fill="url(#sk-bow-second)" />
      </g>
    </svg>
  )
}
