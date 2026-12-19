import { useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MOUSE, TOUCH, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { FOV, FRAME, framingOf, viewOffset } from './frame'
import { heightAt } from './land'
import { blendOrbits, cameraAt, easeInOut, LIMITS, orbitOf, VIEWS } from './views'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/** The orbit the camera is on now, read from it and the controls. */
function currentOrbit(camera, target) {
  const offset = new Vector3().subVectors(camera.position, target)
  const distance = offset.length()
  return {
    target: target.toArray(),
    distance,
    polar: Math.acos(clamp(offset.y / distance, -1, 1)),
    azimuth: Math.atan2(offset.x, offset.z),
  }
}

/**
 * Where on the canvas straight ahead falls: for the front view, where the
 * drawing has its horizon's middle, so the scene is the drawing; for the
 * others, the middle of the open part of the scene (right of the page's text
 * on wide screens).
 */
function principalPoint(view, stage, size, wide) {
  const framing = framingOf(stage)
  if (view === 'front') return { x: framing.x, y: framing.y }
  return { x: size.width * (wide ? 0.69 : 0.5), y: stage.top + stage.height * 0.52 }
}

/**
 * The camera: the drawing's lens, framed on the canvas so the front view is
 * the drawing; orbiting under the pointer or a finger, eased; moving between
 * views when asked (`setView`), zooming (`zoom`) and returning to the view
 * (`recenter`). The page keeps its scroll: the wheel zooms only with Ctrl (or
 * ⌘) held, or in full screen; a finger moved up or down scrolls the page, and
 * across turns the view.
 */
export function CameraRig({ api, stage, view, wide, fullscreen, still, onView, onMove, views = VIEWS, limits = LIMITS, groundHeight = heightAt, fixedLens = false }) {
  const { camera, gl, size, invalidate } = useThree()
  // Restore the saved orbit before the first frame. Later choices move the existing controls.
  const [start] = useState(() => views[view] ?? views.front)
  const controls = useMemo(() => {
    const orbit = new OrbitControls(camera)
    orbit.dampingFactor = 0.08
    orbit.rotateSpeed = 0.55
    orbit.zoomSpeed = 0.8
    orbit.panSpeed = 0.7
    orbit.screenSpacePanning = false
    orbit.minPolarAngle = limits.polar[0]
    orbit.maxPolarAngle = limits.polar[1]
    orbit.minAzimuthAngle = limits.azimuth[0]
    orbit.maxAzimuthAngle = limits.azimuth[1]
    orbit.minDistance = limits.distance[0]
    orbit.maxDistance = limits.distance[1]
    if (camera.isOrthographicCamera) {
      orbit.minZoom = limits.zoom[0]
      orbit.maxZoom = limits.zoom[1]
      camera.zoom = start.zoom
      camera.updateProjectionMatrix()
    }
    orbit.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }
    orbit.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }
    orbit.target.set(...start.target)
    camera.position.set(...cameraAt(orbitOf(start)))
    orbit.update()
    return orbit
  }, [camera, start, limits])

  useLayoutEffect(() => {
    controls.connect(gl.domElement)
    return () => controls.dispose()
  }, [controls, gl])

  useEffect(() => {
    controls.enableDamping = !still
  }, [controls, still])

  const state = useRef({
    view,
    move: null,
    point: null,
    pointMove: null,
    moved: false,
  })

  // A finger moved up or down scrolls the page (unless in full screen); across, it turns the view.
  useEffect(() => {
    gl.domElement.style.touchAction = fullscreen ? 'none' : 'pan-y'
  }, [gl, fullscreen])

  // The wheel scrolls the page; with Ctrl or ⌘ held (and a trackpad's pinch), or in full screen, it zooms.
  useEffect(() => {
    const element = gl.domElement
    const wheel = (event) => {
      if (fullscreen || event.ctrlKey || event.metaKey) return
      event.stopImmediatePropagation()
      onMove?.('wheel')
    }
    element.addEventListener('wheel', wheel, { capture: true })
    return () => element.removeEventListener('wheel', wheel, { capture: true })
  }, [gl, fullscreen, onMove])

  // Moved by hand (dragged, or turned, tilted or zoomed by key or button): no longer at a view.
  const leaveView = useCallback(() => {
    const current = state.current
    current.moved = true
    if (current.view !== null) {
      current.view = null
      onView?.(null)
    }
  }, [onView])
  useEffect(() => {
    const started = () => {
      if (state.current.move) return
      leaveView()
      onMove?.('drag')
    }
    const changed = () => invalidate()
    controls.addEventListener('start', started)
    controls.addEventListener('change', changed)
    return () => {
      controls.removeEventListener('start', started)
      controls.removeEventListener('change', changed)
    }
  }, [controls, invalidate, leaveView, onMove])



  /** Move to a view: eased over a second or so (at once with reduced motion), the framing with it. */
  const goTo = useCallback(
    (name, { instant = false } = {}) => {
      const current = state.current
      const goal = orbitOf(views[name])
      current.move = {
        from: currentOrbit(camera, controls.target),
        to: goal,
        fromPoint: current.point,
        fromZoom: camera.zoom,
        name,
        time: 0,
        length: instant || still ? 0 : name === 'front' || current.view === 'front' ? 1.25 : 1.05,
      }
      controls.enabled = false
      current.view = name
      onView?.(name)
      invalidate()
    },
    [camera, controls, still, onView, invalidate, views],
  )

  useImperativeHandle(
    api,
    () => ({
      setView: (name) => goTo(name),
      recenter: () => goTo(state.current.view ?? state.current.lastView ?? 'front'),
      zoom: (factor) => {
        if (state.current.move) return
        leaveView()
        // OrbitControls scales the camera distance; magnification is its reciprocal.
        controls.dollyIn(1 / factor)
        controls.update()
        invalidate()
      },
      turn: (degrees) => {
        if (state.current.move) return
        leaveView()
        controls.rotateLeft((degrees * Math.PI) / 180)
        controls.update()
        invalidate()
      },
      tilt: (degrees) => {
        if (state.current.move) return
        leaveView()
        controls.rotateUp((degrees * Math.PI) / 180)
        controls.update()
        invalidate()
      },
      /** Back to the front view at once: the drawing's view, for handing back to it. */
      toFront: (instant) => goTo('front', { instant }),
      /** Whether the camera is at rest at the front view. */
      atFront: () => state.current.view === 'front' && !state.current.move,
    }),
    [goTo, controls, invalidate, leaveView],
  )

  // A view asked for from outside (the controls), when it differs from where the camera is going.
  useEffect(() => {
    if (view && view !== state.current.view) goTo(view)
  }, [view, goTo])

  const lens = useRef({ fov: 0, x: NaN, y: NaN, width: 0, height: 0, scale: 0 })
  useFrame((_, dt) => {
    const current = state.current
    if (!fixedLens && (!stage || stage.width <= 0)) return
    const goalPoint = fixedLens ? { x: 0, y: 0 } : principalPoint(current.view ?? current.lastView ?? 'front', stage, size, wide)
    if (current.view) current.lastView = current.view
    if (!current.point) current.point = { ...goalPoint }

    if (current.move) {
      const move = current.move
      move.time += dt
      const t = !still && move.length > 0 ? easeInOut(Math.min(1, move.time / move.length)) : 1
      const orbit = blendOrbits(move.from, move.to, t)
      if (camera.isOrthographicCamera) {
        camera.zoom = move.fromZoom * (views[move.name].zoom / move.fromZoom) ** t
        camera.updateProjectionMatrix()
      }
      controls.target.set(...orbit.target)
      camera.position.set(...cameraAt(orbit))
      camera.lookAt(controls.target)
      const from = move.fromPoint ?? goalPoint
      current.point = { x: from.x + (goalPoint.x - from.x) * t, y: from.y + (goalPoint.y - from.y) * t }
      if (t >= 1) {
        current.move = null
        controls.enabled = true
        controls.update()
      }
    } else {
      // Where no view holds it, the framing stays where it was; at a view, it follows the page's layout.
      if (current.view) current.point = goalPoint
      controls.update(dt)
      // Never into the land or the water, nor out of the valley.
      const { x, y, z } = limits.target
      controls.target.set(clamp(controls.target.x, ...x), clamp(controls.target.y, ...y), clamp(controls.target.z, ...z))
      const ground = Math.max(0, groundHeight(camera.position.x, camera.position.z)) + limits.clearance
      if (camera.position.y < ground) {
        camera.position.y = ground
        camera.lookAt(controls.target)
      }
    }

    if (current.move) invalidate()
    if (fixedLens) return

    // The lens: the drawing's, framed so straight ahead falls at the principal point.
    const framing = { ...framingOf(stage), x: current.point.x, y: current.point.y }
    const offset = viewOffset(framing, size.width, size.height)
    const last = lens.current
    if (
      last.fov !== FOV ||
      Math.abs(last.x - offset.x) > 0.01 ||
      Math.abs(last.y - offset.y) > 0.01 ||
      last.width !== size.width ||
      last.height !== size.height ||
      Math.abs(last.scale - framing.scale) > 1e-6
    ) {
      camera.fov = FOV
      camera.aspect = FRAME.width / FRAME.height
      camera.setViewOffset(offset.fullWidth, offset.fullHeight, offset.x, offset.y, offset.width, offset.height)
      camera.updateProjectionMatrix()
      Object.assign(last, { fov: FOV, x: offset.x, y: offset.y, width: size.width, height: size.height, scale: framing.scale })
    }
  })

  return null
}
