import { lineWeight, PACE } from '../../sketch/pencil'
import { clamp } from '../../sketch/rig'
import { drawCrew } from './contactCrew'
import { TIMING } from './contactScene'

const FADE = 0.85
export const CREW_DRAWN_AT = Math.max(TIMING.couple, TIMING.crew) * PACE + FADE

export function crewColours(canvas) {
  const style = getComputedStyle(canvas)
  const tokens = [
    'photographer-skin', 'photographer-hair', 'bride-skin', 'bride-hair', 'groom-skin', 'groom-hair', 'eye',
    'jacket', 'jacket-light', 'trousers', 'suit', 'gown', 'gear', 'gear-light', 'strap', 'glass', 'glint', 'fireweed',
  ]
  return Object.fromEntries(tokens.map((name) => [name, style.getPropertyValue('--ct-' + name).trim()]))
}

// Cross sections along the local Y axis, from hem to collar.
export const PROFILES = {
  cloth: [[0,0.82],[0.12,1],[0.5,0.93],[0.98,0.72],[1,0.62]],
  coat: [[-0.08,0.91],[0.03,1],[0.33,0.89],[0.76,1],[0.92,0.97],[1,0.53]],
  gown: [[0,1],[0.12,0.89],[0.48,0.63],[0.91,0.39],[1,0.36]],
  veil: [[0,0.08],[0.27,0.49],[0.59,0.84],[1,1]],
  box: [[0,1],[1,1]],
  bar: [[0,1],[1,1]],
}

export function sketchCrew(ctx, frame, pencil, width, elapsed, direction) {
  const weight = lineWeight(width)
  const colors = pencil.crew
  drawCrew(frame.t, (kind, a, b, radius, depth, color, who) => {
    const couple = who === 'bride' || who === 'groom'
    const fade = clamp((elapsed - (couple ? TIMING.couple : TIMING.crew) * PACE) / FADE, 0, 1)
    if (!fade) return
    ctx.save()
    ctx.translate(a[0], a[1])
    ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2)
    const len = Math.hypot(b[1] - a[1], b[0] - a[0])
    ctx.globalAlpha = fade * (kind === 'veil' ? 0.66 : 1)
    ctx.beginPath()
    if (kind === 'oval') {
      ctx.ellipse(0, len / 2, radius, len / 2, 0, 0, Math.PI * 2)
    } else {
      const profile = PROFILES[kind]
      for (const [s, r] of profile) ctx.lineTo(radius * r, len * s)
      for (let i = profile.length - 1; i >= 0; i--) ctx.lineTo(-radius * profile[i][1], len * profile[i][0])
      ctx.closePath()
    }
    ctx.fillStyle = colors[color]
    ctx.fill()
    ctx.strokeStyle = pencil.shadow
    ctx.lineWidth = weight * (couple ? 0.52 : 0.66)
    ctx.globalAlpha *= 0.74
    if (color !== 'glint') ctx.stroke()
    if (kind === 'gown' || kind === 'coat' || kind === 'cloth') {
      ctx.clip()
      ctx.globalAlpha *= 0.48
      ctx.strokeStyle = color === 'gown' ? pencil.ink : pencil.light
      ctx.beginPath()
      for (const u of kind === 'gown' ? [-0.77, -0.4, 0.17, 0.65] : [0.67]) {
        ctx.moveTo(radius * u, len * 0.05)
        ctx.quadraticCurveTo(radius * u * 0.9, len * 0.32, radius * u * (kind === 'gown' ? 0.31 : 0.82), len * 0.94)
      }
      ctx.stroke()
    }
    ctx.restore()
  }, direction)
}
