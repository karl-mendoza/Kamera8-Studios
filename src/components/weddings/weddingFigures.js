/**
 * The people in the Weddings page's sketch (weddingScene.js), drawn with the
 * same pencil as its mountains (sketch/pencil.js): each figure outlined in a
 * few sure lines, its darker clothes hatched, its colours washed in once the
 * pen has passed. A figure is drawn in its own metres (x across, h up from
 * its feet) and placed in the drawing where its depth puts it; the parts of it
 * that move on their own (an arm waving a bouquet, a fist in the air, hands
 * clapping, a veil lifting in the breeze) are drawn apart from the rest, each
 * with the point it turns about, so the page can move them without drawing
 * them again (WeddingSketch.jsx, weddingSketch.css).
 */
import { between, clamp, compact, curve, lengthOf, lerp, line, stroke } from '../sketch/pencil'

/* ── colours: custom properties, set for each theme in weddingSketch.css ──── */

export const C = {
  ink: 'var(--wd-ink)',
  paper: 'var(--wd-paper)',
  skin: 'var(--wd-skin)',
  gown: 'var(--wd-gown)',
  veil: 'var(--wd-veil)',
  suit: 'var(--wd-suit)',
  grey: 'var(--wd-grey)',
  sage: 'var(--wd-sage)',
  hat: 'var(--wd-hat)',
  green: 'var(--wd-green)',
  blush: 'var(--wd-blush)',
  rose: 'var(--wd-rose)',
  navy: 'var(--wd-navy)',
  dusty: 'var(--wd-dusty)',
  mustard: 'var(--wd-mustard)',
  burgundy: 'var(--wd-burgundy)',
  beige: 'var(--wd-beige)',
  olive: 'var(--wd-olive)',
  cream: 'var(--wd-cream)',
  phone: 'var(--wd-phone)',
  hair: {
    dark: 'var(--wd-hair-dark)',
    brown: 'var(--wd-hair-brown)',
    blond: 'var(--wd-hair-blond)',
    red: 'var(--wd-hair-red)',
    grey: 'var(--wd-hair-grey)',
  },
}

/* ── shapes ──────────────────────────────────────────────────────────────── */

/** Points along a smooth outline exactly as `curve` draws it (Catmull-Rom), for hatching inside it. */
export function spline(points, closed = false, steps = 5) {
  const count = points.length
  const at = (index) => (closed ? points[(index + count) % count] : points[clamp(index, 0, count - 1)])
  const out = []
  for (let index = 0; index < (closed ? count : count - 1); index += 1) {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)]
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps
      const t2 = t * t
      const t3 = t2 * t
      out.push(
        [0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)),
      )
    }
  }
  if (!closed) out.push(points[count - 1])
  return out
}

/**
 * Hatching inside a closed outline: parallel strokes about `gap` apart at
 * `angle` (radians, in the drawing), each stopping a little short of the
 * edges, unevenly, as a quick hand leaves them.
 */
export function hatchIn(rand, poly, { angle, gap, inset = 0.12, wobble = 0.2 }) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const turned = poly.map(([x, y]) => [x * cos + y * sin, -x * sin + y * cos])
  let v0 = Infinity
  let v1 = -Infinity
  for (const [, v] of turned) {
    v0 = Math.min(v0, v)
    v1 = Math.max(v1, v)
  }
  const back = (u, v) => [u * cos - v * sin, u * sin + v * cos]
  const lines = []
  for (let v = v0 + gap * between(rand, 0.3, 0.8); v < v1; v += gap * between(rand, 0.85, 1.15)) {
    const xs = []
    for (let index = 0; index < turned.length; index += 1) {
      const [ua, va] = turned[index]
      const [ub, vb] = turned[(index + 1) % turned.length]
      if ((va <= v && vb > v) || (vb <= v && va > v)) xs.push(ua + ((v - va) / (vb - va)) * (ub - ua))
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const span = xs[k + 1] - xs[k]
      const a = xs[k] + span * between(rand, 0, inset)
      const b = xs[k + 1] - span * between(rand, 0, inset)
      if (b - a < gap * 0.7) continue
      lines.push([back(a, v + between(rand, -wobble, wobble) * gap), back(b, v + between(rand, -wobble, wobble) * gap)])
    }
  }
  return lines
}

/** An oval's outline: centre, half-width, half-height, turned by `tilt` (radians). */
export function oval([cx, cy], rx, ry, tilt = 0, count = 12) {
  return Array.from({ length: count }, (_, index) => {
    const a = (index / count) * Math.PI * 2
    const x = Math.cos(a) * rx
    const y = Math.sin(a) * ry
    return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]
  })
}

/** A limb from `a` to `b`, `wa` and `wb` either side of its line, its ends rounded. */
export function limb(a, b, wa, wb) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const nx = -uy
  const ny = ux
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const wm = ((wa + wb) / 2) * 1.05
  return [
    [a[0] + nx * wa, a[1] + ny * wa],
    [mid[0] + nx * wm, mid[1] + ny * wm],
    [b[0] + nx * wb, b[1] + ny * wb],
    [b[0] + ux * wb * 0.8, b[1] + uy * wb * 0.8],
    [b[0] - nx * wb, b[1] - ny * wb],
    [mid[0] - nx * wm, mid[1] - ny * wm],
    [a[0] - nx * wa, a[1] - ny * wa],
    [a[0] - ux * wa * 0.7, a[1] - uy * wa * 0.7],
  ]
}

/** A leaf from `base` out along `angle` (radians, h up): pointed, `length` long and `width` across. */
function leaf(base, angle, length, width) {
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  const tip = [base[0] + ux * length, base[1] + uy * length]
  const mid = [base[0] + ux * length * 0.45, base[1] + uy * length * 0.45]
  return [base, [mid[0] - uy * width, mid[1] + ux * width], tip, [mid[0] + uy * width, mid[1] - ux * width]]
}

const shift = (points, dx, dh = 0) => points.map(([x, h]) => [x + dx, h + dh])

/* ── the pen ─────────────────────────────────────────────────────────────── */

const bounds = (points, pad) => {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of points) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  const r = (value) => Math.round(value * 10) / 10
  return { x: r(x0 - pad), y: r(y0 - pad), w: r(x1 - x0 + pad * 2), h: r(y1 - y0 + pad * 2) }
}

/**
 * The pen for one figure: it stands with its feet at `x`, `y` in the drawing,
 * `k` units to its metre, and is drawn from beat `at` at `speed` units a beat.
 * Shapes are painted in the order they are drawn: each is paper as soon as the
 * pen reaches it, and takes its colour once the whole figure is drawn
 * (`wash`). What is drawn after `part()` belongs to a part that moves on its
 * own, until `rest()` returns to the figure itself.
 */
export function figurePen({ x, y, k, at, rand, speed = 900, mirror = false, weight = 1 }) {
  const flip = mirror ? -1 : 1
  const put = ([lx, lh]) => [x + lx * k * flip, y - lh * k]
  const layers = []
  let current = null
  let t = at
  const open = (spec) => {
    current = { ...spec, items: [], points: [] }
    layers.push(current)
  }
  open({ id: 'body' })
  const path = (points, closed, smooth) => (smooth ? curve(points, closed) : `${line(points)}${closed ? 'Z' : ''}`)
  const place = (local) => {
    const points = local.map(put)
    for (const point of points) current.points.push(point)
    return points
  }
  // Line weights grow a little with the figure, so near figures are drawn more firmly than far ones.
  const firm = weight * clamp(Math.sqrt(k / 150), 0.78, 1.12)

  const pen = {
    k,
    rand,
    get time() {
      return t
    },
    seek(beat) {
      t = beat
    },
    part(spec) {
      open({ ...spec, pivot: put(spec.pivot) })
    },
    rest() {
      current = layers[0]
    },
    /** A fill of its own colour (a veil, tulle), there as soon as the pen reaches it. */
    fill(local, color, { smooth = true, opacity = 1 } = {}) {
      current.items.push({ type: 'fill', d: path(place(local), true, smooth), color, opacity, at: Math.round(t * 100) / 100 })
    },
    /** Paper over what lies behind a shape as soon as the pen reaches it, washed with `color` once the figure is drawn. */
    paint(local, color, { smooth = true } = {}) {
      const d = path(place(local), true, smooth)
      current.items.push(color ? { type: 'shape', d, color, at: Math.round(t * 100) / 100 } : { type: 'shape', d, at: Math.round(t * 100) / 100 })
    },
    /** A pencil line along the points; `twice` goes over it again, lightly, a little off, as a sketching hand does. */
    line(local, { closed = false, smooth = true, width = 0.7, opacity = 0.85, color = C.ink, twice = false, keep = 0.7 } = {}) {
      const points = place(local)
      const length = lengthOf(closed ? [...points, points[0]] : points)
      const dur = clamp(length / speed, 0.08, 1.2)
      current.items.push({ type: 'stroke', ...stroke(path(points, closed, smooth), { width: width * firm, opacity, at: t, dur, color }) })
      if (twice) {
        const again = points.map(([px, py]) => [px + between(rand, -0.7, 0.7), py + between(rand, -0.7, 0.7)])
        current.items.push({ type: 'stroke', ...stroke(path(again, closed, smooth), { width: width * firm * 0.7, opacity: opacity * 0.4, at: t + dur * 0.6, dur, color }) })
      }
      t += dur * keep
    },
    /** Hatching inside a closed shape, `gap` units apart at `angle` (radians, in the drawing, as if the figure faced right). */
    hatch(local, { angle, gap = 2.6, width = 0.45, opacity = 0.42, color = C.ink, smooth = true, inset = 0.1 } = {}) {
      const points = local.map(put)
      const lines = hatchIn(rand, smooth ? spline(points, true) : points, { angle: mirror ? Math.PI - angle : angle, gap, inset })
      if (!lines.length) return
      const dur = clamp(lines.length * 0.035, 0.12, 0.9)
      current.items.push({ type: 'stroke', ...stroke(compact(lines), { width: width * firm, opacity, at: t, dur, color }) })
      t += dur * 0.6
    },
    /**
     * Many small things drawn as one (leaves, blooms): the shapes of each
     * colour in one, and their lines in a stroke or two, the pen going over
     * them all together, quickly.
     */
    together(draw) {
      const outer = current
      const begin = t
      current = { ...outer, items: [], points: outer.points }
      draw()
      const { items } = current
      current = outer
      const merge = (list, key) => {
        const groups = new Map()
        for (const item of list) {
          const name = key(item)
          if (groups.has(name)) groups.get(name).d += item.d
          else groups.set(name, { ...item, at: begin })
        }
        return [...groups.values()]
      }
      const strokes = items.filter((item) => item.type === 'stroke')
      const span = clamp(strokes.reduce((sum, item) => sum + item.dur, 0) * 0.3, 0.15, 0.7)
      current.items.push(
        ...merge(items.filter((item) => item.type !== 'stroke'), (item) => `${item.type}|${item.color}|${item.opacity}`),
        ...merge(strokes, (item) => `${item.color}|${item.width}|${item.opacity}`).map((item) => ({ type: 'stroke', ...stroke(item.d, { width: item.width, opacity: item.opacity, color: item.color, at: begin, dur: span }) })),
      )
      t = begin + span * 0.8
    },
    /** A shape as it is usually drawn: paper, then its outline, its colour washed in once the figure is drawn. */
    shape(local, { color, width = 0.7, line: lineOpacity = 0.85, twice = false, smooth = true, outline = true } = {}) {
      pen.paint(local, color, { smooth })
      if (outline) pen.line(local, { closed: true, smooth, width, opacity: lineOpacity, twice })
    },
    /**
     * The finished figure: its own drawing and its moving parts, each in its
     * own box of the drawing; when the pen is done with it (`end`) and when its
     * colours wash in (`wash`), in beats.
     */
    finish({ pad = 8, within, ...spec } = {}) {
      const all = layers.flatMap((layer) => layer.points)
      const round = (value) => Math.round(value * 10) / 10
      // Drawn within `within` beats of starting: the pen quickens over a busy figure.
      const timed = layers.flatMap((layer) => layer.items)
      const end = Math.max(at, ...timed.map((item) => item.at + (item.dur ?? 0)))
      if (within && end - at > within) {
        const f = within / (end - at)
        for (const item of timed) {
          item.at = Math.round((at + (item.at - at) * f) * 100) / 100
          if (item.type === 'stroke') item.dur = Math.round(Math.max(0.06, item.dur * Math.max(f, 0.45)) * 100) / 100
        }
      }
      const done = Math.round(Math.max(...timed.map((item) => item.at + (item.dur ?? 0)), at) * 100) / 100
      return {
        ...spec,
        box: bounds(all, pad),
        end: done,
        wash: Math.round((done + 0.25) * 100) / 100,
        body: layers[0].items,
        parts: layers.slice(1).map(({ items, points, pivot, ...part }) => ({ ...part, pivot: pivot.map(round), box: bounds(points, pad), items })),
      }
    },
  }
  return pen
}

/* ── flowers ─────────────────────────────────────────────────────────────── */

/**
 * A posy: greenery fanning out behind a cluster of round blooms, roses spiralled
 * in some of them, a few in blush among the white. `r` is its radius in metres.
 */
export function posy(pen, [cx, ch], r, { blooms = 7, leaves = 9, spread = [0, Math.PI * 2], tint = 0.35 } = {}) {
  const { rand } = pen
  pen.together(() => {
    for (let index = 0; index < leaves; index += 1) {
      const a = lerp(spread[0], spread[1], (index + between(rand, 0.1, 0.9)) / leaves)
      const base = [cx + Math.cos(a) * r * 0.35, ch + Math.sin(a) * r * 0.35]
      const shape = leaf(base, a + between(rand, -0.3, 0.3), r * between(rand, 0.75, 1.05), r * 0.17)
      pen.paint(shape, C.green)
      pen.line(shape, { closed: true, width: 0.45, opacity: 0.6 })
    }
  })
  pen.together(() => {
    for (let index = 0; index < blooms; index += 1) {
      const a = (index / blooms) * Math.PI * 2 + between(rand, -0.3, 0.3)
      const d = index === 0 ? 0 : r * between(rand, 0.42, 0.62)
      const c = index === 0 ? [cx, ch] : [cx + Math.cos(a) * d, ch + Math.sin(a) * d]
      const fr = r * between(rand, 0.3, 0.4)
      // A bloom only a few units across needs only a few points to be round.
      const bloom = oval(c, fr, fr * 0.92, between(rand, 0, 3), fr * pen.k < 2.5 ? 6 : 9)
      pen.paint(bloom, rand() < tint ? C.blush : C.gown)
      pen.line(bloom, { closed: true, width: 0.45, opacity: 0.7 })
      if (fr * pen.k > 3.4) {
        // A rose's petals, spiralling in.
        pen.line([[c[0] + fr * 0.45, c[1]], [c[0], c[1] - fr * 0.4], [c[0] - fr * 0.42, c[1]], [c[0], c[1] + fr * 0.32], [c[0] + fr * 0.16, c[1] - fr * 0.05]], { width: 0.35, opacity: 0.5 })
      }
    }
  })
}

/* ── the bride and groom, celebrating (from the reference photo) ─────────── */

/**
 * The bride and groom coming back down the aisle, just married: she lifts her
 * bouquet high, laughing, her veil streaming out behind her; he punches the air
 * with his free hand, in a charcoal suit and fedora; their other hands are
 * joined between them. She stands at the figure's origin, he `apart` metres to
 * her left (our right).
 */
export function celebratingCouple(pen, { apart = 0.72 } = {}) {
  const start = pen.time

  // Her veil, pinned at the crown and streaming out behind her (behind them both), lifting in the breeze.
  pen.part({ id: 'veil', pivot: [-0.02, 1.62], anim: 'flutter', a: 2.4, p: 3.8, behind: true })
  pen.seek(start + 1.5)
  const veil = [
    [0.01, 1.64], [-0.14, 1.675], [-0.36, 1.645], [-0.58, 1.54], [-0.76, 1.36], [-0.89, 1.13], [-0.96, 0.92], [-0.9, 0.9], [-0.79, 0.98],
    [-0.64, 1.1], [-0.47, 1.22], [-0.3, 1.33], [-0.16, 1.43], [-0.07, 1.52],
  ]
  pen.fill(veil, C.veil, { opacity: 0.62 })
  pen.line(veil, { closed: true, width: 0.55, opacity: 0.42 })
  pen.line([[-0.1, 1.62], [-0.34, 1.56], [-0.6, 1.38], [-0.8, 1.08]], { width: 0.4, opacity: 0.26 })
  pen.line([[-0.08, 1.58], [-0.28, 1.47], [-0.5, 1.3], [-0.7, 1.07], [-0.86, 0.94]], { width: 0.4, opacity: 0.22 })

  // Her skirt, swishing as she walks: an A-line to the ground, its folds falling from the waist.
  pen.part({ id: 'skirt', pivot: [0, 1.03], anim: 'swish', a: 1.4, p: 2.6, behind: true })
  pen.seek(start + 0.35)
  const skirt = [
    [-0.112, 1.035], [-0.15, 0.88], [-0.215, 0.66], [-0.3, 0.42], [-0.39, 0.18], [-0.455, 0.035], [-0.33, 0.005], [-0.17, 0.03],
    [0, 0.0], [0.16, 0.022], [0.31, -0.004], [0.44, 0.04], [0.37, 0.2], [0.28, 0.44], [0.2, 0.68], [0.145, 0.88], [0.112, 1.035],
  ]
  pen.shape(skirt, { color: C.gown, width: 0.85, twice: true })
  pen.hatch([[-0.112, 1.03], [-0.215, 0.66], [-0.39, 0.18], [-0.455, 0.035], [-0.25, 0.03], [-0.17, 0.36], [-0.1, 0.7], [-0.05, 1.0]], {
    angle: 1.82,
    gap: 3.4,
    opacity: 0.22,
  })
  for (const fold of [
    [[-0.05, 1.0], [-0.1, 0.7], [-0.17, 0.36], [-0.25, 0.04]],
    [[0.02, 0.99], [0.03, 0.62], [0.05, 0.3], [0.07, 0.02]],
    [[0.075, 0.96], [0.14, 0.62], [0.21, 0.3], [0.3, 0.02]],
    [[-0.085, 0.84], [-0.2, 0.48], [-0.34, 0.1]],
  ]) {
    pen.line(fold, { width: 0.45, opacity: 0.4, keep: 0.4 })
  }
  pen.line([[-0.43, 0.075], [-0.2, 0.07], [0, 0.045], [0.2, 0.062], [0.41, 0.08]], { width: 0.4, opacity: 0.3 })

  pen.rest()
  pen.seek(start)
  // Her head, tipped back a little towards the bouquet, laughing; her hair swept up.
  const head = oval([-0.004, 1.538], 0.08, 0.106, 0.12, 12)
  // Neck, shoulders and the top of her chest, above the bodice.
  const skin = [
    [-0.032, 1.46], [-0.036, 1.4], [-0.1, 1.378], [-0.165, 1.355], [-0.18, 1.325], [-0.16, 1.28], [-0.12, 1.24], [0.12, 1.24], [0.16, 1.28],
    [0.18, 1.325], [0.165, 1.355], [0.1, 1.378], [0.036, 1.4], [0.032, 1.46],
  ]
  pen.shape(skin, { color: C.skin, width: 0.7 })
  pen.shape(head, { color: C.skin, width: 0.8 })
  pen.line([[-0.05, 1.468], [-0.02, 1.448], [0.02, 1.446], [0.05, 1.462]], { width: 0.45, opacity: 0.35 })
  const hair = [
    [-0.09, 1.5], [-0.097, 1.565], [-0.08, 1.628], [-0.045, 1.66], [-0.03, 1.69], [0.004, 1.704], [0.04, 1.69], [0.05, 1.662], [0.08, 1.632],
    [0.094, 1.575], [0.088, 1.5], [0.074, 1.545], [0.05, 1.588], [0.012, 1.606], [-0.03, 1.6], [-0.066, 1.57], [-0.082, 1.53],
  ]
  pen.shape(hair, { color: C.hair.brown, width: 0.7 })
  pen.hatch(hair, { angle: 1.25, gap: 2.2, opacity: 0.4 })
  pen.line([[-0.086, 1.52], [-0.093, 1.47], [-0.084, 1.43]], { width: 0.45, opacity: 0.6 })
  pen.line([[0.085, 1.52], [0.09, 1.47], [0.096, 1.44]], { width: 0.45, opacity: 0.6 })
  // The bodice, a sweetheart neckline, its seams.
  const bodice = [
    [-0.152, 1.275], [-0.137, 1.16], [-0.12, 1.06], [-0.114, 1.03], [0.114, 1.03], [0.12, 1.06], [0.137, 1.16], [0.152, 1.275], [0.108, 1.302],
    [0.046, 1.288], [0, 1.26], [-0.046, 1.288], [-0.108, 1.302],
  ]
  pen.shape(bodice, { color: C.gown, width: 0.8 })
  pen.line([[-0.06, 1.27], [-0.058, 1.035]], { width: 0.4, opacity: 0.35, keep: 0.3 })
  pen.line([[0.06, 1.27], [0.058, 1.035]], { width: 0.4, opacity: 0.35, keep: 0.3 })
  pen.hatch([[-0.152, 1.275], [-0.137, 1.16], [-0.12, 1.06], [-0.114, 1.03], [-0.07, 1.03], [-0.08, 1.27]], { angle: 1.7, gap: 3, opacity: 0.22 })
  // Her other arm, down to his hand.
  pen.shape(limb([0.168, 1.335], [0.24, 1.1], 0.034, 0.028), { color: C.skin, width: 0.7 })
  pen.shape(limb([0.24, 1.1], [0.312, 0.925], 0.027, 0.021), { color: C.skin, width: 0.7 })
  pen.shape(oval([0.33, 0.9], 0.028, 0.038, 0.4, 9), { color: C.skin, width: 0.6 })

  // The bouquet held high: the arm turns at the shoulder as she waves it.
  pen.part({ id: 'bouquet', pivot: [-0.168, 1.335], anim: 'wave', a: 7, p: 2.6 })
  pen.shape(limb([-0.168, 1.335], [-0.3, 1.565], 0.034, 0.027), { color: C.skin, width: 0.7 })
  pen.shape(limb([-0.3, 1.565], [-0.292, 1.8], 0.027, 0.021), { color: C.skin, width: 0.7 })
  // Ribbons trailing from her hand.
  pen.line([[-0.29, 1.82], [-0.27, 1.74], [-0.252, 1.66], [-0.262, 1.6]], { width: 0.5, opacity: 0.5 })
  pen.line([[-0.296, 1.82], [-0.318, 1.73], [-0.33, 1.66]], { width: 0.5, opacity: 0.45 })
  posy(pen, [-0.302, 1.935], 0.1, { blooms: 8, leaves: 11, tint: 0.4 })
  pen.shape(oval([-0.292, 1.835], 0.03, 0.026, 0, 9), { color: C.skin, width: 0.6 })

  pen.rest()
  // Him: a step behind her by a few centimetres, drawn from his feet up.
  pen.seek(start + 1.1)
  const at = (points) => shift(points, apart)
  for (const leg of [
    [[-0.158, 0.93], [-0.166, 0.55], [-0.152, 0.07], [-0.058, 0.068], [-0.044, 0.55], [-0.008, 0.9]],
    [[0.008, 0.9], [0.05, 0.5], [0.072, 0.055], [0.162, 0.05], [0.156, 0.5], [0.156, 0.93]],
  ]) {
    pen.shape(at(leg), { color: C.suit, width: 0.75, smooth: false })
  }
  pen.hatch(at([[-0.158, 0.93], [-0.166, 0.55], [-0.152, 0.07], [-0.058, 0.068], [-0.044, 0.55], [-0.008, 0.9]]), { angle: 1.62, gap: 2.4, opacity: 0.36, smooth: false })
  pen.hatch(at([[0.008, 0.9], [0.05, 0.5], [0.072, 0.055], [0.162, 0.05], [0.156, 0.5], [0.156, 0.93]]), { angle: 1.5, gap: 3.2, opacity: 0.26, smooth: false })
  pen.shape(at(oval([-0.105, 0.035], 0.064, 0.03, 0, 9)), { color: C.suit, width: 0.6 })
  pen.shape(at(oval([0.117, 0.026], 0.064, 0.03, 0, 9)), { color: C.suit, width: 0.6 })
  const jacket = [
    [-0.205, 1.5], [-0.226, 1.44], [-0.216, 1.25], [-0.192, 1.05], [-0.186, 0.8], [-0.02, 0.765], [0, 0.835], [0.02, 0.765], [0.186, 0.8],
    [0.192, 1.05], [0.216, 1.25], [0.226, 1.44], [0.205, 1.5], [0.1, 1.535], [0.042, 1.55], [-0.042, 1.55], [-0.1, 1.535],
  ]
  pen.shape(at(jacket), { color: C.suit, width: 0.85, twice: true })
  pen.hatch(at(jacket), { angle: 1.15, gap: 2.4, opacity: 0.38 })
  pen.hatch(at([[-0.205, 1.5], [-0.226, 1.44], [-0.216, 1.25], [-0.192, 1.05], [-0.186, 0.8], [-0.1, 0.78], [-0.1, 1.2], [-0.12, 1.5]]), {
    angle: 2.05,
    gap: 2.6,
    opacity: 0.3,
  })
  pen.shape(at([[-0.043, 1.548], [0.043, 1.548], [0, 1.3]]), { color: C.gown, width: 0.55, smooth: false })
  pen.shape(at([[-0.013, 1.537], [0.013, 1.537], [0.02, 1.36], [0, 1.31], [-0.02, 1.36]]), { color: C.suit, width: 0.5, smooth: false })
  pen.line(at([[-0.046, 1.548], [-0.088, 1.44], [-0.062, 1.3], [0, 1.13]]), { width: 0.5, opacity: 0.55 })
  pen.line(at([[0.046, 1.548], [0.088, 1.44], [0.062, 1.3], [0, 1.13]]), { width: 0.5, opacity: 0.55 })
  pen.shape(at([[0.085, 1.395], [0.13, 1.4], [0.108, 1.375]]), { color: C.gown, width: 0.4, smooth: false })
  posy(pen, [0.07 + apart, 1.44], 0.026, { blooms: 2, leaves: 3, spread: [1.2, 2.6], tint: 0.6 })
  pen.shape(at([[-0.036, 1.6], [-0.04, 1.545], [0.04, 1.545], [0.036, 1.6]]), { color: C.skin, width: 0.6 })
  pen.shape(at(oval([0, 1.668], 0.086, 0.112, 0, 12)), { color: C.skin, width: 0.8 })
  pen.shape(at(oval([-0.088, 1.655], 0.014, 0.024, 0, 7)), { color: C.skin, width: 0.45 })
  pen.shape(at(oval([0.088, 1.655], 0.014, 0.024, 0, 7)), { color: C.skin, width: 0.45 })
  pen.shape(at([[-0.088, 1.66], [-0.09, 1.71], [-0.07, 1.735], [-0.07, 1.7], [-0.078, 1.66]]), { color: C.hair.dark, width: 0.5 })
  pen.shape(at([[0.088, 1.66], [0.09, 1.71], [0.07, 1.735], [0.07, 1.7], [0.078, 1.66]]), { color: C.hair.dark, width: 0.5 })
  // The fedora.
  const brim = [[-0.178, 1.752], [-0.11, 1.738], [0, 1.733], [0.11, 1.738], [0.178, 1.752], [0.11, 1.765], [0, 1.769], [-0.11, 1.765]]
  const crown = [[-0.106, 1.752], [-0.109, 1.8], [-0.096, 1.852], [-0.05, 1.868], [-0.008, 1.855], [0.04, 1.869], [0.09, 1.854], [0.106, 1.802], [0.104, 1.752]]
  pen.shape(at(crown), { color: C.hat, width: 0.75 })
  pen.hatch(at(crown), { angle: 1.3, gap: 2.4, opacity: 0.3 })
  pen.shape(at([[-0.107, 1.754], [0.105, 1.754], [0.106, 1.788], [-0.108, 1.788]]), { color: C.suit, width: 0.5, smooth: false })
  pen.shape(at(brim), { color: C.hat, width: 0.75 })
  // His arm down to her hand, his hand closing over hers.
  pen.shape(at(limb([-0.205, 1.475], [-0.292, 1.19], 0.05, 0.044)), { color: C.suit, width: 0.75 })
  pen.shape(at(limb([-0.292, 1.19], [-0.372, 0.958], 0.044, 0.036)), { color: C.suit, width: 0.75 })
  pen.hatch(at(limb([-0.205, 1.475], [-0.292, 1.19], 0.05, 0.044)), { angle: 1.2, gap: 2.4, opacity: 0.34 })
  pen.shape(at(limb([-0.364, 0.98], [-0.378, 0.945], 0.032, 0.03)), { color: C.gown, width: 0.5 })
  pen.shape(at(oval([-0.39, 0.918], 0.032, 0.04, -0.3, 9)), { color: C.skin, width: 0.65 })

  // His fist punched up into the air, pumping.
  pen.part({ id: 'fist', pivot: shift([[0.205, 1.475]], apart)[0], anim: 'pump', a: 9, p: 1.9 })
  pen.shape(at(limb([0.205, 1.475], [0.372, 1.665], 0.05, 0.044)), { color: C.suit, width: 0.75 })
  pen.hatch(at(limb([0.205, 1.475], [0.372, 1.665], 0.05, 0.044)), { angle: 0.9, gap: 2.4, opacity: 0.34 })
  pen.shape(at(limb([0.372, 1.665], [0.386, 1.9], 0.044, 0.038)), { color: C.suit, width: 0.75 })
  pen.hatch(at(limb([0.372, 1.665], [0.386, 1.9], 0.044, 0.038)), { angle: 1.4, gap: 2.4, opacity: 0.3 })
  pen.shape(at(limb([0.385, 1.885], [0.386, 1.915], 0.038, 0.036)), { color: C.gown, width: 0.5 })
  pen.shape(at([[0.35, 1.912], [0.352, 1.975], [0.39, 1.995], [0.424, 1.975], [0.426, 1.925], [0.4, 1.908]]), { color: C.skin, width: 0.65 })
  pen.line(at([[0.356, 1.958], [0.39, 1.962], [0.418, 1.955]]), { width: 0.4, opacity: 0.5 })
  pen.rest()
}

/* ── everyone else, from the front ───────────────────────────────────────── */

/* Elbows and hands for each pose, on the figure's left (our right); the other side mirrors them. */
export const POSES = {
  rest: { elbow: [0.205, 1.13], hand: [0.215, 0.87] },
  clap: { elbow: [0.215, 1.16], hand: [0.03, 1.29] },
  posy: { elbow: [0.19, 1.14], hand: [0.035, 1.04] },
  book: { elbow: [0.2, 1.17], hand: [0.065, 1.2] },
  phone: { elbow: [0.205, 1.21], hand: [0.045, 1.475] },
  hold: { elbow: [0.2, 1.12], hand: [0.09, 1.05] },
}

/* Hair, from the front, round a head at 0, 1.585 (taller heads are drawn as tall, and scaled). */
export const HAIR = {
  long: [
    [-0.088, 1.36], [-0.1, 1.46], [-0.096, 1.57], [-0.072, 1.655], [-0.018, 1.692], [0.042, 1.685], [0.084, 1.648], [0.1, 1.57], [0.104, 1.46],
    [0.092, 1.36], [0.07, 1.335], [0.066, 1.37], [0.074, 1.48], [0.07, 1.58], [0.035, 1.64], [-0.02, 1.645], [-0.062, 1.6], [-0.072, 1.5],
    [-0.066, 1.38], [-0.075, 1.335],
  ],
  curls: [
    [-0.104, 1.34], [-0.124, 1.42], [-0.116, 1.5], [-0.128, 1.575], [-0.1, 1.652], [-0.05, 1.7], [0.012, 1.712], [0.07, 1.696], [0.11, 1.652],
    [0.128, 1.575], [0.12, 1.495], [0.13, 1.41], [0.108, 1.34], [0.075, 1.32], [0.066, 1.37], [0.074, 1.48], [0.07, 1.58], [0.035, 1.64],
    [-0.02, 1.645], [-0.062, 1.6], [-0.072, 1.5], [-0.066, 1.37], [-0.08, 1.32],
  ],
  bob: [
    [-0.09, 1.48], [-0.096, 1.57], [-0.07, 1.655], [-0.015, 1.69], [0.045, 1.682], [0.088, 1.64], [0.098, 1.56], [0.094, 1.48], [0.07, 1.47],
    [0.066, 1.5], [0.07, 1.58], [0.03, 1.638], [-0.03, 1.636], [-0.066, 1.59], [-0.068, 1.5], [-0.07, 1.47],
  ],
  bun: [
    [-0.078, 1.53], [-0.083, 1.6], [-0.062, 1.665], [-0.03, 1.69], [-0.018, 1.716], [0.018, 1.73], [0.05, 1.712], [0.06, 1.68], [0.082, 1.62],
    [0.08, 1.53], [0.07, 1.545], [0.06, 1.6], [0.02, 1.632], [-0.03, 1.63], [-0.068, 1.585],
  ],
  short: [
    [-0.078, 1.585], [-0.082, 1.635], [-0.055, 1.682], [0.004, 1.694], [0.058, 1.682], [0.083, 1.635], [0.078, 1.585], [0.068, 1.615],
    [0.032, 1.64], [-0.03, 1.645], [-0.068, 1.615],
  ],
}

export const FEDORA = {
  brim: [[-0.17, 1.652], [-0.1, 1.64], [0, 1.636], [0.1, 1.64], [0.17, 1.652], [0.1, 1.664], [0, 1.668], [-0.1, 1.664]],
  crown: [[-0.098, 1.655], [-0.1, 1.7], [-0.088, 1.748], [-0.045, 1.763], [-0.008, 1.752], [0.038, 1.764], [0.084, 1.75], [0.098, 1.702], [0.096, 1.655]],
  band: [[-0.099, 1.657], [0.097, 1.657], [0.098, 1.688], [-0.1, 1.688]],
}

/** An arm from the shoulder to the hand: sleeved (`sleeve`: its colour) or bare; the forearm a moving part when clapping. */
function arm(pen, side, { root, elbow, hand, sleeve, clap, phase = 0 }) {
  const s = [root[0] * side, root[1]]
  const e = [elbow[0] * side, elbow[1]]
  const h = [hand[0] * side, hand[1]]
  const w = sleeve ? [0.04, 0.036, 0.032] : [0.03, 0.025, 0.019]
  pen.shape(limb(s, e, w[0], w[1]), { color: sleeve ?? C.skin, width: 0.6 })
  // Clapping comes in bursts, a few claps and a pause, each guest's own (`phase`: seconds before they begin).
  if (clap) pen.part({ id: `clap-${side}`, pivot: e, anim: 'clap', a: side < 0 ? -16 : 16, p: 3.6 + Math.abs(phase), pd: Math.abs(phase) * 3 })
  pen.shape(limb(e, h, w[1], w[2]), { color: sleeve ?? C.skin, width: 0.6 })
  const turn = Math.atan2(h[1] - e[1], h[0] - e[0])
  pen.shape(oval([h[0] + Math.cos(turn) * 0.02, h[1] + Math.sin(turn) * 0.02], 0.023, 0.033, turn - Math.PI / 2, 8), { color: C.skin, width: 0.5 })
  if (clap) pen.rest()
}

/**
 * Someone standing, seen from the front, in a `dress` (with its `hem`, long
 * or to the knee) or a `suit`, their hair in a `hair` style and colour, a
 * fedora if `hat`, and arms posed: hanging, clapping, holding a posy, a book or
 * a phone up to film. Drawn for someone 1.7 m tall: the pen is scaled to them.
 * `holding` draws what they carry (a posy, a book, a phone) after the arms.
 */
export function standing(pen, { dress = false, hem = 0.4, outfit, hair = 'short', hairColor = C.hair.brown, hat = false, pose = 'rest', clapPhase = 0, tie = C.suit }) {
  const head = dress ? [[0, 1.585], 0.072, 0.098] : [[0, 1.6], 0.077, 0.103]
  const root = dress ? [0.145, 1.395] : [0.172, 1.405]
  const { elbow, hand } = POSES[pose]
  const clap = pose === 'clap'
  if (dress) {
    const hemW = 0.17 + (0.92 - hem) * 0.16
    if (hem > 0.12) {
      for (const side of [-1, 1]) pen.shape([[0.035 * side, hem + 0.02], [0.03 * side, 0.08], [0.075 * side, 0.08], [0.08 * side, hem + 0.02]], { color: C.skin, width: 0.5, smooth: false })
    }
    const skin = [[-0.028, 1.505], [-0.03, 1.44], [-0.09, 1.43], [-0.152, 1.41], [-0.16, 1.36], [-0.12, 1.3], [0.12, 1.3], [0.16, 1.36], [0.152, 1.41], [0.09, 1.43], [0.03, 1.44], [0.028, 1.505]]
    pen.shape(skin, { color: C.skin, width: 0.6 })
    const gown = [
      [-0.094, 1.428], [-0.048, 1.37], [0, 1.318], [0.048, 1.37], [0.094, 1.428], [0.128, 1.41], [0.15, 1.33], [0.134, 1.2], [0.114, 1.06],
      [0.15, 0.92], [hemW * 0.75, (0.92 + hem) / 2], [hemW, hem], [0, hem - 0.015], [-hemW, hem], [-hemW * 0.75, (0.92 + hem) / 2],
      [-0.15, 0.92], [-0.114, 1.06], [-0.134, 1.2], [-0.15, 1.33], [-0.128, 1.41],
    ]
    pen.shape(gown, { color: outfit, width: 0.7 })
    pen.hatch([[-0.15, 1.33], [-0.114, 1.06], [-0.15, 0.92], [-hemW, hem], [-hemW * 0.45, hem], [-0.07, 0.95], [-0.08, 1.3]], { angle: 1.75, gap: 2.6, opacity: 0.3 })
    pen.line([[-0.112, 1.06], [0, 1.05], [0.112, 1.06]], { width: 0.4, opacity: 0.4 })
  } else {
    for (const leg of [
      [[-0.16, 0.93], [-0.156, 0.5], [-0.136, 0.07], [-0.056, 0.07], [-0.042, 0.5], [-0.008, 0.86]],
      [[0.008, 0.86], [0.042, 0.5], [0.056, 0.07], [0.136, 0.07], [0.156, 0.5], [0.16, 0.93]],
    ]) {
      pen.shape(leg, { color: outfit, width: 0.6, smooth: false })
    }
    pen.hatch([[-0.16, 0.93], [-0.156, 0.5], [-0.136, 0.07], [-0.056, 0.07], [-0.042, 0.5], [-0.008, 0.86]], { angle: 1.6, gap: 2.6, opacity: 0.3, smooth: false })
    const jacket = [
      [-0.19, 1.445], [-0.205, 1.39], [-0.19, 1.2], [-0.166, 1.05], [-0.166, 0.8], [-0.02, 0.775], [0, 0.84], [0.02, 0.775], [0.166, 0.8],
      [0.166, 1.05], [0.19, 1.2], [0.205, 1.39], [0.19, 1.445], [0.09, 1.47], [0.04, 1.478], [-0.04, 1.478], [-0.09, 1.47],
    ]
    pen.shape(jacket, { color: outfit, width: 0.7 })
    pen.hatch(jacket, { angle: 1.15, gap: 2.8, opacity: 0.26 })
    pen.shape([[-0.038, 1.476], [0.038, 1.476], [0, 1.27]], { color: C.gown, width: 0.5, smooth: false })
    pen.shape([[-0.012, 1.466], [0.012, 1.466], [0.017, 1.31], [0, 1.275], [-0.017, 1.31]], { color: tie, width: 0.45, smooth: false })
    pen.line([[-0.042, 1.476], [-0.082, 1.39], [-0.058, 1.28], [0, 1.12]], { width: 0.45, opacity: 0.5 })
    pen.line([[0.042, 1.476], [0.082, 1.39], [0.058, 1.28], [0, 1.12]], { width: 0.45, opacity: 0.5 })
  }
  const neck = dress ? [[-0.028, 1.52], [-0.03, 1.47], [0.03, 1.47], [0.028, 1.52]] : [[-0.034, 1.53], [-0.037, 1.47], [0.037, 1.47], [0.034, 1.53]]
  if (!dress) pen.shape(neck, { color: C.skin, width: 0.5 })
  pen.shape(oval(...head, 0, 11), { color: C.skin, width: 0.7 })
  const style = hair === 'none' ? null : shift(HAIR[hair], 0, head[0][1] - 1.585)
  if (style) {
    pen.shape(style, { color: hairColor, width: 0.6 })
    pen.hatch(style, { angle: 1.3, gap: 2.2, opacity: 0.34 })
  }
  if (hat) {
    pen.shape(FEDORA.crown, { color: C.hat, width: 0.65 })
    pen.shape(FEDORA.band, { color: C.suit, width: 0.45, smooth: false })
    pen.shape(FEDORA.brim, { color: C.hat, width: 0.65 })
  }
  for (const side of [1, -1]) arm(pen, side, { root, elbow, hand, sleeve: dress ? null : outfit, clap, phase: clapPhase })
}

/* ── looks ───────────────────────────────────────────────────────────────── */

/**
 * Who someone is, as plain data (weddingScene.js gives each figure its
 * `look`): how they stand or sit, what they wear and how, their hair, what
 * they hold. The drawing is made from it here; the 3D view models the same
 * person from it (scene3d/weddingPeople.js), so the two never disagree.
 * Colours are named as in `C` (`hairColor` as in `C.hair`).
 *
 *   standing     { dress, hem, outfit, hair, hairColor, hat, pose, clapPhase, tie, holding }, from the front
 *   seated       { outfit, hair, hairColor, narrow, sunhat, tilt, phase }, from behind
 *   celebrating  the bride and groom coming back down the aisle
 *   behind       { embrace }: the bride and groom from behind
 */
export function drawLook(pen, look) {
  if (look.kind === 'standing') {
    standing(pen, {
      dress: look.dress,
      hem: look.hem,
      outfit: C[look.outfit],
      hair: look.hair,
      hairColor: C.hair[look.hairColor],
      hat: look.hat,
      pose: look.pose,
      clapPhase: look.clapPhase,
      tie: C[look.tie],
    })
    if (look.holding) HELD[look.holding](pen)
  } else if (look.kind === 'seated') {
    seated(pen, { outfit: C[look.outfit], hair: look.hair, hairColor: C.hair[look.hairColor], narrow: look.narrow, sunhat: look.sunhat, tilt: look.tilt, phase: look.phase })
  } else if (look.kind === 'celebrating') celebratingCouple(pen)
  else if (look.kind === 'behind') coupleFromBehind(pen, { embrace: look.embrace })
}

/** A standing look, its defaults filled in as `standing` has them. */
export const standingLook = (look) => ({ kind: 'standing', dress: false, hem: 0.4, hair: 'short', hairColor: 'brown', hat: false, pose: 'rest', clapPhase: 0, tie: 'suit', ...look })

/** A posy held at the waist in both hands (bridesmaids). */
export function heldPosy(pen) {
  posy(pen, [0, 1.07], 0.075, { blooms: 6, leaves: 8, tint: 0.45 })
}

/** A small book held open at the chest (the officiant). */
export function heldBook(pen) {
  pen.shape([[-0.09, 1.16], [0.09, 1.16], [0.085, 1.27], [0, 1.255], [-0.085, 1.27]], { color: C.burgundy, width: 0.55, smooth: false })
  pen.line([[0, 1.255], [0, 1.16]], { width: 0.4, opacity: 0.5 })
}

/** A phone held up to film, its back to us. */
export function heldPhone(pen) {
  pen.shape([[-0.045, 1.43], [0.045, 1.43], [0.045, 1.6], [-0.045, 1.6]], { color: C.phone, width: 0.55, smooth: false })
  pen.shape(oval([-0.025, 1.575], 0.011, 0.011, 0, 7), { color: C.ink, width: 0.3 })
}

/** A toddler on the hip (our right), waving a hand over the crowd. */
export function toddler(pen) {
  pen.shape([[0.13, 1.06], [0.14, 0.9], [0.19, 0.86], [0.2, 0.98], [0.27, 0.86], [0.31, 0.9], [0.3, 1.06]], { color: C.dusty, width: 0.55 })
  const body = [[0.12, 1.06], [0.13, 1.22], [0.17, 1.28], [0.27, 1.28], [0.31, 1.22], [0.31, 1.06]]
  pen.shape(body, { color: C.cream, width: 0.6 })
  pen.shape(oval([0.218, 1.355], 0.066, 0.072, 0, 10), { color: C.skin, width: 0.6 })
  pen.shape([[0.152, 1.37], [0.165, 1.41], [0.21, 1.432], [0.262, 1.418], [0.284, 1.375], [0.262, 1.395], [0.21, 1.4], [0.17, 1.39]], { color: C.hair.blond, width: 0.45 })
  pen.part({ id: 'wave', pivot: [0.29, 1.25], anim: 'wave', a: 14, p: 1.3 })
  pen.shape(limb([0.29, 1.25], [0.37, 1.36], 0.022, 0.018), { color: C.cream, width: 0.5 })
  pen.shape(limb([0.37, 1.36], [0.39, 1.45], 0.017, 0.014), { color: C.skin, width: 0.5 })
  pen.shape(oval([0.392, 1.47], 0.018, 0.022, 0, 7), { color: C.skin, width: 0.45 })
  pen.rest()
}

/** What someone may hold, drawn after their arms. */
const HELD = { posy: heldPosy, book: heldBook, phone: heldPhone, toddler }

/* ── seen from behind ────────────────────────────────────────────────────── */

export const BACK_HAIR = {
  short: [[-0.078, 1.21], [-0.082, 1.27], [-0.06, 1.322], [0, 1.344], [0.06, 1.322], [0.082, 1.27], [0.078, 1.21], [0.06, 1.17], [0, 1.162], [-0.06, 1.17]],
  long: [[-0.09, 0.99], [-0.1, 1.12], [-0.092, 1.25], [-0.065, 1.32], [0, 1.346], [0.065, 1.32], [0.092, 1.25], [0.1, 1.12], [0.09, 0.99], [0, 0.97]],
  bun: [[-0.076, 1.2], [-0.08, 1.27], [-0.058, 1.322], [0, 1.344], [0.058, 1.322], [0.08, 1.27], [0.076, 1.2], [0.05, 1.17], [0, 1.164], [-0.05, 1.17]],
  bob: [[-0.088, 1.13], [-0.094, 1.24], [-0.07, 1.318], [0, 1.346], [0.07, 1.318], [0.094, 1.24], [0.088, 1.13], [0, 1.12]],
}

/**
 * A guest seated, seen from behind: the back of the head and the shoulders
 * above the chair (the chair, nearer, is drawn over the rest). A `tilt` turns
 * the head now and then, as people do when they lean to say something.
 */
export function seated(pen, { outfit, hair = 'short', hairColor = C.hair.brown, narrow = false, sunhat = false, tilt = 0, phase = 0 }) {
  const w = narrow ? 0.86 : 1
  const back = [[-0.19, 0.72], [-0.2, 0.95], [-0.186, 1.04], [-0.12, 1.07], [-0.04, 1.1], [0.04, 1.1], [0.12, 1.07], [0.186, 1.04], [0.2, 0.95], [0.19, 0.72]].map(([x, h]) => [x * w, h])
  pen.shape(back, { color: outfit, width: 0.6 })
  pen.hatch(back, { angle: 1.2, gap: 2.4, opacity: 0.26 })
  if (tilt) pen.part({ id: 'head', pivot: [0, 1.1], anim: 'tilt', a: tilt, p: 7, pd: phase })
  pen.shape([[-0.03, 1.09], [-0.03, 1.17], [0.03, 1.17], [0.03, 1.09]], { color: C.skin, width: 0.45 })
  pen.shape(oval([0, 1.24], 0.074, 0.098, 0, 10), { color: C.skin, width: 0.6 })
  pen.shape(BACK_HAIR[hair], { color: hairColor, width: 0.6 })
  pen.hatch(BACK_HAIR[hair], { angle: 1.45, gap: 2, opacity: 0.36 })
  if (hair === 'bun') pen.shape(oval([0, 1.255], 0.038, 0.034, 0, 9), { color: hairColor, width: 0.5 })
  if (sunhat) {
    pen.shape(oval([0, 1.3], 0.165, 0.032, 0, 12), { color: C.cream, width: 0.55 })
    pen.shape([[-0.075, 1.31], [-0.074, 1.36], [-0.04, 1.39], [0.04, 1.39], [0.074, 1.36], [0.075, 1.31]], { color: C.cream, width: 0.55 })
    pen.shape([[-0.076, 1.312], [0.076, 1.312], [0.075, 1.33], [-0.075, 1.33]], { color: C.blush, width: 0.4, smooth: false })
  }
  if (tilt) pen.rest()
}

/**
 * The bride and groom from behind, at the arbour: in `vows` they stand a step
 * apart holding hands, leaning in now and then for a kiss; in `embrace` they
 * stand close, his arm round her waist and her head on his shoulder, swaying
 * slowly, the evening breeze lifting her veil. She is at the origin, he
 * `apart` metres to her right (our right).
 */
export function coupleFromBehind(pen, { embrace = false, apart = embrace ? 0.4 : 0.56 }) {
  const start = pen.time
  const at = (points) => shift(points, apart)
  const lean = embrace ? null : { anim: 'lean', p: 9 }

  // Him (behind her in the picture, so drawn first): trousers, the back of his jacket, his head and fedora.
  for (const leg of [
    [[-0.15, 0.93], [-0.15, 0.5], [-0.13, 0.05], [-0.05, 0.05], [-0.04, 0.5], [-0.006, 0.86]],
    [[0.006, 0.86], [0.04, 0.5], [0.05, 0.05], [0.13, 0.05], [0.15, 0.5], [0.15, 0.93]],
  ]) {
    pen.shape(at(leg), { color: C.suit, width: 0.6, smooth: false })
  }
  if (lean) pen.part({ id: 'him', pivot: at([[0, 0.95]])[0], ...lean, a: -3.2 })
  const jacket = [[-0.19, 1.45], [-0.205, 1.38], [-0.19, 1.2], [-0.17, 1.04], [-0.17, 0.78], [0.17, 0.78], [0.17, 1.04], [0.19, 1.2], [0.205, 1.38], [0.19, 1.45], [0.08, 1.48], [-0.08, 1.48]]
  pen.shape(at(jacket), { color: C.suit, width: 0.65, twice: true })
  pen.hatch(at(jacket), { angle: 1.2, gap: 2.2, opacity: 0.36 })
  pen.line(at([[0, 1.46], [0, 0.95]]), { width: 0.4, opacity: 0.4 })
  pen.shape(at(limb([0.17, 1.41], [0.2, 1.12], 0.04, 0.036)), { color: C.suit, width: 0.55 })
  pen.shape(at(limb([0.2, 1.12], [0.21, 0.88], 0.036, 0.032)), { color: C.suit, width: 0.55 })
  pen.shape(at(oval([0.212, 0.85], 0.024, 0.034, 0, 8)), { color: C.skin, width: 0.5 })
  pen.shape(at([[-0.034, 1.47], [-0.036, 1.55], [0.036, 1.55], [0.034, 1.47]]), { color: C.skin, width: 0.45 })
  pen.shape(at(oval([embrace ? -0.012 : -0.008, 1.62], 0.078, 0.104, 0, 11)), { color: C.skin, width: 0.6 })
  pen.shape(at(shift(BACK_HAIR.short, embrace ? -0.012 : -0.008, 0.38)), { color: C.hair.dark, width: 0.55 })
  pen.shape(at(shift(FEDORA.crown, -0.01, 0.02)), { color: C.hat, width: 0.6 })
  pen.shape(at(shift(FEDORA.brim, -0.01, 0.02)), { color: C.hat, width: 0.6 })
  if (lean) {
    // His hand reaching for hers, leaning with him.
    pen.shape(at(limb([-0.17, 1.41], [-0.21, 1.12], 0.04, 0.036)), { color: C.suit, width: 0.55 })
    pen.shape(at(limb([-0.21, 1.12], [-0.26, 0.98], 0.036, 0.032)), { color: C.suit, width: 0.55 })
    pen.rest()
  }

  // Her: the long skirt and its train spread on the grass towards us, the bodice, her bare shoulders, her hair up.
  pen.seek(start + 0.5)
  const skirt = [[-0.115, 1.03], [-0.17, 0.7], [-0.27, 0.3], [-0.38, 0.02], [-0.46, -0.07], [0, -0.09], [0.4, -0.06], [0.34, 0.06], [0.25, 0.32], [0.17, 0.7], [0.115, 1.03]]
  pen.shape(skirt, { color: C.gown, width: 0.65, twice: true })
  pen.line([[0, 1.0], [0.02, 0.5], [0.04, -0.06]], { width: 0.4, opacity: 0.35 })
  pen.line([[-0.06, 0.95], [-0.16, 0.4], [-0.27, -0.05]], { width: 0.4, opacity: 0.3 })
  if (lean) pen.part({ id: 'her', pivot: [0, 1.0], ...lean, a: 3.2 })
  pen.shape([[-0.032, 1.4], [-0.1, 1.38], [-0.16, 1.35], [-0.165, 1.28], [0.165, 1.28], [0.16, 1.35], [0.1, 1.38], [0.032, 1.4], [0.03, 1.46], [-0.03, 1.46]], { color: C.skin, width: 0.5 })
  const bodice = [[-0.15, 1.3], [-0.135, 1.16], [-0.115, 1.03], [0.115, 1.03], [0.135, 1.16], [0.15, 1.3], [0.05, 1.27], [-0.05, 1.27]]
  pen.shape(bodice, { color: C.gown, width: 0.6 })
  pen.line([[0, 1.27], [0, 1.04]], { width: 0.35, opacity: 0.4 })
  for (let h = 1.24; h > 1.05; h -= 0.04) pen.line([[-0.006, h], [0.006, h]], { width: 0.55, opacity: 0.45, keep: 0.1 })
  if (!embrace) {
    pen.shape(limb([-0.15, 1.33], [-0.19, 1.12], 0.028, 0.024), { color: C.skin, width: 0.5 })
    pen.shape(limb([-0.19, 1.12], [-0.2, 0.9], 0.024, 0.019), { color: C.skin, width: 0.5 })
  }
  pen.shape(limb([0.15, 1.33], [0.2, 1.13], 0.028, 0.024), { color: C.skin, width: 0.5 })
  pen.shape(limb([0.2, 1.13], embrace ? [0.3, 1.08] : [0.3, 0.96], 0.024, 0.019), { color: C.skin, width: 0.5 })
  const headX = embrace ? 0.05 : 0.01
  pen.shape(oval([headX, 1.54], 0.073, 0.098, embrace ? -0.32 : 0, 11), { color: C.skin, width: 0.55 })
  pen.shape(shift(BACK_HAIR.bun, headX, 0.3), { color: C.hair.brown, width: 0.55 })
  pen.shape(oval([headX, 1.53], 0.04, 0.036, 0, 9), { color: C.hair.brown, width: 0.5 })
  if (lean) pen.rest()

  // Their hands joined between them (vows), or his arm round her waist (embrace).
  if (embrace) {
    pen.shape(at(limb([-0.17, 1.41], [-0.24, 1.17], 0.04, 0.036)), { color: C.suit, width: 0.55 })
    pen.shape(at(limb([-0.24, 1.17], [-0.48, 1.08], 0.036, 0.032)), { color: C.suit, width: 0.55 })
    pen.shape(at(oval([-0.5, 1.08], 0.03, 0.022, 0, 8)), { color: C.skin, width: 0.45 })
  } else {
    pen.shape(oval([0.31, 0.955], 0.03, 0.026, 0, 8), { color: C.skin, width: 0.45 })
  }

  // The veil, from her hair to the grass, over her back; the breeze lifts it.
  pen.part({ id: 'veil', pivot: [headX, 1.56], anim: 'flutter', a: embrace ? 3.2 : 1.6, p: embrace ? 4.4 : 5.6 })
  const veil = embrace
    ? [[headX - 0.04, 1.57], [-0.12, 1.4], [-0.24, 1.0], [-0.36, 0.5], [-0.5, 0.06], [-0.62, -0.05], [-0.2, -0.08], [0.2, -0.06], [0.2, 0.4], [0.17, 1.0], [0.12, 1.4], [headX + 0.04, 1.57]]
    : [[headX - 0.04, 1.57], [-0.15, 1.38], [-0.22, 1.0], [-0.3, 0.45], [-0.4, -0.06], [0, -0.09], [0.38, -0.05], [0.26, 0.45], [0.2, 1.0], [0.15, 1.38], [headX + 0.04, 1.57]]
  pen.fill(veil, C.veil, { opacity: 0.5 })
  pen.line(veil, { closed: true, width: 0.5, opacity: 0.38 })
  pen.line([[headX, 1.5], [-0.05, 1.0], [-0.12, 0.4], [-0.16, -0.06]], { width: 0.35, opacity: 0.22 })
  pen.rest()
}

