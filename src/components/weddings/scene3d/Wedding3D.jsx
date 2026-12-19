import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AgXToneMapping, Object3D } from 'three'
import { CameraRig } from '../../about/banff3d/CameraRig'
import { adjustResolution, qualityFor } from '../../sketch/sceneQuality'
import { meadowHeight, weddingLimits, weddingViews } from '../weddingViews'
import { cubicBezier } from '../weddingMotion'
import { ARBOUR_Z } from '../weddingScene'
import { createMood } from './weddingLight'
import { createAir, fitLens, weddingCamera } from './weddingSpace'
import { createWeddingWorld } from './weddingWorld'

/**
 * Compiles every shader the scene needs off the main thread where the browser
 * can (KHR_parallel_shader_compile), so the page goes on moving meanwhile.
 * Resolves once they are all ready to draw with.
 */
function compileScene(gl, scene, camera) {
  const programs = []
  for (const material of gl.compile(scene, camera)) {
    const program = gl.properties.get(material).currentProgram
    if (program) programs.push(program)
  }
  return new Promise((resolve) => {
    const check = () => {
      if (programs.every((program) => program.isReady())) resolve()
      else setTimeout(check, 16)
    }
    check()
  })
}

/** The light changes as the drawing's does when its moment changes (.wd-light: 3.2 s, eased), and quickly with the theme. */
const MOOD_TIME = 3.2
const THEME_TIME = 0.45
const easeLight = cubicBezier(0.4, 0, 0.2, 1)

/** Where the sun's shadows are worked out: over the ceremony, from the nearest chairs to beyond the arbour. */
const CEREMONY = [0.2, 0, -(ARBOUR_Z + 3.9) / 2]
const SHADOW_REACH = 9.5

function Scene({ wedding, clock, active, still, theme, moment, quality, compiled, onCompiled, onReady }) {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  const invalidate = useThree((state) => state.invalidate)
  const [air] = useState(createAir)
  const [mood] = useState(() => createMood(theme, moment))
  const [world, setWorld] = useState(null)
  const sun = useRef(null)
  const sky = useRef(null)
  const ready = useRef(false)
  const slow = useRef({ time: 0, frames: 0 })
  const change = useRef({ theme, moment, from: 0, length: 0, eased: 1 })
  const target = useMemo(() => {
    const object = new Object3D()
    object.position.set(...CEREMONY)
    return object
  }, [])

  // The world is built a piece at a time, so the page goes on moving; nothing is drawn until it and its shaders are ready.
  useEffect(() => {
    const abort = new AbortController()
    let made = null
    createWeddingWorld(wedding, quality, air, { signal: abort.signal })
      .then((value) => {
        made = value
        if (abort.signal.aborted) value.dispose()
        else setWorld(value)
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') throw error
      })
    return () => {
      abort.abort()
      made?.dispose()
    }
  }, [wedding, quality, air])

  useEffect(() => {
    if (!world) return undefined
    let current = true
    compileScene(gl, scene, camera).then(() => {
      if (current) onCompiled()
    })
    return () => {
      current = false
    }
  }, [world, gl, scene, camera, onCompiled])

  useLayoutEffect(() => {
    if (sun.current) sun.current.target = target
  }, [target])

  // A still scene has no frame loop to pick up new lighting or a return to view.
  useEffect(() => {
    if (compiled && active && still) invalidate()
  }, [compiled, active, still, theme, moment, invalidate])

  useFrame(({ gl, viewport, setDpr }, dt) => {
    if (!world) return
    // The light of the moment, eased as the drawing's is when it changes.
    const light = change.current
    if (light.theme !== theme || light.moment !== moment) {
      light.length = light.moment !== moment ? MOOD_TIME : THEME_TIME
      light.theme = theme
      light.moment = moment
      light.from = performance.now() / 1000
      light.eased = 0
    }
    if (still) mood.jump(theme, moment)
    else if (light.eased < 1) {
      const eased = easeLight(Math.min(1, (performance.now() / 1000 - light.from) / light.length))
      mood.ease(theme, moment, (eased - light.eased) / (1 - light.eased))
      light.eased = eased
    }
    if (!still) adjustResolution(slow.current, dt, viewport, setDpr)
    const live = mood.live
    sun.current.color.copy(live.sun)
    sun.current.intensity = live.sunStrength
    sun.current.position.copy(target.position).addScaledVector(live.sunDirection, 60)
    sky.current.color.copy(live.sky)
    sky.current.groundColor.copy(live.ground)
    sky.current.intensity = live.ambient
    air.set(live.air, live.density, live.sky, live.bounce)
    gl.toneMappingExposure = live.exposure
    world.light(live)
    world.update(clock.current, still)
    if (!ready.current) {
      ready.current = true
      invalidate()
      onReady()
    }
  }, -1)

  return (
    <>
      <hemisphereLight ref={sky} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize-width={quality.shadows}
        shadow-mapSize-height={quality.shadows}
        shadow-camera-left={-SHADOW_REACH}
        shadow-camera-right={SHADOW_REACH}
        shadow-camera-top={SHADOW_REACH}
        shadow-camera-bottom={-SHADOW_REACH}
        shadow-camera-near={20}
        shadow-camera-far={100}
        shadow-normalBias={0.02}
        shadow-bias={-0.0004}
      />
      <primitive object={target} />
      {world ? <primitive object={world.group} /> : null}
    </>
  )
}

/**
 * The lens kept to the canvas: the drawing's, with as much more above it as
 * the canvas is taller than the drawing (weddingCamera).
 */
function Lens() {
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    if (size.width <= 0 || size.height <= 0) return
    fitLens(camera, size.width / size.height)
    invalidate()
  }, [camera, size, invalidate])
  return null
}

/**
 * The Weddings scene in 3D (weddingWorld.js), seen through the drawing's own
 * camera (weddingSpace.js), over the drawing: so it lies exactly where the
 * drawing does. `clock` is the drawing's (WeddingSketch), `moment` its moment;
 * `still` (reduced motion) holds it at rest. `onReady` once its first frame is
 * drawn; `onError` if WebGL is lost.
 */
export default function Wedding3D({ scene: wedding, active, onError, navigation, ...props }) {
  const camera = useMemo(() => weddingCamera(), [])
  const [quality] = useState(qualityFor)
  const [compiled, setCompiled] = useState(false)
  const onCompiled = useCallback(() => setCompiled(true), [])
  const closing = useRef(false)
  useLayoutEffect(() => {
    closing.current = false
    return () => {
      closing.current = true
    }
  }, [])
  return (
    <Canvas
      camera={camera}
      frameloop={active && compiled ? (props.still ? 'demand' : 'always') : 'never'}
      dpr={quality.dpr}
      shadows="percentage"
      gl={{ antialias: true, alpha: true, stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = AgXToneMapping
        gl.domElement.addEventListener('webglcontextlost', (event) => {
          if (closing.current) return
          event.preventDefault()
          onError(event)
        })
      }}
    >
      <Lens />
      <CameraRig {...navigation} views={weddingViews} limits={weddingLimits} groundHeight={meadowHeight} fixedLens still={props.still} />
      <Scene {...props} wedding={wedding} active={active} quality={quality} compiled={compiled} onCompiled={onCompiled} />
    </Canvas>
  )
}
