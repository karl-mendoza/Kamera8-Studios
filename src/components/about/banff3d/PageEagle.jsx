import { useEffect, useRef } from 'react'
import {
  AddEquation,
  AgXToneMapping,
  CanvasTexture,
  CustomBlending,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
  ZeroFactor,
} from 'three'
import { pageNearness } from '../banffEagleModel'
import { createEagleRig, readyPose } from './eagleRig'
import { SUN } from './layout'
import { createHeldTrout } from './troutModel'

/** How far round the eagle its window reaches, in its own lengths (a metre of it): its wings spread wide, and a little more. */
const REACH = 1.2
/** Its window grows and shrinks by so many pixels at a time, so it is not made afresh every frame. */
const STEP = 64

/**
 * While the title's word is behind it, the word, drawn so as to clear what of
 * the eagle lies over it (as the drawing's mask does: see PageEagle in
 * BanffSketch.jsx), but for its feet, drawn after.
 */
function wordMask() {
  const element = typeof document === 'undefined' ? null : document.createElement('canvas')
  let texture = element ? new CanvasTexture(element) : null
  const material = new MeshBasicMaterial({
    map: texture,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: ZeroFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendEquationAlpha: AddEquation,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
  })
  const mesh = new Mesh(new PlaneGeometry(1, 1), material)
  mesh.renderOrder = 1
  mesh.frustumCulled = false
  let drawn = ''
  return {
    mesh,
    show(place, standing, dpr) {
      const set = place?.word
      mesh.visible = Boolean(element && set && standing > 0)
      if (!mesh.visible) return
      const { spot } = place
      // As far round the letter as the bird's wings can reach, as the drawing's mask.
      const around = spot.cap * 2.6
      const left = spot.x - around
      const top = spot.y - around
      const side = around * 2
      const pixels = Math.max(2, Math.ceil(side * dpr))
      const key = [set.text, set.x, set.y, set.size, set.family, set.weight, set.style, set.spacing, left, top, pixels].join('|')
      if (key !== drawn) {
        if (element.width !== pixels) {
          element.width = pixels
          element.height = pixels
          texture.dispose()
          texture = new CanvasTexture(element)
          material.map = texture
        }
        drawn = key
        const g = element.getContext('2d')
        const k = pixels / side
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, pixels, pixels)
        g.setTransform(k, 0, 0, k, -left * k, -top * k)
        g.font = `${set.style} ${set.weight} ${set.size}px ${set.family}`
        if ('letterSpacing' in g) g.letterSpacing = set.spacing === 'normal' ? '0px' : set.spacing
        g.fillStyle = '#fff'
        g.strokeStyle = '#fff'
        g.lineWidth = 0.6
        g.fillText(set.text, set.x, set.y)
        g.strokeText(set.text, set.x, set.y)
        texture.needsUpdate = true
      }
      material.opacity = standing
      mesh.position.set(spot.x, -spot.y, 0)
      mesh.scale.set(side, side, 1)
    },
    dispose() {
      mesh.geometry.dispose()
      material.dispose()
      texture?.dispose()
    },
  }
}

/**
 * The eagle over the page in three dimensions, while the scene is seen in 3D:
 * the rig of eagleRig.js, posed every frame as the drawing poses its own
 * (banffPerch.js), drawn on a canvas of its own in the page's layer, just
 * large enough round it, that goes where it goes. Lit as the scene is, by its
 * sun and sky, it casts shadows on itself; the trout it carries off is in its
 * talons; standing on the title, what of it hangs behind the word is cleared,
 * as the drawing's is.
 *
 * Once it is ready, the drawing's life draws it (`link.current.pageEagle`,
 * see BanffSketch) in place of its own, while it is `showing`; `onReady` says
 * whether it can.
 */
export function PageEagle({ layer, atmosphere, link, showing, theme, still, onReady }) {
  const shown = useRef(showing)
  const told = useRef(onReady)
  const api = useRef(null)
  useEffect(() => {
    told.current = onReady
  }, [onReady])

  useEffect(() => {
    if (!layer || !link) return undefined
    // Begun a moment later, so that a mount undone at once (React's StrictMode, in development) never makes a
    // WebGL context only to throw it away while its shaders are still compiling.
    let stop = null
    const timer = setTimeout(() => {
      stop = startEagle({ layer, link, atmosphere, api, told, shown })
    }, 0)
    return () => {
      clearTimeout(timer)
      stop?.()
    }
  }, [layer, link, atmosphere])

  // Shown only under the 3D view; else the drawing's own eagle is.
  useEffect(() => {
    shown.current = showing
    if (!showing) api.current?.hide()
  }, [showing])

  // With nothing moving, a change of theme is drawn at once.
  useEffect(() => {
    const last = api.current?.last
    if (!still || !last) return
    atmosphere.set(theme)
    api.current.draw(last.perch, last.place)
  }, [theme, still, atmosphere])

  return null
}

/**
 * Make the eagle's own renderer, scene and lights in the art `layer`, and ready it; returns how to undo all of it.
 * `api`, `told` and `shown` are PageEagle's refs: what draws it, whom to tell it is ready, whether it is shown.
 */
function startEagle({ layer, link, atmosphere, api, told, shown }) {
  let renderer
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
  } catch {
    return null
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(dpr)
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = AgXToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { position: 'absolute', left: '0', top: '0', pointerEvents: 'none', visibility: 'hidden' })
  layer.appendChild(canvas)

  const scene = new Scene()
  const rig = createEagleRig()
  rig.setShadows(true, true)
  const held = createHeldTrout()
  held.mesh.castShadow = true
  held.mesh.receiveShadow = true
  rig.carried.add(held.root)
  // Its feet close over the letter's edge: drawn after the word clears what is behind it.
  for (const each of rig.feet) each.renderOrder = 2
  const mask = wordMask()
  const sun = new DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 2
  const sky = new HemisphereLight()
  scene.add(rig.root, mask.mesh, sun, sun.target, sky)
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, 40000)
  camera.position.set(0, 0, 20000)

  let size = 0
  let showingNow = false
  let lost = false
  const hide = () => {
    if (!showingNow) return
    canvas.style.visibility = 'hidden'
    showingNow = false
  }

  /** Light it as the scene is lit now; from the scene's sun, round it (`reach` pixels about `[x, y]`), so it shadows itself. */
  const light = (x, y, reach) => {
    const { live } = atmosphere
    renderer.toneMappingExposure = live.exposure
    sun.color.copy(live.sun)
    sun.intensity = live.sunStrength
    sky.color.copy(live.sky)
    sky.groundColor.copy(live.ground)
    sky.intensity = live.ambient
    rig.setNight(live.night)
    const away = reach * 4
    sun.target.position.set(x, y, 0)
    sun.position.set(x + SUN[0] * away, y + SUN[1] * away, SUN[2] * away)
    sun.target.updateMatrixWorld()
    const shadow = sun.shadow.camera
    if (shadow.right !== reach) {
      Object.assign(shadow, { left: -reach, right: reach, top: reach, bottom: -reach, near: away - reach * 2, far: away + reach * 2 })
      shadow.updateProjectionMatrix()
      // About a texel and a half of its map, away from each surface, so it never shadows itself where it should not.
      sun.shadow.normalBias = (reach * 2 * 1.5) / 1024
      sun.shadow.bias = -0.0004
    }
  }

  /** Draw the eagle as the drawing has it (`perch`: see banffPerch.js), on the page as it lies (`place`: see banffPage.js). */
  function draw(perch, place) {
    own.last = { perch, place }
    if (lost || !shown.current || !perch?.visible || !perch.pose) {
      hide()
      return
    }
    const { state, seen } = perch.pose
    const { metre, below = 0 } = seen
    const { at } = state
    const near = pageNearness(at[2], metre)
    rig.pose(state, seen)
    rig.root.position.set(at[0], at[1], 0)
    rig.root.rotation.set(-below, 0, 0)
    rig.root.scale.setScalar(near)

    // Its window, round it and what it carries.
    let reach = REACH * metre * near
    const caught = perch.held?.pose
    held.root.visible = Boolean(caught)
    if (caught) {
      held.pose(caught, at)
      const { frame } = caught
      const r = [frame.at[0] - at[0], frame.at[1] - at[1], frame.at[2] - at[2]]
      const across = near * r[0]
      const up = near * (r[1] * Math.cos(below) - r[2] * Math.sin(below))
      reach = Math.max(reach, Math.max(Math.abs(across), Math.abs(up)) + 0.65 * Math.hypot(...frame.f) * near)
    }
    const side = Math.ceil((reach * 2 + 16) / STEP) * STEP
    if (side !== size) {
      size = side
      renderer.setSize(side, side, false)
      canvas.style.width = `${side}px`
      canvas.style.height = `${side}px`
    }
    const left = Math.round(at[0] - side / 2)
    const top = Math.round(-at[1] - side / 2)
    canvas.style.transform = `translate3d(${left}px, ${top}px, 0)`
    Object.assign(camera, { left, right: left + side, top: -top, bottom: -(top + side) })
    camera.updateProjectionMatrix()

    mask.show(place, perch.standing ?? 0, dpr)
    light(at[0], at[1], side / 2)
    renderer.render(scene, camera)
    if (!showingNow) {
      canvas.style.visibility = 'visible'
      showingNow = true
    }
  }
  // What the drawing's life (and this component) draw it by; and the drawing's side of the link, as it is now.
  const own = { draw, hide, last: null }
  api.current = own
  const shared = link.current

  // Ready it once, every part out (its legs, its catch, the word), so nothing is first compiled as it flies.
  const ready = readyPose(100)
  rig.pose(ready.state, ready.seen)
  held.pose({ frame: { at: [0, -40, 0], f: [40, 0, 0], l: [0, 0, -40], u: [0, 40, 0] }, bend: 0.2, sag: 0.1, phase: 0, amp: 0.5 }, [0, 0, 0])
  Object.assign(camera, { left: -150, right: 150, top: 150, bottom: -150 })
  camera.updateProjectionMatrix()
  light(0, 0, 150)
  renderer.setSize(STEP, STEP, false)
  let cancelled = false
  const begin = () => {
    if (cancelled || lost) return
    renderer.render(scene, camera)
    shared.pageEagle = own
    told.current?.(true)
  }
  renderer.compileAsync(scene, camera).then(begin, begin)

  const onLost = (event) => {
    event.preventDefault()
    lost = true
    hide()
    if (shared.pageEagle === own) shared.pageEagle = null
    told.current?.(false)
  }
  canvas.addEventListener('webglcontextlost', onLost)

  return () => {
    cancelled = true
    canvas.removeEventListener('webglcontextlost', onLost)
    if (shared.pageEagle === own) shared.pageEagle = null
    told.current?.(false)
    rig.dispose()
    held.dispose()
    mask.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
    if (api.current === own) api.current = null
  }
}
