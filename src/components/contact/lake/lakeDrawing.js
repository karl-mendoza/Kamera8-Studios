import { lineWeight } from '../../sketch/pencil'
import { NEAR_SHORE } from '../sketch/contactScene'
import { add, afloat, BOARD_HULL, FRAME, KAYAK_HULL, mix, WATERLINE } from './paddling'

const { scale, slope } = FRAME
const project = ([x, y, z]) => [FRAME.x + x * scale, FRAME.y + (z * slope - y * WATERLINE) * scale]

// Read the sketch's colour tokens once at a change of theme, never during a stroke.
export function pencilFor(canvas, dark) {
  const css = getComputedStyle(canvas)
  const colour = (token) => css.getPropertyValue('--' + token).trim()
  return {
    ink: colour('sk-ink'), shadow: colour('sk-dark'), light: colour('sk-pale'), glint: colour('ct-glint'),
    water: colour('sk-ripple'), skin: colour('ct-skin'), hair: colour('ct-hair'), suit: colour('ct-jacket'),
    blade: dark ? '#c8a476' : '#aa7146', kayak: dark ? '#c78165' : '#c36a47', board: dark ? '#78acac' : '#4b898b',
    vests: dark ? ['#bd955b', '#bc7667', '#a57a61'] : ['#d9a04e', '#b95640', '#ce764e'],
  }
}

export function drawLake(ctx, frame, pencil, width, reveal, drawPedalBoat) {
  const k = lineWeight(width)
  const ink = pencil.ink
  ctx.clearRect(0, FRAME.top, FRAME.width, FRAME.bottom - FRAME.top)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0, FRAME.top)
  ctx.lineTo(0, FRAME.bottom)
  for (const point of NEAR_SHORE) ctx.lineTo(...point)
  ctx.lineTo(FRAME.width + 80, FRAME.top)
  ctx.clip()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  let wash = 1
  function paint(fill, stroke, weight, opacity) {
    ctx.globalAlpha = opacity * wash
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = weight * k
      ctx.stroke()
    }
  }

  function path(points, fill, stroke = ink, weight = 0.65, opacity = 1) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
    if (fill) ctx.closePath()
    paint(fill, stroke, weight, opacity)
  }

  function oval([x, y], rx, ry, fill, stroke = null, opacity = 1) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    paint(fill, stroke, 0.56, opacity)
  }

  // A tapered outline with a fine lit edge along the cloth or skin.
  function limb(a, b, r, s, fill, highlight = true) {
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
    const nx = -Math.sin(angle)
    const ny = Math.cos(angle)
    const edge = (p, d) => [p[0] + nx * d, p[1] + ny * d]
    ctx.beginPath()
    ctx.arc(...a, r, angle + Math.PI / 2, angle + Math.PI * 1.5)
    ctx.arc(...b, s, angle - Math.PI / 2, angle + Math.PI / 2)
    ctx.closePath()
    paint(fill, pencil.shadow, 0.44, 1)
    if (highlight) path([edge(a, r * 0.62), edge(b, s * 0.6)], null, pencil.light, 0.42, 0.42)
  }

  for (const boat of frame.boats) {
    for (const trail of boat.wake) {
      const points = trail.map(project)
      for (let i = 0; i < 16; i += 4) {
        const part = points.slice(i, i + 4)
        const fade = 1 - i / 18
        path(part, null, pencil.water, 0.85, 0.56 * fade)
        path(part.map(([x, y]) => [x, y - 1.2]), null, pencil.glint, 1, 0.8 * fade)
      }
    }
  }
  for (const { x, z, radius, strength } of frame.rings) {
    const centre = project([x, 0, z])
    for (const size of [1, 0.65]) {
      const r = scale * radius * size
      oval(centre, r, r * slope, null, pencil.water, 0.8 * strength)
      path([[centre[0] - r * 0.6, centre[1] + r * slope], [centre[0] + r * 0.63, centre[1] + r * slope]], null, pencil.glint, 0.9, strength)
    }
  }

  for (const boat of [...frame.boats].sort((a, b) => a.z - b.z)) {
    const { board, yaw, people } = boat
    const p = (point) => project(afloat(boat, point))
    if (boat.pedalPhase !== undefined) {
      drawPedalBoat(boat, p, pencil, { path, oval, limb })
      continue
    }
    const hull = board ? BOARD_HULL : KAYAK_HULL
    const side = Math.cos(yaw) >= 0 ? 1 : -1
    const body = board ? pencil.board : pencil.kayak
    const edge = (which, field) => hull.map(({ x, width, [field]: height }) => p([x, height, which * width]))
    const rail = edge(side, 'rail')
    const back = edge(-side, 'rail')
    const top = edge(0, 'deck')
    const line = hull.map(({ x, width, keel }) => p([x, Math.max(keel, -0.014), width * 0.7 * side]))

    // Broken, wavering strokes of reflected colour under the hull and jackets.
    for (let i = 0; i < 5; i++) {
      const tremor = 2.1 * Math.sin(i * 3 + frame.t * 2.6)
      const reflected = line.slice(i + 2, 31 - i).map(([x, y], j) => [x + tremor, y + i * 1.45 + 0.8 * Math.sin(j + frame.t * 2.3)])
      path(reflected, null, i % 2 ? body : pencil.water, 1.3, (5 - i) * 0.11)
    }
    for (const person of people) {
      const [x, y] = p([person.hips[0], 0, 0])
      const depth = board ? 15 : 8
      for (let i = 1; i <= depth; i++) {
        const u = x + 2 * Math.sin(frame.t * 2 + i * 18)
        const length = 3.5 + 3 * Math.sin(i * 13 + frame.t)
        path([[u - length, y + i * 3], [u + length, y + i * 3]], null, i < depth * 0.55 ? ink : body, 1.4, (1 - i / depth) * 0.31)
      }
    }

    // Ink the gunwales first, then lay down the wash and short hatch marks.
    if (reveal < 1) ctx.setLineDash([0.01 + 188 * reveal, 500])
    path(rail, null, ink, 0.83)
    path(top, null, ink, 0.7)
    ctx.setLineDash([])
    wash = Math.max(0, Math.min(1, (reveal - 0.32) / 0.68))
    path([...back, ...top.slice().reverse()], board ? pencil.light : body)
    path([...top, ...rail.slice().reverse()], board ? pencil.light : body)
    path([...rail, ...line.slice().reverse()], body, ink, 0.76)
    path(rail.slice(1, -1), null, pencil.light, 0.73, 0.88)
    for (let j = 3; j < 30; j += 2) {
      path([rail[j], line[j - 1]], null, pencil.shadow, 0.45, 0.44)
    }
    path(top.slice(2, 9), null, pencil.light, 0.83, 0.82)
    if (board) path(top.slice(9, 22), null, pencil.suit, 1.85, 0.84)
    const ordered = people.slice().sort((a, b) => Math.sin(yaw) * (a.hips[0] - b.hips[0]))
    for (const { hips, chest, arms, legs, ends, head, look, index } of ordered) {
      const vest = pencil.vests[board ? 2 : index]
      const armOrder = side > 0 ? [0, 1] : [1, 0]
      if (board) {
        for (const i of armOrder) {
          const { hip, knee, ankle } = legs[i]
          limb(p(hip), p(knee), 2.8, 1.95, pencil.suit)
          limb(p(knee), p(ankle), 1.96, 1.15, pencil.suit)
          limb(p(ankle), p(add(ankle, [0.16, -0.03, 0])), 1.47, 1.08, pencil.shadow)
        }
      } else {
        const seat = hips[0]
        limb(p([seat - 0.24, 0.2, 0]), p([seat + 0.44, 0.2, 0]), 1.75, 1.35, pencil.suit)
      }
      function arm(i) {
        const { shoulder, elbow, hand } = arms[i]
        limb(p(shoulder), p(elbow), 2.27, 1.56, pencil.suit)
        limb(p(elbow), p(hand), 1.63, 1.06, pencil.skin)
        oval(p(hand), 1.48, 1.55, pencil.skin, pencil.shadow)
      }
      // Split the shaft at its middle so the far blade can pass behind
      // the rider's shoulder and face, even mid-turn.
      const centre = mix(ends[0], ends[1], 0.5)
      function paddle(near) {
        for (const i of board ? [0] : [0, 1]) {
          const depth = afloat(boat, mix(centre, ends[i], 0.55))[2]
          if ((depth > afloat(boat, hips)[2]) !== near) continue
          const tip = p([ends[i][0], Math.max(0, ends[i][1]), ends[i][2]])
          const root = p(mix(ends[i], ends[1 - i], 0.21))
          path([p(board ? ends[1] : centre), tip], null, pencil.shadow, 1.18)
          limb(root, tip, 0.88, board ? 2.65 : 2.1, pencil.blade)
        }
      }
      paddle(false)
      arm(armOrder[0])
      const waist = p(hips)
      const neck = p(chest)
      limb(waist, neck, 4.05, 5.03, pencil.suit)
      limb(p(mix(hips, chest, 0.36)), neck, 4.6, 5.25, vest)
      for (const level of [0.35, 0.56, 0.76]) {
        const [x, y] = p(mix(hips, chest, level))
        path([[x - 4.5, y - 0.35], [x, y + 0.55], [x + 4.6, y]], null, pencil.shadow, 0.63, 0.8)
      }
      const [hx, hy] = p(head)
      const face = Math.cos(yaw + look)
      const hair = board || index === 1
      oval([hx, hy], 3.15, 3.9, pencil.skin, pencil.shadow)
      oval([hx - face * 1.32, hy - 0.7], 2.65, 3.45, pencil.hair)
      if (hair) oval([hx - face * 3, hy + 0.4], 1.88, 2.5, pencil.hair)
      oval([hx, hy - 2.46], 3.52, 2.02, hair ? pencil.suit : pencil.blade, pencil.shadow)
      path([[hx, hy - 1.48], [hx + 5.36 * face, hy - 1.27]], null, pencil.shadow, 1.12)
      oval([hx + 2.18 * face, hy - 0.3], 0.46, 0.5, pencil.shadow)
      path([[hx + 1.3 * face, hy + 1.44], [hx + 2.27 * face, hy + 1.75]], null, pencil.shadow, 0.42)

      paddle(true)
      arm(armOrder[1])
    }
    wash = 1
    path(line.slice(3, -3), null, pencil.water, 0.85, 0.85)
    path(line.slice(24, 31), null, pencil.glint, 1.3, 0.98)
  }
  for (const drop of frame.spray) oval(project(drop), 0.68, 0.87, pencil.glint, pencil.water)
  ctx.restore()
}
