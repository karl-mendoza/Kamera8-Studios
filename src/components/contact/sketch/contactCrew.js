import { add, joint, mix } from '../lake/paddling'
import { smooth, clamp } from '../../sketch/rig'
import { PEOPLE } from './contactScene'

const LOOP = 28
const CYCLE = 2 * Math.PI / LOOP

// A shot list with eased holds. All movement is evaluated from the scene clock,
// so the hands, lens and couple stay in the same pose across a change of view.
function beat(t, from, to, fade) {
  return smooth(clamp((t - from) / fade, 0, 1)) * smooth(clamp((to - t) / fade, 0, 1))
}

// Local coordinates in hundredths of standing height, facing the subject.
// Both renderers use the same joints and costume profiles.
function figure(name, facing, paint) {
  const { x, y, height } = PEOPLE[name]
  const k = height / 100
  const point = ([u, v, z = 0]) => [x + facing * k * u, y - k * v, k * z]
  const part = (kind, a, b, w, d, colour) => paint(kind, point(a), point(b), k * w, k * d, colour, name)
  const oval = ([u, v, z = 0], rx, ry, rz, colour) =>
    part('oval', [u, v - ry, z], [u, v + ry, z], rx, rz, colour)
  const bar = (a, b, r, colour) => part('bar', a, b, r, r, colour)
  const cloth = (a, b, r, colour) => part('cloth', a, b, r, r, colour)
  const box = (a, b, r, d, colour) => part('box', a, b, r, d, colour)

  function head(neck, angle, hat, bun) {
    const at = (u, v, z = 0) => add(neck, [u * Math.cos(angle) + v * Math.sin(angle), v * Math.cos(angle) - u * Math.sin(angle), z])
    bar(at(0, -2), at(0, 6), 2.6, 'skin')
    oval(at(0, 7), 5.1, 6.7, 4.7, 'skin')
    oval(at(4.6, 6.2), 1.35, 0.92, 0.98, 'skin')
    oval(at(-2.6, 8.7), 3.65, 5.7, 5.05, 'hair')
    oval(at(0, 11.6), 5.23, 2.9, 5, 'hair')
    if (bun) oval(at(-5.6, 7.6), 3.45, 3.9, 3.8, 'hair')
    oval(at(3.55, 7.6, 3.45), 0.64, 0.48, 0.55, 'hair')
    bar(at(3.5, 4.4, 3.8), at(4.6, 4.05, 2.6), 0.28, 'strap')
    oval(at(-1.7, 6.3, 4.64), 0.91, 1.41, 0.65, 'skin')
    if (hat) {
      oval(at(-0.7, 11.4), 6.3, 3.9, 5.7, 'cap')
      bar(at(-3, 10.7, 4.75), at(9.3, 9.4, 1.8), 0.82, 'cap')
    }
  }

  function legs(hip, stride, crouch, colour) {
    for (const side of [-1, 1]) {
      const root = add(hip, [side * 1.1, 0, side * 4])
      const foot = [side * stride, 3, side * 5]
      const knee = joint(root, foot, [1, 0, side * 0.2], 24, 24)
      cloth(root, knee, 5.14, colour)
      cloth(knee, foot, 3.94, colour)
      oval(add(foot, [1.9, -1.25, 0]), 6.25, 2.1, 3.25, 'gear')
      bar(add(foot, [-3, -2.4, 2]), add(foot, [7, -2.4 + crouch, 2]), 0.7, 'gear-light')
    }
  }

  function arm(neck, hand, side, colour, bare = false) {
    const shoulder = add(neck, [-1.25, -3.7, side * 7.2])
    const elbow = joint(shoulder, hand, [-0.17, -1, side * 0.3], 17, 17.5)
    const radius = bare ? 1.95 : 3.5
    cloth(shoulder, elbow, radius, colour)
    cloth(elbow, hand, radius * 0.81, colour)
    oval(hand, 2.1, 2.46, 1.7, 'skin')
  }
  return { head, legs, arm, part, oval, bar, box }
}

function cameraCrew(t, video, paint) {
  const name = video ? 'videographer' : 'photographer'
  const { head, legs, arm, part, oval, bar, box } = figure(name, video ? -1 : 1, paint)
  const review = video ? beat(t, 8, 13, 1.5) : beat(t, 5, 9, 1)
  const direct = video ? 0 : beat(t, 9.6, 13.5, 1.15)
  const low = video ? 0 : beat(t, 15, 23.5, 2.1)
  const up = video ? beat(t, 17, 23, 1.4) : 0
  const breath = Math.sin(9 * CYCLE * t + (video ? 1 : 0))
  const hip = [-2 - 7 * low, 49 - 18 * low + 0.36 * breath, 0]
  const lean = (video ? 0.29 - 0.23 * up + 0.08 * review : 0.155 + 0.32 * low - 0.14 * direct) + 0.013 * breath
  const neck = add(hip, [35.5 * Math.sin(lean), 35.5 * Math.cos(lean), 0])
  const lens = video ? [(PEOPLE.videographer.x - PEOPLE.tripod.x) * 100 / PEOPLE.videographer.height, 81, 0]
    : add(neck, [10.7 + review * 7.6, 6 - 17 * review - 18 * direct, 1])
  const pan = video ? 0.12 * Math.sin(2 * CYCLE * t) : -0.035 + 0.22 * review + 0.32 * direct + low * 0.14
  const cam = (u, v, z = 0) => add(lens, [u * Math.cos(pan) - v * Math.sin(pan), u * Math.sin(pan) + v * Math.cos(pan), z])
  legs(hip, video ? 8 : 11.4, low, 'trousers')
  if (video) {
    // The pan head stays over the tripod's centre while the lens tilts.
    for (const [dx, dz] of [[-15,-8],[17,-6],[3,12]]) {
      const foot = [lens[0] + dx, 0, dz]
      const socket = add(lens, [0, -9, 0])
      bar(socket, foot, 0.86, 'gear')
      bar(socket, mix(socket, foot, 0.51), 1.31, 'gear-light')
      oval(foot, 1.5, 0.85, 1.57, 'gear')
    }
    bar(lens, add(lens, [0, -10, 0]), 2.42, 'gear')
    bar(cam(-2,-4,3), cam(-15,-11,4), 0.95, 'gear')
  }
  arm(neck, cam(video ? -13 : 9, video ? -11 : -4, -3), -1, 'jacket')
  part('coat', hip, neck, 8.5, 10.4, 'jacket')
  bar(add(hip, [-6, 4, 6]), add(neck, [3, -1, 8]), 0.87, 'strap')
  bar(add(hip, [-5, 2, 6]), add(hip, [6, 2, 6]), 0.91, 'gear')
  box(add(hip, [-5, 1, 8]), add(hip, [-5, 7, 8]), 3.6, 2.5, 'gear')
  head(neck, video ? 0.32 + review * 0.25 - up * 0.43 : 0.16 + 0.48 * review - direct * 0.2, !video, video)
  if (!video) {
    bar(add(neck, [0, -1, 5]), cam(-1, 1, 3), 0.56, 'gear')
    bar(cam(0, -4, 3), mix(cam(0, -4, 3), hip, 0.48), 0.52, 'strap')
  }
  const length = video ? 19 : 16
  box(cam(-4, 0), cam(5, 0), 4.5, 4.9, 'gear')
  box(cam(-3, 5), cam(2, 5), 1.25, 3.5, 'gear')
  bar(cam(4, 0), cam(length, 0), 3.6, 'gear')
  for (const at of [7, 10, length - 1]) bar(cam(at,0), cam(at + 0.79,0), 3.92, 'gear-light')
  bar(cam(length,0), cam(length + 0.68,0), 3.2, 'glass')
  if (video) {
    bar(cam(-3,3), cam(-7,9), 0.64, 'gear')
    box(cam(-8,6), cam(-7,13), 1.15, 4.6, 'gear')
    bar(cam(-8.9,7,3), cam(-8.2,12,3), 0.52, 'glass')
    bar(cam(1,7), cam(8,7), 0.92, 'gear-light')
  } else {
    const glint = Math.max(...[2, 4.3, 14.4, 18.6, 21.7, 25].map((s) => beat(t, s, s + 0.38, 0.19)))
    if (glint > 0) oval(cam(length, 1.6, 2.8), 1.75 * glint, 1.75 * glint, 0.8, 'glint')
  }
  const hand = video ? cam(-4.6, 0, 4) : mix(cam(0, 0, 5), add(neck, [25, 12 + 2 * Math.sin(4 * t), 6]), direct)
  arm(neck, hand, 1, 'jacket-light')
}

function wedding(t, paint) {
  const her = figure('bride', 1, paint)
  const him = figure('groom', -1, paint)
  const close = beat(t, 1.1, 11.7, 2)
  const kiss = beat(t, 3.5, 7.6, 1.8)
  const dip = beat(t, 16, 23, 2.6)
  const wind = Math.sin(7 * CYCLE * t) + 0.35 * Math.sin(16 * CYCLE * t)
  const waist = [0.9 + close, 58 - 2.7 * dip, 0]
  const neck = [2 + close * 1.6 - 9.8 * dip, 85 - 4.9 * dip, 0]
  const hips = [1 + 2 * dip, 50 - 4.5 * dip, 0]
  const collar = [1.5 + 1.18 * close + 0.89 * kiss + 10 * dip, 84 - 4.8 * kiss - 8.1 * dip, 0]
  const partner = ([x,y,z]) => [(18 - x) / 1.1, y / 1.1, z]
  him.legs(hips, 5.6, dip, 'suit')
  him.arm(collar, partner(add(neck, [-1,-10,-5])), -1, 'suit')
  him.part('coat', hips, collar, 7.9, 10.4, 'suit')
  him.bar(add(collar,[4,0,5]), add(collar,[5,-10,6]), 1.3, 'gown')
  him.oval(add(collar, [5,-2,7]), 2.15, 1.07, 1.2, 'gear')
  him.oval(add(collar, [3,-6,9]), 1.5, 1.35, 1.4, 'fireweed')
  him.head(collar, 0.09 + 0.21 * kiss + 0.23 * dip, false, false)
  her.part('veil', add(neck,[-5,10,-2]), [-21 - 2.4 * wind - 6 * dip, 36 + 3.1 * wind, -4], 8.5, 2, 'gown')
  her.part('gown', [-1, 0, 0], waist, 16.7, 13, 'gown')
  her.oval([-12 - 1.2 * wind, 1.4, -1], 16, 2.23, 8, 'gown')
  her.part('coat', waist, neck, 6.9, 8.7, 'gown')
  her.head(neck, 0.02 + 0.11 * kiss - 0.28 * dip, false, true)
  him.arm(collar, partner(add(waist, [-3, 4, 8])), 1, 'suit')
  her.arm(neck, [15 - 7.5 * dip, 78 + close * 4 - dip * 5, 11], 1, 'skin', true)
}

export function drawCrew(t, paint) {
  const time = ((t % LOOP) + LOOP) % LOOP
  wedding(time, paint)
  cameraCrew(time, false, paint)
  cameraCrew(time, true, paint)
}
