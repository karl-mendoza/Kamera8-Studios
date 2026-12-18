
// All dimensions are in metres, using the same lake projection as the tandem kayak.
export function drawPedalBoat(boat, project, pencil, { path, oval, limb }) {
  const phase = boat.pedalPhase
  const near = Math.cos(boat.yaw) >= 0 ? 1 : -1
  const stroke = (points, fill, ink, weight, alpha) => path(points.map(project), fill, ink, weight, alpha)
  const segment = (a, b, from, to, colour) => limb(project(a), project(b), from, to, colour)
  const [cx, cy] = project([0, 0, 0])
  const apparentLength = 11 + 34 * Math.abs(Math.cos(boat.yaw))
  for (let i = 0; i < 5; i++) {
    const x = cx + 1.6 * Math.sin(phase + i)
    const y = cy + 4 + i * 2.3
    path([[x - apparentLength + i * 2, y], [x, y + 0.7], [x + apparentLength - i * 3, y]], null, pencil.board, 1.5, 0.22 - i * 0.035)
  }
  function pontoon(side) {
    const z = side * 0.55
    const rim = [[-1.52, 0.22, z], [-1.34, 0.3, z], [0.83, 0.34, z], [1.5, 0.26, z], [1.55, 0.19, z]]
    stroke([...rim, [1.22, 0.024, z], [-1.21, 0.02, z]], pencil.board, pencil.shadow, 0.77)
    stroke(rim, null, pencil.light, 1.1, 0.92)
  }
  pontoon(-near)
  stroke([[-1.22, 0.2, -0.54], [1.17, 0.24, -0.54], [1.17, 0.24, 0.54], [-1.22, 0.2, 0.54]], pencil.light, pencil.shadow, 0.65)
  // The shoes follow opposite crank pins. The knees bend between hips and pedals.
  const { hips, chest, head, legs, arms } = boat.people[0]
  segment([-0.68, 0.29, 0], [-0.78, 0.78, 0], 3.8, 3.4, pencil.board)
  for (const side of [-near, near]) {
    const { hip: root, knee, ankle: foot } = legs[side > 0 ? 1 : 0]
    segment(root, knee, 2.9, 2.2, pencil.suit)
    segment(knee, foot, 2.1, 1.3, pencil.suit)
    segment(foot, [foot[0] + 0.12, foot[1], foot[2]], 1.35, 1.15, pencil.shadow)
  }
  segment(hips, chest, 4.6, 5.1, pencil.vests[2])
  for (const height of [0.64, 0.76]) stroke([[-0.56, height, near * 0.13], [-0.32, height - 0.02, near * 0.13]], null, pencil.shadow, 0.85)
  const [x, y] = project(head)
  oval([x, y], 3.15, 4.1, pencil.skin, pencil.shadow)
  oval([x - near * 0.85, y - 1.5], 3.25, 2.9, pencil.hair)
  const { shoulder, elbow, hand } = arms[near > 0 ? 1 : 0]
  segment(shoulder, elbow, 2.1, 1.65, pencil.suit)
  segment(elbow, hand, 1.55, 1.1, pencil.skin)
  segment([0.12, 0.32, near * 0.21], hand, 0.85, 0.95, pencil.shadow)
  pontoon(near)
  // Each paddle enters the water behind the seat. The upper arc is under the guard.
  const wheel = [-0.98, 0.22, near * 0.59]
  for (let i = 0; i < 4; i++) {
    const a = phase + i * Math.PI / 2
    const h = wheel[1] + 0.27 * Math.sin(a)
    const tip = [wheel[0] + 0.27 * Math.cos(a), Math.max(0, h), wheel[2]]
    stroke([wheel, tip], null, pencil.shadow, 1.1)
    if (h < 0.05) {
      const [wx, wy] = project(tip)
      oval([wx, wy], 5.4, 1.1, null, pencil.glint, (0.05 - h) * 6)
    }
  }
  stroke([[-1.29, 0.24, wheel[2]], [-1.23, 0.43, wheel[2]], [-1.06, 0.52, wheel[2]], [-0.87, 0.5, wheel[2]], [-0.71, 0.38, wheel[2]], [-0.68, 0.24, wheel[2]]], pencil.board, pencil.shadow, 0.65)
}
