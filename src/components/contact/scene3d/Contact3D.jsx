import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AgXToneMapping, WebGLRenderTarget } from 'three'
import { CameraRig } from '../../about/banff3d/CameraRig'
import { useSpruceForestTexture } from '@/hooks/useSpruceForestTexture'
import { createAtmosphere } from '../../about/banff3d/palette'
import { createWeatherGoal } from '../../weather/atmosphere'
import { CONTACT_WEATHER } from '../../weather/scenes'
import { useSceneWeather } from '../../weather/useSceneWeather'
import { WeatherEffects, WeatherFog } from '../../weather/Weather3D'
import { contactLimits, contactViews, lakeHeight } from '../contactViews'
import { adjustResolution, qualityFor } from '../../sketch/sceneQuality'
import { createFleet } from '../lake/lakeModels'
import { LakeWater } from '../lake/LakeWater'
import { contactWorld, fitFrame, sceneCamera, SUN } from './contactWorld'
import { createCrew } from './crewModels'

/** The frame kept to the canvas: the drawing's, with as much more above it as the canvas is taller (fitFrame). */
function Lens() {
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    if (size.width <= 0 || size.height <= 0) return
    fitFrame(camera, size.width / size.height)
    invalidate()
  }, [camera, size, invalidate])
  return null
}

/**
 * Compiles every shader the scene needs, for the screen and for what is drawn
 * to a texture (the lake's reflection, without tone mapping), off the main
 * thread where the browser can (KHR_parallel_shader_compile), so the page goes
 * on moving meanwhile. Resolves once they are all ready to draw with.
 */
function compileScene(gl, scene, camera) {
  const programs = []
  const collect = (materials) => {
    for (const material of materials) {
      const program = gl.properties.get(material).currentProgram
      if (program) programs.push(program)
    }
  }
  const offscreen = new WebGLRenderTarget(1, 1)
  const target = gl.getRenderTarget()
  gl.setRenderTarget(offscreen)
  collect(gl.compile(scene, camera))
  gl.setRenderTarget(target)
  collect(gl.compile(scene, camera))
  offscreen.dispose()
  return new Promise((resolve) => {
    const check = () => {
      if (programs.every((program) => program.isReady())) resolve()
      else setTimeout(check, 16)
    }
    check()
  })
}

function Scene({ clock, active, still, theme, onReady, quality, compiled, onCompiled }) {
  const [air] = useState(() => createAtmosphere(theme))
  const [goal] = useState(createWeatherGoal)
  const weather = useSceneWeather(still)
  // The weather's cloud lit as the scene's own light has it.
  const tones = useMemo(() => {
    const { live } = air
    return {
      lit: live.cloud,
      shaded: live.cloudShade,
      air: live.fog,
      get night() {
        return live.night
      },
    }
  }, [air])
  const fleet = useMemo(() => createFleet(true), [])
  const crew = useMemo(() => createCrew(), [])
  const forestTexture = useSpruceForestTexture()
  const world = useMemo(() => contactWorld(quality, forestTexture), [quality, forestTexture])
  const sun = useRef(null)
  const sky = useRef(null)
  const ready = useRef(false)
  const slow = useRef({ time: 0, frames: 0 })
  const invalidate = useThree((state) => state.invalidate)
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  // No frame is drawn until every shader is ready (Contact3D holds the frame loop), so none stalls the page.
  useEffect(() => {
    let current = true
    compileScene(gl, scene, camera).then(() => {
      if (current) onCompiled()
    })
    return () => {
      current = false
    }
  }, [gl, scene, camera, onCompiled])
  // A still scene has no frame loop to pick up new lighting or a return to view.
  useEffect(() => {
    if (compiled && active && still) invalidate()
  }, [compiled, active, still, theme, invalidate])
  useEffect(() => () => fleet.dispose(), [fleet])
  useEffect(() => () => world.dispose(), [world])
  useEffect(() => () => crew.dispose(), [crew])
  useFrame(({ gl, viewport, setDpr }, dt) => {
    // The theme's light, or the chosen time of day's, under the weather.
    const palette = goal.update(theme, weather.settings.time, weather.live, dt, still)
    if (still) air.set(palette)
    else {
      air.ease(palette, 1 - Math.exp(-dt * 3.5))
      adjustResolution(slow.current, dt, viewport, setDpr)
    }
    sun.current.color.copy(air.live.sun)
    sun.current.intensity = air.live.sunStrength + 0.55
    sky.current.color.copy(air.live.sky)
    sky.current.groundColor.copy(air.live.ground)
    sky.current.intensity = air.live.ambient + 0.68
    gl.toneMappingExposure = air.live.exposure
    const frame = clock.current.sample()
    fleet.pose(frame)
    crew.pose(frame.t, frame.direction)
    world.sway(frame.t)
    // The last light on the summits comes and goes slowly, as the drawing's wash does.
    world.light(air.live.night, still ? 1 : 0.86 + 0.14 * Math.sin((frame.t * Math.PI) / 19))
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
        ref={sun} position={SUN} castShadow
        shadow-mapSize-width={quality.shadows} shadow-mapSize-height={1024}
        shadow-camera-left={-17} shadow-camera-right={45} shadow-camera-top={14} shadow-camera-bottom={-29}
        shadow-camera-near={1} shadow-camera-far={145} shadow-normalBias={0.018} shadow-bias={-0.0002}
      />
      <primitive object={world.group} />
      <primitive object={crew.group} />
      <primitive object={fleet.group} />
      <LakeWater fleet={fleet} air={air} reflectionScale={quality.reflectionScale} />
      <WeatherFog weather={weather} colour={air.live.fog} scale={106} />
      <WeatherEffects weather={weather} place={CONTACT_WEATHER} quality={quality} still={still} tones={tones} />
    </>
  )
}

export default function Contact3D({ active, onError, navigation, ...props }) {
  const camera = useMemo(() => sceneCamera(), [])
  const [quality] = useState(qualityFor)
  const [compiled, setCompiled] = useState(false)
  const onCompiled = useCallback(() => setCompiled(true), [])
  const closing = useRef(false)
  useLayoutEffect(() => {
    closing.current = false
    return () => { closing.current = true }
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
        gl.localClippingEnabled = true
        gl.domElement.addEventListener('webglcontextlost', (event) => {
          if (closing.current) return
          event.preventDefault()
          onError(event)
        })
      }}
    >
      <Lens />
      <CameraRig {...navigation} views={contactViews} limits={contactLimits} groundHeight={lakeHeight} fixedLens still={props.still} />
      <Scene {...props} active={active} quality={quality} compiled={compiled} onCompiled={onCompiled} />
    </Canvas>
  )
}
