// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createEagle } from '../banffEagle'
import { bodyFrame, EAGLE_SHAPE, mouthAt, pageNearness, swingJaw, wingFrames } from '../banffEagleModel'
import { createPerch, perchedStill } from '../banffPerch'
import { createRiver } from '../banffRiver'
import { createEagleRig, readyPose } from './eagleRig'

/** The same random numbers every time, from a seed (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** A desktop page, as banffPerch.test.js has it: where the T of ABOUT is, what is in view, the drawing and the text. */
const PAGE = {
  spot: { x: 420, y: 221, cap: 126 },
  screen: { left: 0, top: 88, right: 1440, bottom: 900 },
  drawing: { left: 0, top: 351, scale: 0.6 },
  text: { left: 56, top: 379, right: 632, bottom: 827 },
}

const pointsOf = (parts) => parts.flatMap(({ d }) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]))
function boxOf(points) {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

/** Every point of the posed rig, in the drawing's world from where it is: its moving parts as they are, the rest moved by their frames. */
function* pointsIn(rig) {
  for (const mesh of rig.meshes) {
    if (!mesh.visible) continue
    const p = mesh.geometry.attributes.position.array
    const e = mesh.parent.matrixAutoUpdate ? null : mesh.parent.matrix.elements
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i], p[i + 1], p[i + 2]]
      yield e ? [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]] : [x, y, z]
    }
  }
}

/** The rig as the page's eagle is seen (overPage in banffEagleModel.js): where each point of it falls on the page. */
function seenOnPage(rig, { state, seen }) {
  const [cx, cy, cz] = state.at
  const near = pageNearness(cz, seen.metre)
  const below = seen.below ?? 0
  return [...pointsIn(rig)].map(([x, y, z]) => [cx + near * x, -cy - near * (y * Math.cos(below) - z * Math.sin(below))])
}

const whole = (rig) => rig.meshes.every((mesh) => ['position', 'normal'].every((name) => mesh.geometry.attributes[name].array.every(Number.isFinite)))

describe('the eagle in three dimensions', () => {
  it('is posed whole, and lies where the drawing draws its own, as large, all through a hunt', () => {
    const rig = createEagleRig()
    const river = createRiver(seeded(101))
    const dt = 1 / 30
    const tick = () => {
      river.settle(dt, PAGE.drawing, PAGE.screen, { x: 0, y: 0 })
      river.update(dt)
    }
    for (let i = 0; i < 60; i += 1) tick()
    const perch = createPerch(seeded(1))
    expect(perch.begin(PAGE, river)).toBe(true)
    const modes = new Set()
    let broken = 0
    let worst = 0
    let time = 0
    while (!perch.done && time < 60) {
      tick()
      perch.update(dt, PAGE, river)
      time += dt
      if (!perch.visible) continue
      rig.pose(perch.pose.state, perch.pose.seen)
      if (!whole(rig)) broken += 1
      modes.add(perch.look().mode)
      // Each edge of it within a few hundredths of its length of the drawing's.
      const drawn = boxOf(pointsOf(perch.parts))
      const modelled = boxOf(seenOnPage(rig, perch.pose))
      const metre = perch.pose.seen.metre * pageNearness(perch.pose.state.at[2], perch.pose.seen.metre)
      for (const edge of ['left', 'right', 'top', 'bottom']) worst = Math.max(worst, Math.abs(modelled[edge] - drawn[edge]) / metre)
    }
    expect([...modes]).toEqual(expect.arrayContaining(['ARRIVING', 'PERCHED', 'DIVING', 'FISH_CAPTURE', 'FLYING_AWAY']))
    expect(broken).toBe(0)
    expect(worst).toBeLessThan(0.06)
    rig.dispose()
  })

  it('stands on the title as the drawing does when nothing moves', () => {
    const rig = createEagleRig()
    const still = perchedStill(PAGE)
    rig.pose(still.pose.state, still.pose.seen)
    expect(whole(rig)).toBe(true)
    const drawn = boxOf(pointsOf(still.parts))
    const modelled = boxOf(seenOnPage(rig, still.pose))
    const metre = still.pose.seen.metre
    for (const edge of ['left', 'right', 'top', 'bottom']) expect(Math.abs(modelled[edge] - drawn[edge]) / metre).toBeLessThan(0.06)
    rig.dispose()
  })

  it('opens its bill as it calls, as the drawing opens its own, and shuts it again as it was', () => {
    const rig = createEagleRig()
    const { pose } = perchedStill(PAGE)
    const { shut, upper, jaw, mouth } = rig.bill
    const shown = () => [shut, upper, jaw, mouth].map((part) => part.visible)
    const twin = (part) => part.parent.children[part.parent.children.indexOf(part) - 1]
    rig.pose(pose.state, pose.seen)
    expect(shown()).toEqual([true, false, false, false])
    const asEver = [...shut.geometry.attributes.position.array]
    const { mouth: line } = EAGLE_SHAPE
    for (const gape of [0.3, 1, 0.6]) {
      rig.pose({ ...pose.state, gape }, pose.seen)
      expect(shown()).toEqual([false, true, true, true])
      expect(whole(rig)).toBe(true)
      // The mandible's tip where the drawing's is, swung down about the corner of the mouth.
      const p = jaw.geometry.attributes.position.array
      const tip = swingJaw([line.tip, 0, mouthAt(line.tip)], gape * line.open)
      tip.forEach((value, k) => expect(p[p.length - 3 + k]).toBeCloseTo(value, 6))
    }
    // Its mouth faces into it (its left side, its right, its roof and its floor), so that only its inside is seen, and
    // its nearer side never hides the gold of the mandible beyond it.
    const normals = mouth.geometry.attributes.normal.array
    const facing = (strip, axis) => {
      const per = normals.length / 4
      let sum = 0
      for (let i = strip * per; i < (strip + 1) * per; i += 3) sum += normals[i + axis]
      return Math.sign(sum)
    }
    expect([facing(0, 1), facing(1, 1), facing(2, 2), facing(3, 2)]).toEqual([-1, 1, -1, 1])
    // Barely open, as the drawing has it: shut.
    rig.pose({ ...pose.state, gape: 0.01 }, pose.seen)
    expect(shown()).toEqual([true, false, false, false])
    expect([...shut.geometry.attributes.position.array]).toEqual(asEver)
    // As it fades, what hides the farther of it goes with the bill, shut or open.
    rig.setOpacity(0.5)
    rig.pose({ ...pose.state, gape: 1 }, pose.seen)
    expect([shut, upper, jaw, mouth].map((part) => twin(part).visible)).toEqual([false, true, true, true])
    rig.pose({ ...pose.state, gape: 0 }, pose.seen)
    expect([shut, upper, jaw, mouth].map((part) => twin(part).visible)).toEqual([true, false, false, false])
    rig.dispose()
  })

  it('soars over the range as the drawing’s does', () => {
    const rig = createEagleRig()
    const eagle = createEagle(seeded(3))
    const sky = { left: 0, right: 2400 }
    let soared = 0
    for (let i = 0; i < 220 * 30; i += 1) {
      eagle.update(1 / 30, sky, PAGE)
      if (!eagle.soaring.visible || i % 5) continue
      rig.pose({ ...eagle.soaring.pose, at: [0, 0, 0] }, { metre: 1, close: false, spread: 2 })
      expect(whole(rig)).toBe(true)
      soared += 1
    }
    expect(soared).toBeGreaterThan(50)
    rig.dispose()
  })

  it('shows the upper side of every feather of its wings from above', () => {
    const rig = createEagleRig()
    const { state, seen } = readyPose(200)
    rig.pose(state, seen)
    const body = bodyFrame(state, seen.metre)
    const feathers = rig.meshes.find((mesh) => mesh.material.vertexColors).geometry
    const p = feathers.attributes.position.array
    const index = feathers.index.array
    for (const side of [1, -1]) {
      const top = wingFrames(body, side, state.wings).arm.normal
      let facing = 0
      let against = 0
      for (let t = 0; t < index.length; t += 3) {
        const [a, b, c] = [index[t], index[t + 1], index[t + 2]].map((i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]])
        // Those of this wing: well out to its side of the body.
        const out = ((a[0] + b[0] + c[0]) * body.l[0] + (a[1] + b[1] + c[1]) * body.l[1] + (a[2] + b[2] + c[2]) * body.l[2]) / (3 * seen.metre * seen.metre)
        if (out * side < 0.1) continue
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        const along = n[0] * top[0] + n[1] * top[1] + n[2] * top[2]
        if (along > 0) facing += 1
        else if (along < 0) against += 1
      }
      expect(facing).toBeGreaterThan(600)
      expect(against).toBe(0)
    }
    rig.dispose()
  })
})
