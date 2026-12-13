// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createEagle } from './banffEagle'
import { createPerch, perchedStill } from './banffPerch'
import { createRiver } from './banffRiver'

/** The same random numbers every time, from a seed (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Where the letter T of ABOUT is, and what is in view, at some sizes of screen. */
const PAGES = [
  ['desktop', { spot: { x: 420, y: 221, cap: 126 }, screen: { left: 0, top: 88, right: 1440, bottom: 900 } }],
  ['tablet', { spot: { x: 233, y: 206, cap: 67 }, screen: { left: 0, top: 88, right: 768, bottom: 1024 } }],
  ['phone', { spot: { x: 130, y: 168, cap: 38 }, screen: { left: 0, top: 88, right: 390, bottom: 844 } }],
]
/** On the same pages, where the drawing is and the page's text, as banffPage.js measures them. */
const LAID_OUT = {
  desktop: { drawing: { left: 0, top: 351, scale: 0.6 }, text: { left: 56, top: 379, right: 632, bottom: 827 } },
  tablet: { drawing: { left: -206, top: 322, scale: 0.473 }, text: { left: 31, top: 890, right: 703, bottom: 1340 } },
  phone: { drawing: { left: -194, top: 232, scale: 0.312 }, text: { left: 20, top: 607, right: 370, bottom: 1231 } },
}

/** Every point of the outlines it is drawn with. */
const pointsOf = (parts) => parts.flatMap(({ d }) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]))
const across = (parts) => pointsOf(parts).map(([x]) => x)
const boxOf = (parts) => {
  const points = pointsOf(parts)
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}
const STANDING = ['PERCHED', 'PREPARING']
const ON_THE_LETTER = ['PERCHED', 'OBSERVING', 'TARGETING', 'PREPARING']
const HUNT = ['ARRIVING', 'PERCHED', 'OBSERVING', 'TARGETING', 'PREPARING', 'TAKEOFF', 'DIVING', 'FISH_CAPTURE', 'WATER_TAKEOFF', 'FLYING_AWAY']

/** A whole visit at 60 frames a second: what each frame drew, and how the eagle held itself. */
function visit(page, seed = 1) {
  const perch = createPerch(seeded(seed))
  expect(perch.begin(page)).toBe(true)
  const frames = []
  while (!perch.done && frames.length < 60 * 40) {
    perch.update(1 / 60, page)
    const { mode, tuck, headTurn, lifted } = perch.look()
    frames.push({ mode, tuck, headTurn, lifted, standing: perch.standing, parts: perch.parts, soles: perch.parts.soles })
  }
  expect(perch.done).toBe(true)
  expect(perch.visible).toBe(false)
  return frames
}

describe.each(PAGES)('the eagle on the page: %s', (_, page) => {
  const frames = visit(page)

  it('comes in from the left, lands, gets ready and leaves past the right edge', () => {
    expect([...new Set(frames.map(({ mode }) => mode))]).toEqual(['ARRIVING', 'PERCHED', 'PREPARING', 'TAKEOFF', 'FLYING_AWAY'])
    expect(Math.max(...across(frames[0].parts))).toBeLessThan(page.screen.left)
    expect(Math.min(...across(frames.at(-1).parts))).toBeGreaterThan(page.screen.right)
    expect(JSON.stringify(frames.map(({ parts }) => parts))).not.toMatch(/NaN|Infinity|null/)
  })

  it('keeps its feet on the letter for as long as it stands there', () => {
    const standing = frames.filter(({ mode }) => STANDING.includes(mode))
    expect(standing.length).toBeGreaterThan(60 * 4)
    for (const { soles } of standing) {
      expect(soles).toHaveLength(2)
      for (const [x, y] of soles) {
        expect(Math.abs(y - page.spot.y)).toBeLessThan(0.5)
        expect(Math.abs(x - page.spot.x)).toBeLessThan(page.spot.cap * 0.2)
      }
    }
  })

  it('folds its wings, looks both ways, calmly, and opens its wings to go', () => {
    const resting = frames.filter(({ mode, tuck }) => mode === 'PERCHED' && tuck > 0.85)
    expect(resting.length).toBeGreaterThan(60 * 2.5)
    // We see it from its left: a turn that way is toward the left of the page. Not far round over its shoulder.
    const turns = resting.map(({ headTurn }) => headTurn)
    expect(Math.max(...turns)).toBeGreaterThan(60)
    expect(Math.max(...turns)).toBeLessThan(90)
    expect(Math.min(...turns)).toBeLessThan(-15)
    expect(frames.find(({ mode }) => mode === 'TAKEOFF').tuck).toBeLessThan(0.05)
  })
})

describe('where the eagle lands', () => {
  const [, desktop] = PAGES[0]

  it('stays away while the title is out of view, or there is no room over it', () => {
    const at = (y) => createPerch(seeded(1)).begin({ ...desktop, spot: { ...desktop.spot, y } })
    expect(at(-40)).toBe(false)
    expect(at(desktop.screen.top + 20)).toBe(false)
    expect(at(desktop.screen.bottom + 10)).toBe(false)
    expect(at(desktop.spot.y)).toBe(true)
  })

  it('follows the letter when the page is laid out anew', () => {
    const perch = createPerch(seeded(1))
    perch.begin(desktop)
    while (perch.look().mode !== 'PERCHED' || perch.look().since < 2) perch.update(1 / 60, desktop)
    const [, phone] = PAGES[2]
    perch.update(1 / 60, phone)
    for (const [, y] of perch.parts.soles) expect(Math.abs(y - phone.spot.y)).toBeLessThan(0.5)
  })

  it('stands there quite still when motion is reduced', () => {
    const still = perchedStill(desktop)
    expect(still).toMatchObject({ visible: true, standing: 1 })
    for (const [, y] of still.parts.soles) expect(Math.abs(y - desktop.spot.y)).toBeLessThan(0.5)
    expect(perchedStill({ ...desktop, spot: { ...desktop.spot, y: desktop.screen.top + 20 } })).toBeNull()
  })
})

/**
 * A visit to a page with the river on it, frame by frame at 30 a second: the
 * river goes on before and after, as it does on the page. What each frame
 * showed is checked as it comes (`each`); returns the modes in turn, and when.
 */
function fishing(page, { seed = 1, each = () => {}, river = createRiver(seeded(seed + 100)) } = {}) {
  const dt = 1 / 30
  const still = { x: 0, y: 0 }
  const tick = () => {
    river.settle(dt, page.drawing, page.screen, still)
    river.update(dt)
  }
  for (let i = 0; i < 60; i += 1) tick()
  const perch = createPerch(seeded(seed))
  expect(perch.begin(page, river)).toBe(true)
  const modes = []
  let time = 0
  while (!perch.done && time < 60) {
    tick()
    perch.update(dt, page, river)
    time += dt
    const state = perch.look()
    if (modes.at(-1)?.mode !== state.mode) modes.push({ mode: state.mode, at: time })
    each({ perch, river, state, time })
  }
  expect(perch.done).toBe(true)
  return { modes, river, time, tick }
}

describe.each(PAGES)('the eagle fishing: %s', (name, view) => {
  const page = { ...view, ...LAID_OUT[name] }
  let held = 0
  let carried = 0
  let looseFeet = 0
  let overText = 0
  let broken = 0
  let struck = null
  let lowest = Infinity
  const raised = []
  // Its head and neck from the moment it sees the trout until it springs: how far down it looks, and how often its neck turns back on itself.
  let deepest = 0
  let neckTurns = 0
  let neckWay = 0
  let neckWas = null
  const { modes, river, tick } = fishing(page, {
    each: ({ perch, river: water, state, time }) => {
      if (['OBSERVING', 'TARGETING', 'PREPARING'].includes(state.mode)) {
        deepest = Math.min(deepest, state.headTip)
        if (state.mode === 'TARGETING' && neckWas !== null && Math.abs(state.neck - neckWas) > 1e-4) {
          const way = Math.sign(state.neck - neckWas)
          if (neckWay && way !== neckWay) neckTurns += 1
          neckWay = way
        }
        neckWas = state.neck
      }
      if (ON_THE_LETTER.includes(state.mode) && (state.mode !== 'PERCHED' || state.since > 0.3)) {
        for (const [x, y] of perch.parts.soles) if (Math.abs(y - page.spot.y) > 0.5 || Math.abs(x - page.spot.x) > page.spot.cap * 0.2) looseFeet += 1
      }
      if (state.aloft !== null) {
        const box = boxOf(perch.parts)
        const { text } = page
        if (box.right > text.left && box.left < text.right && box.bottom > text.top && box.top < text.bottom) overText += 1
      }
      if (perch.held) {
        held += 1
        // The trout hangs from its talons: its back is where its feet are.
        const [fx, fy] = state.feetAt
        const nearest = Math.min(...pointsOf([{ d: perch.held.parts.body }]).map(([x, y]) => Math.hypot(x - fx, y - fy)))
        if (nearest < perch.held.size * 0.08) carried += 1
      }
      if (state.mode === 'FISH_CAPTURE' && struck === null) struck = { time, spray: 0, rings: 0 }
      // Water thrown up at once, and rings widening one after another.
      if (struck && time - struck.time < 0.3) struck.spray = Math.max(struck.spray, water.water.spray.filter(({ sheet }) => sheet).length)
      if (struck && time - struck.time < 1) struck.rings = Math.max(struck.rings, water.water.rings.filter(({ opacity }) => opacity > 0).length)
      lowest = Math.min(lowest, water.raised)
      raised.push(water.raised)
      if (/NaN|Infinity/.test(JSON.stringify([perch.parts, perch.held?.parts ?? null, water.water.spray, water.water.rings, water.water.mirror]))) broken += 1
    },
  })

  it('sees a trout from the letter, drops on it, catches it and carries it off', () => {
    expect(modes.map(({ mode }) => mode)).toEqual(HUNT)
    expect(broken).toBe(0)
  })

  it('hunts soon after it has landed and looked along the river, and takes its trout without dawdling', () => {
    const landed = modes.find(({ mode }) => mode === 'PERCHED').at
    const seen = modes.find(({ mode }) => mode === 'OBSERVING').at
    const caught = modes.find(({ mode }) => mode === 'FISH_CAPTURE').at
    expect(seen - landed).toBeGreaterThan(2.2)
    expect(seen - landed).toBeLessThan(2.8)
    expect(caught - landed).toBeGreaterThan(7.2)
    expect(caught - landed).toBeLessThan(8.3)
  })

  it('keeps its head on the trout, steady, not craning down or bobbing', () => {
    expect(deepest).toBeGreaterThanOrEqual(-20.5)
    expect(neckTurns).toBeLessThanOrEqual(1)
  })

  it('keeps its feet on the letter until it springs from it', () => {
    expect(looseFeet).toBe(0)
  })

  it('keeps clear of the page’s text in the air', () => {
    expect(overText).toBe(0)
  })

  it('throws up water as it strikes, and holds the trout in its talons until it has flown out of sight', () => {
    expect(struck).toMatchObject({ spray: 2 })
    expect(struck.rings).toBeGreaterThan(3)
    expect(held).toBeGreaterThan(30 * 2)
    expect(carried).toBe(held)
  })

  it('brings the river into view only while it needs to, and lets the picture down again', () => {
    expect(lowest).toBe(0)
    const most = Math.max(...raised)
    // As far as the water by the trout needs, and never so far as half of what is in view.
    expect(most).toBeLessThan((page.screen.bottom - page.screen.top) * 0.5)
    if (page.drawing.top + 1037 * page.drawing.scale > page.screen.bottom) expect(most).toBeGreaterThan(0)
    else expect(most).toBe(0)
    for (let i = 0; i < 30 * 4; i += 1) tick()
    expect(river.raised).toBe(0)
  })
})

describe('when it may fish', () => {
  const [, desktop] = PAGES[0]
  const page = { ...desktop, ...LAID_OUT.desktop }

  it('leaves as it always has where the river is out of reach, and the picture stays where it is', () => {
    const far = { ...page, drawing: { ...page.drawing, top: 1400 } }
    const seen = new Set()
    const { modes } = fishing(far, { each: ({ river }) => seen.add(river.raised) })
    expect(modes.map(({ mode }) => mode)).toEqual(['ARRIVING', 'PERCHED', 'PREPARING', 'TAKEOFF', 'FLYING_AWAY'])
    expect([...seen]).toEqual([0])
  })

  it('finds another trout in the river on its next visit', () => {
    const river = createRiver(seeded(7))
    const first = fishing(page, { seed: 2, river })
    expect(first.modes.map(({ mode }) => mode)).toContain('FISH_CAPTURE')
    for (let i = 0; i < 30 * 12; i += 1) first.tick()
    const second = fishing(page, { seed: 3, river })
    expect(second.modes.map(({ mode }) => mode)).toEqual(HUNT)
  })
})

describe('its visits', () => {
  const sky = { left: 0, right: 2400 }

  /** Who is out, in turn, over so many seconds. */
  function visits(page, seconds) {
    const eagle = createEagle(seeded(3))
    const seen = []
    let last = 'away'
    for (let i = 0; i < seconds * 30; i += 1) {
      eagle.update(1 / 30, sky, page)
      expect(eagle.soaring.visible && eagle.perching.visible).toBe(false)
      const now = eagle.perching.visible ? 'page' : eagle.soaring.visible ? 'range' : 'away'
      if (now !== last && now !== 'away') seen.push(now)
      last = now
    }
    return seen
  }

  it('take turns: on the page, then over the range, never both at once', () => {
    expect(visits(PAGES[0][1], 220).slice(0, 4)).toEqual(['page', 'range', 'page', 'range'])
  })

  it('are all over the range where it cannot land', () => {
    expect(new Set(visits(null, 120))).toEqual(new Set(['range']))
  })
})
