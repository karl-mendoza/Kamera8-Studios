/**
 * The people of the Weddings scene's three moments in 3D (and the golden
 * hour's lanterns), each modelled from their `look` (weddingPeople.js) and
 * stood where the drawing stands them (their `place`): as far ahead and
 * across, as tall, turned to us if they face us. Each comes in as the pen
 * draws them in the drawing, from when it reaches them until their colours are
 * washed in; their parts move from then as the drawing's do (weddingMotion.js),
 * and the last moment's people fade as the next come in, over the drawing's
 * own time, all by the drawing's clock (WeddingSketch's useWeddingClock).
 */
import { Group, Mesh } from 'three'
import { clamp } from '../../sketch/pencil'
import { aliveAt, cubicBezier, drawnAt, LEAVE, leadOf, poseAt, swayOf } from '../weddingMotion'
import { LANTERN, MOMENTS } from '../weddingScene'
import { sheerMaterial, surfaceMaterial } from './weddingMaterials'
import { modelOf } from './weddingPeople'

const DEG = Math.PI / 180

/** The drawing's ease (WeddingSketch's Gathering, sk-fade). */
const EASE = cubicBezier(0.4, 0, 0.2, 1)

/** How long after their colours wash in a figure is wholly there (seconds): the wash takes about as long. */
const SETTLE = 0.6

/**
 * Which moments are shown, by the drawing's clock: the moment of the turn it
 * is (`t` seconds into it, drawn `lead` beats after it began), and the last
 * one, fading over LEAVE as this one comes in (`fade`: how much is left). With
 * reduced motion, only the first, finished and still.
 */
export function stageOf(clock, still) {
  if (still || !clock) return [{ name: MOMENTS[0], t: Infinity, lead: 0, fade: 1, still: true }]
  const now = clock.read()
  const shown = [{ name: MOMENTS[clock.turn % MOMENTS.length], t: now - clock.turnAt, lead: leadOf(clock.turn), fade: 1, still: false }]
  if (clock.last) {
    const gone = (now - clock.turnAt) / LEAVE
    if (gone < 1) shown.push({ name: MOMENTS[clock.last.turn % MOMENTS.length], t: now - clock.last.at, lead: leadOf(clock.last.turn), fade: 1 - EASE(clamp(gone, 0, 1)), still: false })
  }
  return shown
}

/** How far a figure has come in, `t` seconds into its turn: from when the pen reaches it until it is washed in. */
export function arrivalOf(figure, lead, t) {
  const from = drawnAt(figure, lead)
  const to = aliveAt(figure, lead) + SETTLE
  return EASE(clamp((t - from) / Math.max(0.1, to - from), 0, 1))
}

/** How big a figure stands: anyone the drawing draws for 1.7 m, to their height; the bride and groom as they are; a lantern, its size. */
export function scaleOf(figure) {
  const { look, place } = figure
  if (look.kind === 'lantern') return look.big ? LANTERN.big : 1
  return place.scale ? place.height / 1.7 : 1
}

/** Someone (or a lantern) in the world: their model's pieces in place, each part about its pivot, ready to fade and move. */
function personOf(figure, air, detail) {
  const { shape, away } = modelOf(figure.look, detail)
  const pieces = shape.finish()
  const material = surfaceMaterial(air, { both: true })
  material.forceSinglePass = true
  const sheer = sheerMaterial(air, figure.look.kind === 'lantern' ? 0.36 : 0.5)
  sheer.forceSinglePass = true
  const { X, Z } = figure.place
  const root = new Group()
  root.position.set(X, 0, -Z)
  // Those who face us turn to face us, as the drawing draws them; those facing away face the arbour, as their chairs do.
  root.rotation.y = away ? 0 : Math.atan2(-X, Z)
  root.scale.setScalar(scaleOf(figure))
  const sway = new Group()
  root.add(sway)
  const nodes = new Map([['body', sway]])
  const meshes = []
  const moving = []
  for (const [id, piece] of pieces) {
    const mesh = new Mesh(piece.geometry, piece.sheer ? sheer : material)
    mesh.castShadow = !piece.sheer
    mesh.receiveShadow = true
    if (piece.sheer) mesh.renderOrder = 1
    meshes.push(mesh)
    if (id === 'body') {
      sway.add(mesh)
      continue
    }
    const parent = piece.parent ?? 'body'
    const from = parent === 'body' ? [0, 0, 0] : pieces.get(parent).pivot
    const node = new Group()
    node.position.set(piece.pivot[0] - from[0], piece.pivot[1] - from[1], piece.pivot[2] - from[2])
    node.add(mesh)
    nodes.get(parent).add(node)
    nodes.set(id, node)
    const motion = figure.parts.find((part) => part.id === id)
    if (motion) moving.push({ node, motion })
  }
  return { figure, root, sway, meshes, moving, material, sheer, swaying: swayOf(figure), shadows: true }
}

/**
 * Every moment's people, built a moment at a time (`pause` lets the page go
 * on between them), each moment hidden until it is shown.
 */
export async function weddingCast(scene, air, { detail = 1, pause = async () => {} } = {}) {
  const group = new Group()
  group.name = 'cast'
  const moments = {}
  for (const name of MOMENTS) {
    const crowd = new Group()
    crowd.name = name
    crowd.visible = false
    const people = []
    for (const figure of scene.moments[name].figures) {
      const person = personOf(figure, air, detail)
      crowd.add(person.root)
      people.push(person)
      await pause()
    }
    group.add(crowd)
    moments[name] = { crowd, people }
  }
  const pose = { turn: 0, sx: 1, sy: 1 }

  /** Someone as they are `t` seconds into their moment's turn, drawn `lead` beats in, `fade` of them left. */
  const place = (person, { t, lead, fade, still }) => {
    const { figure, root, sway, meshes, moving, material, sheer, swaying } = person
    const opacity = still ? 1 : arrivalOf(figure, lead, t) * fade
    root.visible = opacity > 0.003
    if (!root.visible) return
    material.opacity = opacity
    sheer.opacity = sheer.userData.opacity * opacity
    // A figure only half there casts no shadow yet (nor one leaving).
    const shadows = opacity > 0.5
    if (shadows !== person.shadows) {
      person.shadows = shadows
      for (const mesh of meshes) mesh.castShadow = shadows && mesh.material === material
    }
    const alive = aliveAt(figure, lead)
    for (const { node, motion } of moving) {
      if (still) poseAt(motion, Infinity, 0, pose)
      else poseAt(motion, alive, t, pose)
      node.rotation.z = -pose.turn * DEG
      node.scale.set(pose.sx, pose.sy, 1)
    }
    if (swaying) {
      if (still) poseAt(swaying, Infinity, 0, pose)
      else poseAt(swaying, alive, t, pose)
      sway.rotation.z = -pose.turn * DEG
    }
  }

  return {
    group,
    moments,
    /** Everyone as the drawing has them on its stage (stageOf). */
    update(stage) {
      for (const name of MOMENTS) {
        const shown = stage.find((entry) => entry.name === name)
        const { crowd, people } = moments[name]
        crowd.visible = Boolean(shown)
        if (shown) for (const person of people) place(person, shown)
      }
    },
    dispose() {
      group.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose?.()
      })
    },
  }
}
