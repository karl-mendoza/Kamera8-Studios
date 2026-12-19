/**
 * Where things are in a pencil sketch, and how it moves: places in the
 * drawing as shares of its box, the pen's schedule in seconds, and the
 * hooks that part its planes with scroll and pointer and keep its lines a
 * steady weight on screen (SketchKit.jsx draws with them).
 */
import { useInView, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { lineWeight, PACE, VIEW_H, VIEW_W } from './pencil'

export const VIEW_BOX = `0 0 ${VIEW_W} ${VIEW_H}`

export const pctX = (value) => `${(value / VIEW_W) * 100}%`

export const pctY = (value) => `${(value / VIEW_H) * 100}%`

export const pct = (fraction) => `${(fraction * 100).toFixed(3)}%`

/** The stretch of the drawing in view, in its own units, from the sketch's box and its stage's: on narrow screens the stage is wider than the page, and cropped. */
export function viewIn(outer, inner) {
  const left = Math.min(VIEW_W, Math.max(0, ((outer.left - inner.left) / inner.width) * VIEW_W))
  return { left, right: Math.min(VIEW_W, Math.max(left, ((outer.right - inner.left) / inner.width) * VIEW_W)) }
}

/** When a part of the drawing starts and how long it takes, from its schedule (in beats) to seconds at the drawing's pace. */
export const seconds = (beats) => `${Math.round(beats * PACE * 1000) / 1000}s`

export const timing = (at, dur) => ({ '--d': seconds(at), '--t': seconds(dur) })

/** A box of the drawing, positioned over it in percentages. */
export const boxStyle = (box) => ({ left: pctX(box.x), top: pctY(box.y), width: pctX(box.w), height: pctY(box.h) })

/** After a still has shown the finished drawing, resume the moving parts without replaying the pen. */
export function useSketchPlayback(ref, scene, reduceMotion) {
  const started = useInView(ref, { once: true, amount: 0.2 })
  const visible = useInView(ref)
  const [drawn, setDrawn] = useState(reduceMotion)
  if (reduceMotion && !drawn) setDrawn(true)
  const play = reduceMotion ? 'static' : started && scene ? 'on' : 'off'
  return { play, drawn, visible }
}

/**
 * Where the pointer rests, eased: −1 … 1 across the window. Only for a mouse
 * or trackpad, and never with reduced motion.
 */
export function usePointer(enabled) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const spring = { stiffness: 26, damping: 18, mass: 1.2 }
  const sx = useSpring(x, spring)
  const sy = useSpring(y, spring)
  useEffect(() => {
    if (!enabled || !window.matchMedia?.('(pointer: fine)').matches) return undefined
    const move = (event) => {
      x.set((event.clientX / window.innerWidth) * 2 - 1)
      y.set((event.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [enabled, x, y])
  return { x: sx, y: sy }
}

/**
 * A plane's offset: far planes lag behind the scroll and barely follow the
 * pointer; near ones move most. Scaled by `settled` (1 … 0): at 0 every plane
 * is where the drawing has it, as when the drawing is paused under its 3D view.
 */
export function useDepth(progress, pointer, scroll, drift, settled) {
  const x = useTransform([pointer.x, settled], ([value, k]) => value * -drift * k)
  const y = useTransform([progress, pointer.y, settled], ([p, v, k]) => ((p - 0.5) * 2 * scroll - v * drift * 0.45) * k)
  return { x, y }
}

/**
 * How much room the page leaves over the drawing's stage (`--sk-above` on the drawing's root, in pixels), where its
 * sky goes on up (data-sky='above'): a 3D view laid over the drawing reaches up into it too, so a view looking down
 * has the peaks rising past the drawing's top edge rather than cut off by it. None where `enabled` is false.
 */
export function useRoomAbove(ref, stageRef, enabled = true) {
  useLayoutEffect(() => {
    const root = ref.current
    const stage = stageRef.current
    if (!root || !stage) return undefined
    const measure = () => root.style.setProperty('--sk-above', `${enabled ? Math.max(0, Math.round(root.clientHeight - stage.offsetHeight)) : 0}px`)
    measure()
    if (!enabled || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [ref, stageRef, enabled])
}

/**
 * Keep the pencil lines a fine, even weight on screen however large the drawing is shown (`--sk-k` on its stage):
 * they thin a little on small screens, where the hatching packs closer, so the shading keeps its tone.
 */
export function useLineWeight(stageRef) {
  useEffect(() => {
    const node = stageRef.current
    if (!node || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      if (width > 0) node.style.setProperty('--sk-k', lineWeight(width).toFixed(2))
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [stageRef])
}
