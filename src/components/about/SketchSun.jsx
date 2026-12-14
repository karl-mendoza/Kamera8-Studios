import { VIEW_H, VIEW_W } from './banffScene'
import { SUN_POSITION } from './banffRainbow'

/** The morning sun, set quietly in the clear sky to the left of the rainbow. */
export function SketchSun() {
  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="sk-sun absolute inset-0 size-full" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="sk-sun-wash" cx="38%" cy="34%" r="68%">
          <stop offset="0" stopColor="var(--sk-sun-core)" stopOpacity="0.72" />
          <stop offset="0.72" stopColor="var(--sk-sun-core)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--sk-sun-edge)" stopOpacity="0.36" />
        </radialGradient>
      </defs>
      <g transform={`translate(${SUN_POSITION.x} ${SUN_POSITION.y}) scale(0.36)`}>
        <circle r="72" fill="var(--sk-sun-halo)" opacity="0.13" />
        <circle r="43" fill="url(#sk-sun-wash)" />
        <circle className="sk-sun-pencil" r="43" fill="none" stroke="var(--sk-ink)" strokeOpacity="0.48" strokeWidth="2.2" />
        <path className="sk-sun-pencil" d="M-39-9C-34-28-20-40-2-42M10-41C29-36 41-20 43-2M39 10C34 29 19 41 1 43M-10 41C-29 36-41 20-43 2" fill="none" stroke="var(--sk-sun-edge)" strokeOpacity="0.58" strokeWidth="1.4" />
        <path d="M-22 10C-8 1 8-3 24-2" fill="none" stroke="var(--sk-sun-core)" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  )
}
