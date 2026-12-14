import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AgXToneMapping, DirectionalLight, FogExp2, HemisphereLight, PerspectiveCamera, Vector3 } from 'three'
import { ArtLayerContext } from '@/hooks/artLayerContext'
import { Bridge } from './Bridge'
import { CameraRig } from './CameraRig'
import { Clouds } from './Clouds'
import { Couple } from './Couple'
import { Deer } from './Deer'
import { EYE, FOV, FRAME } from './frame'
import { installAir } from './glsl'
import { Terrain } from './Terrain'
import { SUN } from './layout'
import { loadWorld } from './loadWorld'
import { PageEagle } from './PageEagle'
import { Plants } from './Plants'
import { createAtmosphere } from './palette'
import { Sky } from './Sky'
import { Splash } from './Splash'
import { landDetail } from './textures'
import { Trout } from './Trout'
import { NOT_REFLECTED, Water } from './Water'
import { Wildlife } from './Wildlife'
import { CENTRE } from './world'

/**
 * How much the device can draw: `high` on a desktop with a good GPU,
 * `medium` on most laptops and tablets, `low` on phones. Each sets the pixel
 * ratio, how much detail the world is built with, the shadow map and the
 * reflection's resolution.
 */
function qualityFor() {
  const narrow = window.matchMedia?.('(max-width: 767px)').matches
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const cores = navigator.hardwareConcurrency || 4
  const memory = navigator.deviceMemory || 8
  const ratio = window.devicePixelRatio || 1
  if (narrow || (coarse && cores <= 6) || memory <= 3) {
    return { tier: 'low', dpr: Math.min(ratio, 1.5), detail: 0.6, shadows: 1024, reflectionScale: 0.33, reflectionSamples: 0, plants: 0.45 }
  }
  if (coarse || cores <= 4 || memory <= 4) {
    return { tier: 'medium', dpr: Math.min(ratio, 1.6), detail: 0.8, shadows: 2048, reflectionScale: 0.4, reflectionSamples: 2, plants: 0.7 }
  }
  return { tier: 'high', dpr: Math.min(ratio, 2), detail: 1, shadows: 2048, reflectionScale: 0.5, reflectionSamples: 4, plants: 1 }
}

/** The sun (the moon, at night), low behind us on the left, casting the near shadows; and the light of the sky. */
function Lights({ atmosphere, quality }) {
  const { scene } = useThree()
  const { sun, sky } = useMemo(() => {
    const light = new DirectionalLight(atmosphere.live.sun, atmosphere.live.sunStrength)
    light.color = atmosphere.live.sun
    const centre = new Vector3(CENTRE[0], 0, CENTRE[1])
    light.position.copy(centre).addScaledVector(new Vector3(...SUN), 500)
    light.target.position.copy(centre)
    light.castShadow = true
    light.shadow.mapSize.set(quality.shadows, quality.shadows)
    const reach = 72
    Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 300, far: 720 })
    light.shadow.bias = -0.0004
    light.shadow.normalBias = 0.04
    light.shadow.radius = 2.5
    const hemisphere = new HemisphereLight(atmosphere.live.sky, atmosphere.live.ground, atmosphere.live.ambient)
    hemisphere.color = atmosphere.live.sky
    hemisphere.groundColor = atmosphere.live.ground
    return { sun: light, sky: hemisphere }
  }, [atmosphere, quality.shadows])
  useEffect(() => {
    scene.add(sun.target)
    sun.target.updateMatrixWorld()
    return () => {
      scene.remove(sun.target)
      sun.dispose()
    }
  }, [scene, sun])
  useFrame(() => {
    sun.intensity = atmosphere.live.sunStrength
    sky.intensity = atmosphere.live.ambient
  })
  return (
    <>
      <primitive object={sun} />
      <primitive object={sky} />
    </>
  )
}

/** The air, the theme's light eased in, and the frame rate watched: if drawing is slow, fewer pixels. */
function Atmosphere({ atmosphere, theme, still }) {
  const { scene, gl, setDpr, viewport } = useThree()
  const fog = useMemo(() => {
    const air = new FogExp2(atmosphere.live.fog, atmosphere.live.fogDensity)
    air.color = atmosphere.live.fog
    return air
  }, [atmosphere])
  useEffect(() => {
    scene.fog = fog
    return () => {
      scene.fog = null
    }
  }, [scene, fog])
  const slow = useRef({ time: 0, frames: 0 })
  useFrame((state, dt) => {
    if (still) atmosphere.set(theme)
    else if (atmosphere.ease(theme, 1 - Math.exp(-dt * 2.4))) state.invalidate()
    fog.density = atmosphere.live.fogDensity
    gl.toneMappingExposure = atmosphere.live.exposure
    // Every two seconds, if frames took longer than 1/40 s on average, draw at a lower pixel ratio.
    const watch = slow.current
    watch.time += Math.min(dt, 0.1)
    watch.frames += 1
    if (watch.time > 2) {
      const average = watch.time / watch.frames
      if (average > 1 / 40 && viewport.dpr > 1) setDpr(Math.max(1, viewport.dpr - 0.25))
      watch.time = 0
      watch.frames = 0
    }
  })
  return null
}

/** Tell the page once everything is compiled and drawn: then it can fade the 3D in. */
function Ready({ onReady }) {
  const { gl, scene, camera, invalidate } = useThree()
  const state = useRef({ compiled: false, frames: 0, told: false })
  useEffect(() => {
    let cancelled = false
    const done = () => {
      if (cancelled) return
      state.current.compiled = true
      invalidate()
    }
    gl.compileAsync(scene, camera).then(done, done)
    // Never wait on the compiler for long: drawing compiles anything left.
    const timer = setTimeout(done, 4000)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [gl, scene, camera, invalidate])
  useFrame((frame) => {
    const current = state.current
    if (!current.compiled || current.told) return
    current.frames += 1
    frame.invalidate()
    if (current.frames > 2) {
      current.told = true
      onReady?.()
    }
  })
  return null
}

function Scene({ world, atmosphere, theme, quality, still, link, onReady, rig }) {
  const detail = useMemo(() => landDetail(world.detail), [world])
  useEffect(() => () => detail.dispose(), [detail])
  return (
    <>
      <Atmosphere atmosphere={atmosphere} theme={theme} still={still} />
      <Lights atmosphere={atmosphere} quality={quality} />
      <Sky atmosphere={atmosphere} />
      <Clouds atmosphere={atmosphere} still={still} />
      <Terrain world={world} detail={detail} />
      <Water world={world} atmosphere={atmosphere} quality={quality} still={still} />
      <Trout atmosphere={atmosphere} still={still} link={link} />
      <Splash atmosphere={atmosphere} link={link} />
      <Plants world={world} still={still} />
      <Bridge />
      <Couple still={still} atmosphere={atmosphere} />
      <Deer still={still} atmosphere={atmosphere} />
      <Wildlife still={still} link={link} atmosphere={atmosphere} />
      <CameraRig {...rig} still={still} />
      <Ready onReady={onReady} />
    </>
  )
}

/**
 * The Banff scene in three dimensions (see the modules beside this one): the
 * drawing's river, footbridge, bride and groom, deer, forest, mountains, sky
 * and rainbow, lit and shadowed, the water mirroring it all. Seen from the
 * front, it is where the drawing is: `stage` is the drawing's box on the
 * canvas. `active` runs it; inactive, it does nothing. `api` is filled with
 * the camera's controls (CameraRig). `link` is the drawing's life (see
 * BanffSketch), which its trout, the water's rings and splashes and the
 * eagle over the range keep to. The eagle over the page is drawn in 3D too
 * (PageEagle), while `pageEagle` says so; `onEagle` hears whether it can be.
 */
export default function Banff3D({ theme, stage, active, still, view, wide, fullscreen, api, link, pageEagle = false, onView, onMove, onReady, onEagle, onError }) {
  const quality = useMemo(() => qualityFor(), [])
  // Made once: a change of theme is eased into from there (Atmosphere), not started afresh. The eagle over the page is lit by it too.
  const [atmosphere] = useState(() => createAtmosphere(theme))
  const layer = useContext(ArtLayerContext)
  const camera = useMemo(() => {
    const lens = new PerspectiveCamera(FOV, FRAME.width / FRAME.height, 0.8, 60000)
    lens.manual = true
    lens.position.set(0, EYE, 0)
    lens.layers.enable(NOT_REFLECTED)
    return lens
  }, [])
  const [world, setWorld] = useState(null)
  // The page's latest error handler: a new one never makes the world again.
  const failed = useRef(onError)
  useEffect(() => {
    failed.current = onError
  }, [onError])
  // Closing: from then on a lost context is the canvas letting its own go, not a failure. A layout
  // effect, so the flag is up before the Canvas below starts its teardown (React clears a component's
  // layout effects before its children's), however soon after that the context goes.
  const closing = useRef(false)
  useLayoutEffect(() => {
    closing.current = false
    return () => {
      closing.current = true
    }
  }, [])
  useEffect(() => {
    let cancelled = false
    installAir()
    loadWorld(quality.detail).then(
      (built) => !cancelled && setWorld(built),
      (error) => !cancelled && failed.current?.(error),
    )
    return () => {
      cancelled = true
    }
  }, [quality.detail])

  const rig = { api, stage, view, wide, fullscreen, onView, onMove }
  return (
    <>
      <Canvas
        camera={camera}
        dpr={quality.dpr}
        shadows="percentage"
        frameloop={active ? (still ? 'demand' : 'always') : 'never'}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }}
        onCreated={({ gl }) => {
          gl.toneMapping = AgXToneMapping
          gl.domElement.addEventListener('webglcontextlost', (event) => {
            if (closing.current) return
            event.preventDefault()
            failed.current?.(new Error('The 3D view lost its graphics context'))
          })
        }}
        style={{ position: 'absolute', inset: 0 }}
      >
        {world ? <Scene world={world} atmosphere={atmosphere} theme={theme} quality={quality} still={still} link={link} onReady={onReady} rig={rig} /> : null}
      </Canvas>
      {layer && link ? (
        <PageEagle layer={layer} atmosphere={atmosphere} link={link} showing={pageEagle} theme={theme} still={still} onReady={onEagle} />
      ) : null}
    </>
  )
}
