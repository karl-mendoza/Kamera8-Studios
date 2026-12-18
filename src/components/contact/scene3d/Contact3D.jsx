import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AgXToneMapping, OrthographicCamera } from 'three'
import { createAtmosphere } from '../../about/banff3d/palette'
import { adjustResolution, qualityFor } from '../../sketch/sceneQuality'
import { FRAME, WATERLINE } from '../lake/paddling'
import { createFleet } from '../lake/lakeModels'
import { LakeWater } from '../lake/LakeWater'
import { contactWorld } from './contactWorld'
import { createCrew } from './crewModels'

function sceneCamera() {
  const { x, y, scale, width, bottom, slope } = FRAME
  const camera = new OrthographicCamera(-x / scale, (width - x) / scale, y / scale, (y - bottom) / scale, 0.1, 210)
  camera.manual = true
  camera.position.set(0, slope * 105, WATERLINE * 105)
  camera.lookAt(0, 0, 0)
  return camera
}

function Scene({ clock, active, still, theme, onReady, quality }) {
  const [air] = useState(() => createAtmosphere(theme))
  const fleet = useMemo(() => createFleet(true), [])
  const crew = useMemo(() => createCrew(), [])
  const world = useMemo(() => contactWorld(quality), [quality])
  const sun = useRef(null)
  const sky = useRef(null)
  const ready = useRef(false)
  const slow = useRef({ time: 0, frames: 0 })
  const invalidate = useThree((state) => state.invalidate)
  // A still scene has no frame loop to pick up new lighting or a return to view.
  useEffect(() => {
    if (active && still) invalidate()
  }, [active, still, theme, invalidate])
  useEffect(() => () => fleet.dispose(), [fleet])
  useEffect(() => () => world.dispose(), [world])
  useEffect(() => () => crew.dispose(), [crew])
  useFrame(({ gl, viewport, setDpr }, dt) => {
    if (still) air.set(theme)
    else {
      air.ease(theme, 1 - Math.exp(-dt * 3.5))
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
        ref={sun} position={[-38, 47, 36]} castShadow
        shadow-mapSize-width={quality.shadows} shadow-mapSize-height={1024}
        shadow-camera-left={-17} shadow-camera-right={45} shadow-camera-top={14} shadow-camera-bottom={-29}
        shadow-camera-near={1} shadow-camera-far={145} shadow-normalBias={0.018} shadow-bias={-0.0002}
      />
      <primitive object={world.group} />
      <primitive object={crew.group} />
      <primitive object={fleet.group} />
      <LakeWater fleet={fleet} air={air} reflectionScale={quality.reflectionScale} />
    </>
  )
}

export default function Contact3D({ active, onError, ...props }) {
  const camera = useMemo(() => sceneCamera(), [])
  const [quality] = useState(qualityFor)
  const closing = useRef(false)
  useLayoutEffect(() => {
    closing.current = false
    return () => { closing.current = true }
  }, [])
  return (
    <Canvas
      camera={camera}
      frameloop={active ? (props.still ? 'demand' : 'always') : 'never'}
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
      <Scene {...props} active={active} quality={quality} />
    </Canvas>
  )
}
