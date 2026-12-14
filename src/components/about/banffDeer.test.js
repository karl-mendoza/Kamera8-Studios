// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createHerd, GRAZING, hoofOffset, LEGS, poseDeer, STILL_HERD, watchCatch } from './banffDeer'
import { createPerch } from './banffPerch'
import { createRiver } from './banffRiver'
import { random } from './banff3d/noise'

const page = {
  spot: { x: 420, y: 221, cap: 126 },
  screen: { left: 0, top: 88, right: 1440, bottom: 900 },
  drawing: { left: 0, top: 351, scale: 0.6 },
  text: { left: 56, top: 379, right: 632, bottom: 827 },
}
const view = { left: 0, right: 2400 }
const dt = 1 / 30

describe('resuming a finished drawing', () => {
  it.each([0, 5])('skips the remaining wait and fade after %s seconds without restarting a visit', (elapsed) => {
    const herd = createHerd(random(8))
    const bank = { left: 580, right: 1820 }
    for (let i = 0; i < elapsed / dt; i++) herd.update(dt, bank)
    herd.finishEntrance(bank)
    herd.update(0, bank)
    expect(herd.members.map(({ pose }) => pose.x)).toEqual([755, 630])
    for (const member of herd.members) {
      expect(member.visible).toBe(true)
      expect(member.opacity).toBe(1)
    }
    for (let i = 0; i < 2 / dt; i++) herd.update(dt, bank)
    const remaining = herd.members[0].deer.timer
    herd.finishEntrance(bank)
    herd.update(0, bank)
    expect(herd.members[0].deer.timer).toBe(remaining)
  })
})

describe('deer watching the eagle fish', () => {
  it('starts on the actual strike, follows the fish as it rises and expires even after the eagle leaves', () => {
    const river = createRiver(random(101))
    const perch = createPerch(random(1))
    let watch = null
    let starts = 0
    let rise = 0
    let across = 0
    let ended = false
    for (let tick = 0; tick < 30 * 35; tick++) {
      river.settle(dt, page.drawing, page.screen, { x: 0, y: 0 })
      river.update(dt, false)
      if (tick === 60) expect(perch.begin(page, river)).toBe(true)
      if (!perch.done) perch.update(dt, page, river)
      const next = watchCatch(watch, river, perch)
      if (!watch && next) {
        starts++
        expect(perch.look().mode).toBe('FISH_CAPTURE')
        expect(perch.held).toBeTruthy()
        expect(river.water.thrown()).toBe(true)
        expect(next.age).toBe(0)
        expect(next.x).toBe(river.school.quarry.x)
      }
      if (next) {
        rise = Math.max(rise, next.strike.y - next.y)
        across = Math.max(across, next.x - next.strike.x)
      }
      if (watch && !next) ended = true
      watch = next
    }
    expect(starts).toBe(1)
    expect(ended).toBe(true)
    expect(rise).toBeGreaterThan(150)
    expect(across).toBeGreaterThan(200)
  })

  it('ignores an aborted dive, ordinary ripples and splashes without a caught fish', () => {
    const river = createRiver(random(6))
    const state = { mode: 'DIVING', held: null }
    const perch = { look: () => state }
    river.water.touch(river.mark)
    expect(watchCatch(null, river, perch)).toBeNull()
    state.mode = 'FLYING_AWAY'
    river.water.strike({ ...river.mark, way: 200 })
    expect(watchCatch(null, river, perch)).toBeNull()
    state.mode = 'FISH_CAPTURE'
    expect(watchCatch(null, river, perch)).toBeNull()
  })

  it('staggers the ears and head lift, plants the supporting feet, and replaces the near forehoof', () => {
    const herd = createHerd(random(8))
    for (let i = 0; i < 6 / dt; i++) herd.update(dt, view)
    const [doe, yearling] = herd.members
    expect(doe.deer.activity).toBe('graze')
    const watch = { age: 0, strike: {}, target: [1, 0, -18] }
    let highest = 0
    let longest = 0
    let maxChange = 0
    let previous = doe.deer.headY
    for (let i = 0; i <= 130; i++) {
      watch.age = i * dt
      herd.update(dt, view, watch)
      const p = doe.pose
      maxChange = Math.max(maxChange, Math.abs(p.headY - previous))
      previous = p.headY
      if (i === 9) {
        expect(p.earNear).toBeLessThan(-15)
        expect(yearling.pose).toBe(yearling.deer)
      }
      if (i === 43) {
        for (const member of herd.members) {
          expect(member.pose.headY).toBeLessThan(-67)
          expect(member.pose.nibble).toBe(0)
          expect(member.pose.look).toBeGreaterThan(0)
          expect(member.pose.look).toBeLessThan(Math.PI / 2)
        }
        expect(p.step.back).toBeGreaterThan(2)
        expect(p.step.lift).toBeCloseTo(0)
      }
      for (const leg of LEGS) {
        const [ahead, lift] = hoofOffset(leg, p, 0)
        if (leg.near && leg.kind === 'fore') {
          highest = Math.max(highest, lift)
          longest = Math.max(longest, p.splay * leg.splay - ahead)
        } else {
          expect(lift).toBe(0)
          expect(ahead).toBeCloseTo(p.splay * leg.splay)
        }
      }
      expect(doe.frame.paths.neck).not.toMatch(/NaN|Infinity/)
    }
    expect(maxChange).toBeLessThan(3)
    expect(highest).toBeGreaterThan(1)
    expect(highest).toBeLessThan(2)
    expect(longest).toBeLessThan(3.5)
    for (const member of herd.members) expect(member.pose).toBe(member.deer)
    expect(STILL_HERD[0].headY).toBe(-21)
  })

  it('keeps the muzzle continuous as the body starts turning partway through a look', () => {
    const herd = createHerd(random(8), { draw: false })
    const [doe] = herd.members
    const watch = { age: 0.78, strike: {}, target: [1, 0, -18] }
    for (let i = 0; i < 60 / dt && doe.deer.turnFrom === null; i++) herd.update(dt, view, watch)
    expect(doe.pose.mode).toBe('turn')
    expect(doe.pose.facing).toBe(1)
    // The head's local x axis gives the projected length and direction of the muzzle.
    const muzzle = (facing) => {
      const { face, transforms } = poseDeer({ ...doe.pose, facing })
      return face * Number(transforms.head.slice(7).split(' ')[0])
    }
    expect(muzzle(1 - 1e-8)).toBeCloseTo(muzzle(1), 2)
  })

  it.each([view, { left: 580, right: 1820 }, { left: -330, right: 2600 }])(
    'keeps the original path, gait and activity through repeated catches with left edge $left',
    (bank) => {
      const baseline = createHerd(random(17), { draw: false })
      const herd = createHerd(random(17), { draw: false })
      const modes = new Set()
      let watch
      let mismatch = false
      let rightmost = -Infinity
      for (let i = 0; i < 3600; i++) {
        if (i % 153 === 0) watch = { age: 0, strike: {}, target: [1, 0, -18] }
        watch.age = (i % 153) * 0.05
        baseline.update(0.05, bank)
        herd.update(0.05, bank, watch.age < 4.1 ? watch : null)
        for (const [index, member] of herd.members.entries()) {
          const other = baseline.members[index]
          const { pose, visible } = member
          mismatch ||= visible !== other.visible
          if (!visible) continue
          rightmost = Math.max(rightmost, pose.x)
          if (pose.focus > 0) modes.add(pose.mode)
          for (const key of ['x', 'facing', 'phase', 'walk', 'activity', 'mode', 'timer']) {
            mismatch ||= pose[key] !== other.deer[key]
          }
          if (watch.age > 4.1) mismatch ||= pose !== member.deer
        }
      }
      expect(mismatch).toBe(false)
      expect(rightmost).toBe(Math.max(GRAZING.doe, bank.left + 175))
      expect(modes).toEqual(new Set(['stay', 'turn', 'leave', 'enter']))
    },
  )
})
