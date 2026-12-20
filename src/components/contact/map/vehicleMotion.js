import { Euler, MathUtils, Quaternion } from 'three'
import { WHEEL_RADIUS } from './van'

// Local glTF coordinates: the axles run along X, Y is up, and the nose points along Z.
// Transforms are reused by the map each frame and need no renderer or animation loop.
export function createVehicleMotion() {
  const chassis = new Quaternion()
  const front = new Quaternion()
  const rear = new Quaternion()
  const angles = new Euler(0, 0, 0, 'YXZ')
  let spin = 0
  let steer = 0
  let speed = 0
  let pitch = 0
  let roll = 0
  let lift = 0
  let roadPhase = 0

  return {
    chassis, front, rear,
    get lift() { return lift },
    update(dt, metres, scale, bend) {
      if (dt <= 0) return
      // The map enlarges the SUV with zoom. Use the displayed tyre radius for rolling contact.
      const travel = metres / Math.max(1, scale)
      spin = (spin + travel / WHEEL_RADIUS) % (2 * Math.PI)
      steer = MathUtils.damp(steer, MathUtils.clamp(bend, -0.55, 0.55), 10, dt)
      front.setFromEuler(angles.set(spin, steer, 0))
      rear.setFromEuler(angles.set(spin, 0, 0))

      const nextSpeed = MathUtils.damp(speed, travel / dt, 7, dt)
      const acceleration = (nextSpeed - speed) / dt
      speed = nextSpeed
      pitch = MathUtils.damp(pitch, MathUtils.clamp(-0.004 * acceleration, -0.045, 0.055), 6, dt)
      roll = MathUtils.damp(roll, MathUtils.clamp(steer * speed * 0.013, -0.07, 0.07), 7, dt)
      chassis.setFromEuler(angles.set(pitch, 0, roll))
      roadPhase = (roadPhase + travel * 0.8) % (2 * Math.PI)
      lift = MathUtils.damp(lift, 0.022 * Math.sin(roadPhase) * Math.min(speed / 4, 1), 8, dt)
    },
  }
}
