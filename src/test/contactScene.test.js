// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { createFleet } from '@/components/contact/lake/lakeModels'
import { afloat, FRAME, lakeAt, sub } from '@/components/contact/lake/paddling'
import { createCrew } from '@/components/contact/scene3d/crewModels'
import { drawCrew } from '@/components/contact/sketch/contactCrew'
import { farShoreAt, nearShoreAt } from '@/components/contact/sketch/contactScene'

describe('Contact lake', () => {
  it('keeps bow and stern afloat and moving continuously through two complete laps', () => {
    const history = []
    const previous = []
    let longestStep = 0
    let shoreClearance = Infinity
    let separation = Infinity
    let maxSpray = 0
    for (let tick = -45; tick <= 1200; tick++) {
      const { boats, spray } = lakeAt(tick / 10, history)
      maxSpray = Math.max(maxSpray, spray.length)
      separation = Math.min(separation, Math.hypot(boats[0].x - boats[1].x, boats[0].z - boats[1].z))
      for (const [i, boat] of boats.entries()) {
        for (const end of [0, 1]) {
          const point = afloat(boat, [(end - 0.5) * boat.length, 0, 0])
          const x = FRAME.x + point[0] * FRAME.scale
          const y = FRAME.y + point[2] * FRAME.slope * FRAME.scale
          shoreClearance = Math.min(shoreClearance, y - farShoreAt(x), nearShoreAt(x) - y)
          const index = 2 * i + end
          if (previous[index]) longestStep = Math.max(longestStep, Math.hypot(...sub(point, previous[index])))
          previous[index] = point
        }
      }
    }
    expect(longestStep).toBeLessThan(0.24)
    expect(shoreClearance).toBeGreaterThan(0)
    expect(separation).toBeGreaterThan(2)
    expect(maxSpray).toBeGreaterThan(0)
    expect(maxSpray).toBeLessThanOrEqual(48)
    expect(history).toHaveLength(9)
  })

  it('keeps the same hand and blade positions in both views through strokes and changes of side', () => {
    const fleet = createFleet()
    const crew = createCrew()
    const history = []
    const sides = new Set()
    let poseError = 0
    let armError = 0
    try {
      for (let tick = 0; tick < 280; tick++) {
        const frame = lakeAt(tick / 10, history)
        fleet.pose(frame)
        crew.pose(frame.t)
        fleet.group.updateMatrixWorld()
        for (const [i, boat] of frame.boats.entries()) {
          const model = fleet.group.children[i]
          for (const person of boat.people) {
            for (const { shoulder, elbow, hand } of person.arms) {
              const upper = Math.hypot(...sub(shoulder, elbow))
              const lower = Math.hypot(...sub(elbow, hand))
              armError = Math.max(armError, Math.abs(upper - 0.31), Math.abs(lower - 0.34))
            }
            for (const point of [...person.ends, ...person.arms.map(({ hand }) => hand)]) {
              const world = new Vector3(...point).applyMatrix4(model.matrixWorld)
              poseError = Math.max(poseError, world.distanceTo(new Vector3(...afloat(boat, point))))
            }
            const blade = person.ends[0]
            if (boat.board && afloat(boat, blade)[1] < 0) sides.add(Math.sign(blade[2]))
          }
        }
        for (const group of [fleet.group, crew.group]) {
          group.traverse((mesh) => {
            if (mesh.isInstancedMesh && mesh.count > mesh.instanceMatrix.count) throw new Error('Instance buffer overflow')
          })
        }
      }
      expect(sides.size).toBe(2)
      expect(poseError).toBeLessThan(1e-6)
      expect(armError).toBeLessThan(1e-6)
    } finally {
      fleet.dispose()
      crew.dispose()
    }
  })

  it('keeps ripples anchored to the lake and reproduces them on a view change', () => {
    const history = []
    const before = lakeAt(4, history)
    const after = lakeAt(4.1, history)
    expect(after).toEqual(lakeAt(4.1))
    expect(before.rings.some((a) => after.rings.some((b) =>
      a.x === b.x && a.z === b.z && b.radius > a.radius && b.strength < a.strength,
    ))).toBe(true)
  })

  it('loops the shoreline choreography without jumping', () => {
    const points = (t) => {
      const result = []
      drawCrew(t, (_, start, end) => result.push(...start, ...end))
      return result
    }
    const before = points(28 - 1e-5)
    const after = points(28)
    expect(before.length).toBe(after.length)
    expect(Math.max(...before.map((n, i) => Math.abs(after[i] - n)))).toBeLessThan(0.001)
  })
})
