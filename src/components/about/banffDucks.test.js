// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { AT_REST, createPaddling, createStartles, DRAWN_ROUND, drawnDuck, drawnSwim, planStartle, startlePose, startleWater, stretched, WING, wingPoint } from './banffDucks'
import { createPerch } from './banffPerch'
import { createRiver } from './banffRiver'
import { DUCKS } from './banffScene'

/** The same random numbers every time, from a seed (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Where the letter T of ABOUT is, what is in view, where the drawing is and the page's text, as in banffPerch.test.js. */
const PAGE = { spot: { x: 420, y: 221, cap: 126 }, screen: { left: 0, top: 88, right: 1440, bottom: 900 }, drawing: { left: 0, top: 351, scale: 0.6 }, text: { left: 56, top: 379, right: 632, bottom: 827 } }
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const FRAME = 1 / 60
/** Each of the drawing's pair, as drawnDuck is told of it. */
const LOOKS = DUCKS.pair.map(({ scale, duck, rock }, index) => ({ index, scale, shapes: duck.body, rock, phase: 0.4 }))

/** A pose of one of the pair through a startle, every 1/240 s, from before it begins to when it is over. */
function poses(plan, index, reach = plan.reach) {
  const list = []
  for (let time = 0; time <= plan.over + 1e-9; time += 1 / 240) list.push({ time, ...startlePose(plan, index, time, reach) })
  return list
}

describe('a startle', () => {
  it('is the same from the same seed; each of the pair springs up a moment after the strike, one a little after the other', () => {
    for (const seed of SEEDS) {
      const plan = planStartle(seed)
      expect(planStartle(seed)).toEqual(plan)
      const [first, second] = [...plan.ducks].sort((a, b) => a.off - b.off)
      expect(first.off).toBeGreaterThanOrEqual(0.1)
      expect(first.off).toBeLessThanOrEqual(0.18)
      expect(second.off - first.off).toBeGreaterThanOrEqual(0.08)
      expect(second.off - first.off).toBeLessThanOrEqual(0.22)
      for (const duck of plan.ducks) {
        expect(duck.air).toBeGreaterThanOrEqual(1.25)
        expect(duck.air).toBeLessThanOrEqual(1.6)
        // It glides down for long enough to throw its feet forward before it touches.
        expect(duck.down - duck.glide).toBeGreaterThanOrEqual(0.4 - 1e-9)
      }
      expect(plan.reach).toBeGreaterThanOrEqual(2.6)
      expect(plan.reach).toBeLessThanOrEqual(3.4)
    }
    // Not always the same one first.
    expect(new Set(SEEDS.map((seed) => planStartle(seed).ducks[0].off < planStartle(seed).ducks[1].off)).size).toBe(2)
  })

  it('flies each duck up off the water and on, low over it, and down again smoothly, to rest where it was going', () => {
    for (const seed of SEEDS) {
      const plan = planStartle(seed)
      for (const index of [0, 1]) {
        const duck = plan.ducks[index]
        const list = poses(plan, index)
        let highest = 0
        for (let i = 1; i < list.length; i += 1) {
          const [was, now] = [list[i - 1], list[i]]
          const dt = now.time - was.time
          // Never back, never a jump: on, up and down at a bird's pace; turning and opening as quickly as a startled bird does, no quicker.
          expect(now.ahead - was.ahead).toBeGreaterThanOrEqual(-1e-9)
          expect(Math.abs(now.ahead - was.ahead)).toBeLessThan(4 * dt)
          expect(Math.abs(now.up - was.up)).toBeLessThan(4.5 * dt)
          expect(Math.abs(now.pitch - was.pitch)).toBeLessThan(2.5)
          expect(Math.abs(now.spread - was.spread)).toBeLessThan(0.1)
          expect(Math.abs(now.afloat - was.afloat)).toBeLessThan(0.1)
          expect(Math.abs(now.neck - was.neck)).toBeLessThan(0.1)
          expect(Math.abs(now.feet - was.feet)).toBeLessThan(0.1)
          // (Folded away, its wings may lie as they will.)
          if (now.spread > 0.02 && was.spread > 0.02) expect(Math.abs(now.raise - was.raise)).toBeLessThan(14)
          // On the water it never sinks more than a little, as it settles.
          expect(now.up).toBeGreaterThan(-0.06)
          highest = Math.max(highest, now.up)
        }
        // Low over the water: up less than a length, but well clear of it.
        expect(highest).toBeLessThanOrEqual(0.8)
        expect(highest).toBeGreaterThanOrEqual(0.5)
        // Still on the water until it springs up; and at rest again at the end, as far on as it was to go.
        for (const pose of list.filter(({ time }) => time < duck.off)) expect([pose.up, pose.ahead, pose.spread, pose.afloat]).toEqual([0, 0, 0, 1])
        const last = list.at(-1)
        expect(last.ahead).toBeCloseTo(plan.reach, 3)
        for (const key of ['up', 'pitch', 'spread', 'feet', 'neck', 'flex']) expect(Math.abs(last[key] - AT_REST[key])).toBeLessThan(1e-3)
        expect(last.afloat).toBe(1)
        // Most of the way flown, the rest slid on the water.
        const touching = list.find(({ time }) => time >= duck.down)
        expect(touching.ahead / plan.reach).toBeGreaterThan(0.86)
        expect(touching.ahead / plan.reach).toBeLessThan(0.9)
      }
    }
  })

  it('beats its wings fast as it flies, sets them to glide down with its feet thrown forward, and folds them once down', () => {
    for (const seed of SEEDS) {
      const plan = planStartle(seed)
      for (const index of [0, 1]) {
        const duck = plan.ducks[index]
        const list = poses(plan, index)
        // Each stroke's top, as it beats: four to six beats, five or so a second.
        const tops = list.filter((pose, i) => i > 0 && i < list.length - 1 && pose.time > duck.off && pose.time < duck.glide && pose.raise > list[i - 1].raise && pose.raise >= list[i + 1].raise)
        expect(tops.length).toBeGreaterThanOrEqual(2)
        expect(tops.length).toBeLessThanOrEqual(7)
        for (const pose of list.filter(({ time }) => time > duck.off + 0.1 && time < duck.glide)) {
          expect(pose.raise).toBeGreaterThan(-70)
          expect(pose.raise).toBeLessThan(85)
          expect(pose.spread).toBe(1)
        }
        // Gliding down, its wings set raised in a shallow V, its feet forward as it touches.
        for (const pose of list.filter(({ time }) => time > duck.glide + 0.2 && time < duck.down)) {
          expect(pose.raise).toBeGreaterThan(34)
          expect(pose.raise).toBeLessThan(42)
        }
        const touching = list.findLast(({ time }) => time < duck.down)
        expect(touching.feet).toBeGreaterThan(0.99)
        expect(touching.pitch).toBeGreaterThan(15)
        // Its neck stretched out as it flies.
        for (const pose of list.filter(({ time }) => time > duck.off + 0.25 && time < duck.down)) expect(pose.neck).toBe(1)
        // Folded away, soon after it is down.
        for (const pose of list.filter(({ time }) => time > duck.down + 0.66)) expect(pose.spread).toBe(0)
      }
    }
  })

  it('throws water up as each springs up and splashes down, rings spreading where it touched, all gone when it is over', () => {
    for (const seed of SEEDS) {
      const plan = planStartle(seed)
      for (const index of [0, 1]) {
        const duck = plan.ducks[index]
        const at = (time) => startleWater(plan, index, time, plan.reach)
        expect(at(duck.off - 0.01)).toEqual({ drops: [], rings: [], foam: null })
        const rising = at(duck.off + 0.1)
        expect(rising.drops.length).toBeGreaterThan(4)
        expect(rising.rings.length).toBeGreaterThan(0)
        for (const drop of rising.drops) {
          expect(drop.high).toBeGreaterThan(0)
          expect(drop.high).toBeLessThan(0.35)
          expect(Math.abs(drop.at)).toBeLessThan(1)
        }
        const landing = at(duck.down + 0.1)
        expect(landing.drops.some(({ at: on }) => on > plan.reach * 0.8)).toBe(true)
        expect(landing.foam).not.toBeNull()
        for (const one of landing.rings) expect(one.opacity).toBeLessThanOrEqual(0.85)
        expect(at(plan.over)).toEqual({ drops: [], rings: [], foam: null })
      }
    }
  })
})

describe('the startle begins', () => {
  it('on the very frame the eagle strikes the water for its trout, once a visit', () => {
    let struck = 0
    for (const seed of [1, 2, 3]) {
      const river = createRiver(seeded(seed + 100))
      const tick = () => {
        river.settle(FRAME, PAGE.drawing, PAGE.screen, { x: 0, y: 0 })
        river.update(FRAME)
      }
      for (let i = 0; i < 120; i += 1) tick()
      const perch = createPerch(seeded(seed))
      expect(perch.begin(PAGE, river)).toBe(true)
      const startles = createStartles()
      let striking = null
      let began = null
      const ids = new Set()
      for (let frame = 0; frame < 60 * 60 && !perch.done; frame += 1) {
        tick()
        perch.update(FRAME, PAGE, river)
        startles.update(FRAME, perch)
        if (striking === null && perch.look().mode === 'FISH_CAPTURE') striking = frame
        if (began === null && startles.startle) began = frame
        if (startles.startle) ids.add(startles.startle.id)
      }
      expect(began).toBe(striking)
      if (striking !== null) {
        struck += 1
        expect(ids.size).toBe(1)
      }
    }
    expect(struck).toBeGreaterThan(0)
  })

  it('from nothing but the eagle as it is, and is over once the pair paddle on', () => {
    const state = { mode: 'PERCHED', seed: 3.2 }
    const perching = { look: () => state }
    const startles = createStartles()
    startles.update(FRAME, perching)
    expect(startles.startle).toBeNull()
    state.mode = 'FISH_CAPTURE'
    startles.update(FRAME, perching)
    const { id, plan } = startles.startle
    expect(startles.startle.time).toBe(0)
    for (let time = 0; time < plan.over - 0.1; time += FRAME) startles.update(FRAME, perching)
    expect(startles.startle?.id).toBe(id)
    for (let i = 0; i < 20; i += 1) startles.update(FRAME, perching)
    expect(startles.startle).toBeNull()
    // The same visit does not startle them twice; the next one does.
    startles.update(FRAME, perching)
    expect(startles.startle).toBeNull()
    startles.update(FRAME, { look: () => ({ mode: 'FISH_CAPTURE', seed: 7.7 }) })
    expect(startles.startle.id).toBe(id + 1)
  })
})

/** The drawing's pair paddling at 60 frames a second, startled `at` seconds in by a startle from `seed` (if any), for `seconds`: each duck where it was each frame. */
function paddleFor(seconds, { at = null, seed = 1, plan = planStartle(seed) } = {}) {
  const pair = createPaddling(drawnSwim, 48)
  const frames = []
  let startle = null
  for (let time = 0; time < seconds; time += FRAME) {
    if (at !== null && startle === null && time >= at) startle = { id: 1, plan, time: 0 }
    else if (startle) startle.time += FRAME
    pair.step(FRAME, startle)
    frames.push({ time: pair.time, clock: pair.clock, carry: pair.carry, ducks: LOOKS.map(({ index, scale }) => pair.duck(index, 48 * scale)) })
  }
  return { pair, frames, plan }
}

describe('the pair paddling', () => {
  it('paddle as the drawing always had them, unstartled: upstream, turning, back and turning again', () => {
    const { frames } = paddleFor(DRAWN_ROUND * 1.5)
    for (const { clock, ducks } of frames) {
      const swim = drawnSwim(clock)
      for (const duck of ducks) {
        expect(duck.along + 0).toBe(swim.along + 0)
        expect(duck.facing).toBe(swim.facing)
        expect(duck.pose).toBe(AT_REST)
      }
    }
    // As the CSS keyframes had them: all the way upstream at 46% of the way round; turned round by 50%; back by 96%.
    const at = (share) => drawnSwim(share * DRAWN_ROUND)
    expect(at(0)).toMatchObject({ along: -0, facing: 0, wake: 0.15 })
    expect(at(0.46).along).toBeCloseTo(-DUCKS.swim, 6)
    expect(at(0.48).facing).toBeCloseTo(0.5, 6)
    expect(at(0.5)).toMatchObject({ along: -DUCKS.swim, facing: 1 })
    expect(at(0.24).wake).toBe(1)
    expect(at(0.96).along).toBeCloseTo(0, 6)
    expect(at(0.98).facing).toBeCloseTo(0.5, 6)
    expect(at(1).facing).toBeCloseTo(0, 6)
  })

  it('startled anywhere on their way, stop, fly on the way they were going, and paddle on from where they come down', () => {
    for (const [share, seed] of [
      [0.05, 1],
      [0.2, 2],
      [0.31, 3],
      [0.43, 4],
      [0.455, 5],
      [0.47, 6],
      [0.49, 7],
      [0.53, 8],
      [0.7, 9],
      [0.95, 10],
      [0.975, 11],
      [0.995, 12],
    ]) {
      const at = share * DRAWN_ROUND
      const { frames, plan } = paddleFor(at + 120, { at, seed })
      const first = frames.findIndex(({ time }) => time > at)
      const before = frames[first - 1]
      const settled = frames.find(({ time }) => time > at + plan.settled - 0.05)
      const facing = Math.round(before.ducks[0].facing)
      const dir = facing ? 1 : -1
      for (const index of [0, 1]) {
        // Never a jump, frame to frame.
        for (let i = 1; i < frames.length; i += 1) {
          expect(Math.abs(frames[i].ducks[index].along - frames[i - 1].ducks[index].along)).toBeLessThan(3)
          expect(Math.abs(frames[i].ducks[index].facing - frames[i - 1].ducks[index].facing)).toBeLessThan(0.15)
        }
        // Come down the way they were going (caught turning, the way they nearly faced), as far on as they flew.
        expect(settled.ducks[index].facing).toBeCloseTo(facing, 1)
        const gone = (settled.ducks[index].along - before.ducks[index].along) * dir
        expect(gone).toBeGreaterThan(plan.reach * 48 - 1)
        expect(gone).toBeLessThan(plan.reach * 48 + 5)
      }
      // The pair keep their places beside each other.
      for (const { ducks } of frames.filter(({ time }) => time > at + plan.over + FRAME)) expect(ducks[0].along).toBeCloseTo(ducks[1].along, 3)
      // And before long they paddle exactly as they did, round and round, what they were carried made up.
      const last = frames.at(-1)
      expect(last.carry).toBe(0)
      expect(last.ducks[0].along).toBe(drawnSwim(last.clock).along)
      // Never far past where they always turned.
      for (const { ducks } of frames) {
        expect(ducks[0].along).toBeLessThan(plan.reach * 48 + 1)
        expect(ducks[0].along).toBeGreaterThan(-DUCKS.swim - plan.reach * 48 - 1)
      }
    }
  })

  it('let a startle go by that began while they were not drawn', () => {
    const plan = planStartle(4)
    const pair = createPaddling(drawnSwim, 48)
    pair.step(FRAME, { id: 1, plan, time: 0.6 })
    expect(pair.startle).toBeNull()
    expect(pair.duck(0, 48).pose).toBe(AT_REST)
  })
})

describe('the drawn duck', () => {
  it('is drawn as it always was while it paddles: turned about the middle of its body, rocking a little on the water', () => {
    const pair = createPaddling(drawnSwim, 48)
    pair.step(FRAME)
    const drawn = drawnDuck(pair.duck(0, 48), LOOKS[0], pair.time)
    expect(drawn.shift).toBe('translate(0 0)')
    expect(drawn.turn).toBe('translate(-3 0) scale(1 1) translate(3 0)')
    expect(drawn.flight).toBe('translate(0 0) rotate(0 -1 -7)')
    expect(drawn.mirror).toBe('translate(0 0)')
    expect(drawn.shapes).toEqual(LOOKS[0].shapes.map(({ d }) => d))
    expect([drawn.folded, drawn.belly, drawn.wings, drawn.feet, drawn.rings, drawn.foam, drawn.drops]).toEqual(['1', '0', null, null, [], null, null])
    // Rocking as the CSS rocked it: −1.5° to 1.2°, and down and up half a unit.
    const tilts = []
    for (let time = 0; time < 12; time += 0.05) tilts.push(Number(drawnDuck(pair.duck(0, 48), LOOKS[0], time).rock.match(/rotate\(([-\d.]+)\)/)[1]))
    expect(Math.min(...tilts)).toBeCloseTo(-1.5, 1)
    expect(Math.max(...tilts)).toBeCloseTo(1.2, 1)
  })

  it('is drawn flying: up off the water, its wings spread and beating, its belly showing, the water thrown up', () => {
    const plan = planStartle(2)
    const pair = createPaddling(drawnSwim, 48)
    pair.step(FRAME)
    const startle = { id: 1, plan, time: 0 }
    const drawings = []
    for (let time = 0; time < plan.over; time += FRAME) {
      pair.step(FRAME, startle)
      startle.time += FRAME
      drawings.push({ time: pair.startle?.time ?? Infinity, drawn: drawnDuck(pair.duck(0, 48), LOOKS[0], pair.time) })
    }
    const duck = plan.ducks[0]
    const flying = drawings.filter(({ time }) => time > duck.off + 0.3 && time < duck.down - 0.1)
    expect(flying.length).toBeGreaterThan(30)
    const unders = new Set()
    for (const { time, drawn } of flying) {
      if (time < duck.off + 0.6 * duck.air) expect(Number(drawn.flight.match(/translate\(0 ([-\d.]+)\)/)[1])).toBeLessThan(-12)
      expect(drawn.wings.far).toMatch(/^M/)
      expect(drawn.wings.arm).toMatch(/^M/)
      expect(drawn.wings.hand).toMatch(/^M/)
      expect(Number(drawn.belly)).toBe(1)
      expect(drawn.folded).toBe('0')
      unders.add(drawn.wings.armFill)
    }
    // The pale underside of the near wing shows as it comes up, its upper side as it goes down.
    expect(unders.size).toBeGreaterThan(2)
    // The water thrown up as it rose, then where it touched.
    expect(drawings.some(({ drawn }) => drawn.drops && (drawn.drops[0].heavy || drawn.drops[1].fine))).toBe(true)
    expect(drawings.some(({ drawn }) => drawn.rings.length > 0)).toBe(true)
    expect(drawings.some(({ drawn }) => drawn.foam)).toBe(true)
    expect(drawings.at(-1).drawn.wings).toBeNull()
  })

  it('stretches its neck out to fly: its head forward and down, its body as it was', () => {
    const [body] = LOOKS[0].shapes
    expect(stretched(body.d, 0)).toBe(body.d)
    const points = (d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)])
    const [from, to] = [points(body.d), points(stretched(body.d, 1))]
    expect(to.length).toBe(from.length)
    const crown = from.findIndex(([x, y]) => x === -15.6 && y === -22.2)
    expect(to[crown][0]).toBeCloseTo(-20.6, 1)
    expect(to[crown][1]).toBeCloseTo(-18.7, 1)
    from.forEach(([x, y], i) => {
      if (y > -10) expect(to[i]).toEqual([x, y])
    })
  })

  it('has wings shaped as both views draw them, hinged on its back', () => {
    // Spread, level and unflexed, a wing lies as its outline has it, out from the shoulder.
    const level = { spread: 1, raise: 0, flex: 0 }
    const [x, y, z] = wingPoint(WING.hand[3], true, level)
    expect(x).toBeCloseTo(WING.shoulder[0] + WING.hand[3][0], 9)
    expect(y).toBeCloseTo(WING.shoulder[1], 9)
    expect(z).toBeCloseTo(WING.shoulder[2] + WING.hand[3][1], 9)
    // Raised straight up, it stands over the shoulder.
    const up = wingPoint(WING.hand[3], true, { ...level, raise: 90 })
    expect(up[1]).toBeCloseTo(WING.shoulder[1] + WING.hand[3][1], 9)
    // Folded, it lies back along the body, shorter.
    const folded = wingPoint(WING.hand[3], true, { ...level, spread: 0 })
    expect(folded[0]).toBeGreaterThan(x)
    expect(folded[2]).toBeLessThan(z)
  })
})
