import { motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/utils/cn'
import { COUPLE, COUPLE_START, COUPLE_STILL, createCouple } from './banffCouple'
import { createHerd, DEER, HERD_LAYOUT } from './banffDeer'
import { buildScene, INK, PACE, PAPER, TIMING, VIEW_H, VIEW_W } from './banffScene'
import './banffSketch.css'

const VIEW_BOX = `0 0 ${VIEW_W} ${VIEW_H}`
const STONE = '#8b867b'
const pctX = (value) => `${(value / VIEW_W) * 100}%`
const pctY = (value) => `${(value / VIEW_H) * 100}%`
const pct = (fraction) => `${(fraction * 100).toFixed(3)}%`
/** When a part of the drawing starts and how long it takes, from its schedule (in beats) to seconds at the drawing's pace. */
const seconds = (beats) => `${Math.round(beats * PACE * 1000) / 1000}s`
const timing = (at, dur) => ({ '--d': seconds(at), '--t': seconds(dur) })

/** One pen stroke, drawn on at a steady pace when the sketch plays. */
function Stroke({ stroke }) {
  return (
    <path
      d={stroke.d}
      className="sk-draw sk-line"
      fill="none"
      stroke={stroke.color}
      strokeOpacity={stroke.opacity}
      strokeWidth={stroke.width}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ ...timing(stroke.at, stroke.dur), '--w': stroke.width, '--len': stroke.len }}
    />
  )
}

function Strokes({ list }) {
  return list.map((stroke, index) => <Stroke key={index} stroke={stroke} />)
}

/**
 * One shape of a figure (the couple, a deer, a duck): a fill, a pencil
 * outline, or both. Outlines keep their weight on screen like the other lines.
 * `part` names a shape the page redraws as the figure moves.
 */
function Shape({ shape, part, className, style }) {
  const outline = shape.line != null
  const width = shape.width ?? 0.42
  return (
    <path
      d={shape.d}
      data-part={part}
      className={cn(outline && 'sk-line', className)}
      fill={shape.fill ?? 'none'}
      fillOpacity={shape.opacity}
      stroke={outline ? (shape.stroke ?? INK) : undefined}
      strokeOpacity={shape.line}
      strokeWidth={outline ? width : undefined}
      strokeLinecap={outline ? 'round' : undefined}
      strokeLinejoin={outline ? 'round' : undefined}
      style={outline ? { '--w': width, ...style } : style}
    />
  )
}

function Shapes({ list }) {
  return list.map((shape, index) => <Shape key={index} shape={shape} />)
}

/** Fills (colour washes, paper masks) that fade in once their lines are drawn. */
function Fade({ at, dur = 1.6, children }) {
  return (
    <g className="sk-fade" style={timing(at, dur)}>
      {children}
    </g>
  )
}

/** One plane of the drawing, the full size of the scene. */
function Plane({ children }) {
  return (
    <svg viewBox={VIEW_BOX} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

/** The range beyond, pale with distance. */
export function SketchFar({ far }) {
  return (
    <Plane>
      <defs>
        <linearGradient id="sk-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.3" stopColor="#9fb0c1" stopOpacity="0" />
          <stop offset="0.8" stopColor="#9fb0c1" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      {/* Paper behind the peaks hides the clouds drifting behind them. */}
      <path d={far.fill} fill={PAPER} />
      <Fade at={TIMING.washes} dur={2.6}>
        <path d={far.fill} fill="url(#sk-far)" />
      </Fade>
      <Strokes list={far.strokes} />
    </Plane>
  )
}

/** The peaks from the photo. */
export function SketchRange({ range }) {
  return (
    <Plane>
      <defs>
        <linearGradient id="sk-rock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.25" stopColor="#8d9aa8" stopOpacity="0" />
          <stop offset="0.85" stopColor="#8d9aa8" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path d={range.fill} fill={PAPER} />
      <Fade at={TIMING.washes + 0.2} dur={2.4}>
        <path d={range.fill} fill="url(#sk-rock)" />
      </Fade>
      <Strokes list={range.strokes} />
    </Plane>
  )
}

/** The valley: forested foothills, the forest along the river and the footbridge. */
export function SketchMid({ foothills, forest, bridge }) {
  return (
    <Plane>
      <path d={foothills.fill} fill={PAPER} />
      <Fade at={TIMING.washes + 0.3} dur={2.4}>
        <path d={foothills.fill} fill="#6f8169" fillOpacity="0.12" />
      </Fade>
      <Strokes list={foothills.strokes} />

      <path d={forest.fill} fill={PAPER} />
      <Fade at={TIMING.washes + 0.4} dur={2.2}>
        <path d={forest.fill} fill="#4f6049" fillOpacity="0.17" />
      </Fade>
      <Strokes list={forest.strokes} />

      {/* The bridge's wood hides the forest behind it once it is drawn. */}
      <Fade at={TIMING.bridge + 0.6} dur={1}>
        <path d={bridge.wood} fill={PAPER} />
      </Fade>
      <Fade at={TIMING.washes + 0.6} dur={2}>
        <path d={bridge.wood} fill="#7a5b40" fillOpacity="0.3" />
      </Fade>
      <Strokes list={bridge.strokes} />
    </Plane>
  )
}

/** The river and its banks, with the bride and groom's shadow and reflection (they are drawn apart, as they move). */
export function SketchNear({ water, shore, couple }) {
  return (
    <Plane>
      <defs>
        <linearGradient id="sk-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9c8d4" stopOpacity="0.3" />
          <stop offset="1" stopColor="#b9c8d4" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <Fade at={TIMING.washes + 0.2} dur={2.4}>
        <path d={water.area} fill="url(#sk-water)" />
      </Fade>
      <Strokes list={water.strokes} />
      {/* Stones in the water hide the ripples behind them. */}
      <path d={water.stones.fill} fill={PAPER} />
      <Fade at={TIMING.washes} dur={1.6}>
        <path d={water.stones.fill} fill={STONE} fillOpacity="0.12" />
      </Fade>
      <Strokes list={water.stones.strokes} />

      <Fade at={TIMING.washes} dur={1.6}>
        <path d={shore.stoneFill} fill={STONE} fillOpacity="0.1" />
      </Fade>
      <Strokes list={shore.strokes} />

      <Stroke stroke={couple.shadow} />
      <Strokes list={couple.reflection} />
    </Plane>
  )
}

/** One tree — a tall spruce or a bare aspen — in its own small box, so it can sway cheaply. */
export function SketchTree({ tree }) {
  const { box } = tree
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      {tree.kind === 'spruce' ? (
        <>
          {/* Paper behind the boughs hides the mountains drawn behind the tree. */}
          <g className="sk-fade" style={timing(tree.at, 0.8)}>
            <path d={tree.silhouette} fill={PAPER} />
          </g>
          <Fade at={TIMING.washes + 0.6} dur={1.8}>
            <path d={tree.silhouette} fill="#4f6049" fillOpacity="0.2" />
          </Fade>
        </>
      ) : null}
      <Strokes list={tree.strokes} />
    </svg>
  )
}

/** One cloud, in its own small box so it can drift cheaply. */
export function SketchCloud({ cloud }) {
  const { box } = cloud
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      <g className="sk-fade" style={timing(cloud.start, 1.8)}>
        <path d={cloud.fill} fill={PAPER} fillOpacity="0.88" />
      </g>
      <Strokes list={cloud.strokes} />
    </svg>
  )
}

/** One bird on the wing: a few beats of its wings, then a glide. */
export function SketchBird({ birds, bird }) {
  return (
    <svg
      viewBox={birds.view}
      className="sk-flap size-full overflow-visible"
      style={{ '--p': `${bird.flap}s`, '--pd': `${-bird.phase}s` }}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={birds.d}
        className="sk-line"
        fill="none"
        stroke={INK}
        strokeOpacity={bird.opacity}
        strokeWidth={bird.width}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ '--w': bird.width }}
      />
    </svg>
  )
}

/**
 * A deer, facing right: a jointed drawing whose parts carry their names
 * (`data-part`), so the page can pose it frame by frame (banffDeer.js). The
 * legs, far pair first, each a leg and a cannon hinged at the knee or hock;
 * the body over their tops; the tail; the neck, drawn afresh between body and
 * head; and the head with its ears.
 */
export function SketchDeer({ frame }) {
  const { transforms: t, paths } = frame
  return (
    <svg viewBox={DEER.view} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      <g transform="scale(-1 1)">
        {DEER.legs.map((leg, index) => (
          <g key={index} data-part={`upper${index}`} transform={t[`upper${index}`]}>
            <Shape shape={leg.upper} />
            <g data-part={`lower${index}`} transform={t[`lower${index}`]}>
              <Shape shape={leg.lower} />
            </g>
          </g>
        ))}
        <g data-part="body" transform={t.body}>
          <Shapes list={DEER.body} />
        </g>
        <g data-part="tail" transform={t.tail}>
          <Shapes list={DEER.tail} />
        </g>
        <Shape part="neck" shape={{ d: paths.neck, fill: DEER.neck.fill }} />
        <Shape part="neckLine" shape={{ d: paths.neckLine, line: DEER.neck.line, width: DEER.neck.width }} />
        <g data-part="head" transform={t.head}>
          <g data-part="earFar" transform={t.earFar}>
            <Shape shape={DEER.farEar} />
          </g>
          <Shapes list={DEER.head} />
          <g data-part="earNear" transform={t.earNear}>
            <Shapes list={DEER.nearEar} />
          </g>
        </g>
      </g>
    </svg>
  )
}

/**
 * The bride and groom, in their own small box of the drawing: jointed
 * drawings whose parts carry their names (`data-part`), so the page can pose
 * them frame by frame (banffCouple.js). Each is drawn back to front: her veil,
 * gown, bouquet arm, the arm that reaches for him, her head; his trousers,
 * jacket, the arm that reaches for her, his head. They fade in once the bank
 * beneath them is drawn.
 */
export function SketchCouple({ frame }) {
  const { transforms: t, paths } = frame
  const { box, her, him, hair } = COUPLE
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      <Fade at={TIMING.couple} dur={1.4}>
        <g transform={COUPLE.place}>
          <g data-part="her" transform={t.her}>
            <g data-part="herVeil" transform={t.herVeil}>
              <Shape shape={her.veil} />
            </g>
            <Shapes list={her.skirt} />
            <g data-part="herUpper" transform={t.herUpper}>
              <Shapes list={her.upper} />
            </g>
            <g data-part="herArm" transform={t.herArm}>
              <Shape shape={her.arm} />
              <g data-part="herForearm" transform={t.herForearm}>
                <Shapes list={her.forearm} />
              </g>
            </g>
            <g data-part="herHead" transform={t.herHead}>
              <Shape part="herBun" shape={{ ...hair, d: paths.herBun }} />
              <Shape shape={her.face} />
              <Shape part="herHair" shape={{ ...hair, d: paths.herHair }} />
            </g>
          </g>
          <g data-part="him" transform={t.him}>
            <Shapes list={him.legs} />
            <g data-part="himUpper" transform={t.himUpper}>
              <Shapes list={him.upper} />
            </g>
            <g data-part="himArm" transform={t.himArm}>
              <Shape shape={him.arm} />
              <g data-part="himForearm" transform={t.himForearm}>
                <Shapes list={him.forearm} />
              </g>
            </g>
            <g data-part="himHead" transform={t.himHead}>
              <Shape shape={him.face} />
              <Shape part="himHair" shape={{ ...hair, d: paths.himHair }} />
            </g>
          </g>
        </g>
      </Fade>
    </svg>
  )
}

/** A duck on the river: the water it stirs stays level while the duck rocks gently on it. */
export function SketchDuck({ ducks, duck }) {
  return (
    <>
      <svg viewBox={ducks.view} className="sk-wake absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
        <Shapes list={duck.water} />
      </svg>
      <svg
        viewBox={ducks.view}
        className="sk-rock absolute inset-0 size-full overflow-visible"
        style={{ '--p': `${duck.rock}s`, '--pd': `${-duck.phase}s`, transformOrigin: duck.origin }}
        aria-hidden="true"
        focusable="false"
      >
        <Shapes list={duck.body} />
      </svg>
    </>
  )
}

/** A plane of the drawing, shifted with scroll and pointer for depth. Composited, so moving it never repaints the drawing. */
function Layer({ depth, children }) {
  return (
    <motion.div className="absolute inset-0 will-change-transform" style={depth}>
      {children}
    </motion.div>
  )
}

/** A box of the drawing, positioned over it in percentages. */
const boxStyle = (box) => ({ left: pctX(box.x), top: pctY(box.y), width: pctX(box.w), height: pctY(box.h) })

/** Build the drawing when the browser is next idle, so it never holds up the page appearing. */
function useIdleScene() {
  const [scene, setScene] = useState(() => (typeof window !== 'undefined' && 'requestIdleCallback' in window ? null : buildScene()))
  useEffect(() => {
    if (scene) return undefined
    const id = window.requestIdleCallback(() => setScene(buildScene()), { timeout: 400 })
    return () => window.cancelIdleCallback(id)
  }, [scene])
  return scene
}

/**
 * Where the pointer rests, eased: −1 … 1 across the window. Only for a mouse
 * or trackpad, and never with reduced motion.
 */
function usePointer(enabled) {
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

/** A plane's offset: far planes lag behind the scroll and barely follow the pointer; near ones move most. */
function useDepth(progress, pointer, scroll, drift) {
  const x = useTransform(pointer.x, (value) => value * -drift)
  const y = useTransform([progress, pointer.y], ([p, v]) => (p - 0.5) * 2 * scroll - v * drift * 0.45)
  return { x, y }
}

/** A figure's named parts, each with the value last written to it. */
const partsOf = (node) => Object.fromEntries([...node.querySelectorAll('[data-part]')].map((part) => [part.dataset.part, { node: part, value: null }]))

/** Write an attribute of a part, if it changed. */
function write(part, name, value) {
  if (!part || part.value === value) return
  part.node.setAttribute(name, value)
  part.value = value
}

/** Pose a figure: each part's transform, and the outlines drawn afresh each frame. */
function pose(parts, frame) {
  for (const [key, value] of Object.entries(frame.transforms)) write(parts[key], 'transform', value)
  for (const [key, value] of Object.entries(frame.paths)) write(parts[key], 'd', value)
}

/**
 * The doe and her yearling, and the bride and groom, living: while `running`,
 * every frame decides what each of them does (banffDeer.js, banffCouple.js)
 * and writes their poses straight into their drawings, not through React.
 * Paused, they wait, and carry on where they left off. The deer come and go
 * at the edges of whatever stretch of the drawing is in view.
 */
function useLife(running, { root, stage, herd, couple }) {
  const life = useRef(null)
  useEffect(() => {
    if (!running || !root.current || !stage.current || !herd.current || !couple.current) return undefined
    life.current ??= { herd: createHerd(), couple: createCouple() }
    const { herd: doeAndYearling, couple: brideAndGroom } = life.current
    const deer = [...herd.current.querySelectorAll('[data-deer]')].map((node) => ({ node, parts: partsOf(node), shown: null, at: null }))
    const pair = partsOf(couple.current)

    // The stretch of the drawing in view, in its own units: on narrow screens the stage is wider than the page, and cropped.
    const view = { left: 0, right: VIEW_W }
    const measure = () => {
      const outer = root.current?.getBoundingClientRect()
      const inner = stage.current?.getBoundingClientRect()
      if (!outer || !inner || inner.width <= 0) return
      view.left = Math.min(VIEW_W, Math.max(0, ((outer.left - inner.left) / inner.width) * VIEW_W))
      view.right = Math.min(VIEW_W, Math.max(view.left, ((outer.right - inner.left) / inner.width) * VIEW_W))
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(root.current)
    observer?.observe(stage.current)

    let last = null
    let id = 0
    const frame = (now) => {
      // Seconds since the last frame; never a leap, even after the tab was in the background.
      const dt = last === null ? 0 : Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      doeAndYearling.update(dt, view)
      doeAndYearling.members.forEach((member, index) => {
        const figure = deer[index]
        if (!figure) return
        if (figure.shown !== member.visible) {
          figure.node.style.visibility = member.visible ? 'visible' : 'hidden'
          figure.shown = member.visible
        }
        if (!member.visible) return
        // Along the bank, and turned about the middle of its body: facing right, left, or on its way round.
        const at = `translate3d(${pct(member.shift / HERD_LAYOUT[index].box.w)}, 0, 0) scaleX(${member.facing.toFixed(3)})`
        if (figure.at !== at) {
          figure.node.style.transform = at
          figure.at = at
        }
        pose(figure.parts, member.frame)
      })
      brideAndGroom.update(dt)
      pose(pair, brideAndGroom.frame)
      id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(id)
      observer?.disconnect()
    }
  }, [running, root, stage, herd, couple])
}

/**
 * An animated, hand-drawn panorama of the Rockies at Banff, built around the
 * studio's own mountain engagement photo. The pen sets down the skylines
 * first, then shades the peaks stroke by stroke, then draws the valley, the
 * footbridge and the river, and the bride and groom; colour washes in last.
 * Then the scene comes alive: clouds and mist drift, trees sway, birds cross
 * the sky, a pair of ducks paddle on the river, a doe and her yearling come
 * along the bank from the left to graze and look about, then turn and go back
 * the way they came, the bride and groom turn to each other and hold hands,
 * and the planes part gently with scroll and pointer. With reduced motion it appears finished and still. Purely
 * decorative: it never captures the pointer or the scroll.
 */
export function BanffSketch({ className }) {
  const ref = useRef(null)
  const stageRef = useRef(null)
  const herdRef = useRef(null)
  const coupleRef = useRef(null)
  const reduceMotion = useReducedMotion()
  const scene = useIdleScene()
  const started = useInView(ref, { once: true, amount: 0.2 })
  const visible = useInView(ref)
  const play = reduceMotion ? 'static' : started && scene ? 'on' : 'off'
  const still = play === 'static'
  useLife(play === 'on' && visible, { root: ref, stage: stageRef, herd: herdRef, couple: coupleRef })

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const pointer = usePointer(!reduceMotion)
  const moving = reduceMotion ? 0 : 1
  const glow = useDepth(scrollYProgress, pointer, 36 * moving, 2 * moving)
  const clouds = useDepth(scrollYProgress, pointer, 44 * moving, 3 * moving)
  const far = useDepth(scrollYProgress, pointer, 28 * moving, 4 * moving)
  const range = useDepth(scrollYProgress, pointer, 18 * moving, 7 * moving)
  const birds = useDepth(scrollYProgress, pointer, 30 * moving, 6 * moving)
  const mist = useDepth(scrollYProgress, pointer, 22 * moving, 9 * moving)
  const mid = useDepth(scrollYProgress, pointer, 10 * moving, 11 * moving)
  const near = useDepth(scrollYProgress, pointer, 0, 14 * moving)
  const trees = useDepth(scrollYProgress, pointer, -14 * moving, 18 * moving)
  const particles = useDepth(scrollYProgress, pointer, -26 * moving, 22 * moving)

  // Keep the pencil lines a fine, even weight on screen however large the drawing is shown: they thin a little on
  // small screens, where the hatching packs closer, so the shading keeps its tone.
  useEffect(() => {
    const node = stageRef.current
    if (!node || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      if (width > 0) node.style.setProperty('--sk-k', Math.min(2, Math.max(0.75, (2160 / width) ** 0.65)).toFixed(2))
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      role="img"
      aria-label="Hand-drawn panorama of the Canadian Rockies at Banff: snow-capped peaks above forested foothills, a wooden footbridge over the river, and a bride and groom holding hands on the riverbank, with deer grazing along the bank, a pair of ducks on the water and birds overhead."
      data-play={play}
      data-active={visible ? 'true' : 'false'}
      className={cn('sk-root pointer-events-none select-none', className)}
    >
      <div ref={stageRef} className="sk-stage">
        {scene ? (
          <>
            {/* Soft morning light from the left, over a pale sky. */}
            <Layer depth={glow}>
              <div className="sk-fade absolute inset-0" style={timing(0.2, 3)}>
                <div
                  className="absolute inset-x-0 -top-[10%] h-[65%]"
                  style={{
                    background:
                      'linear-gradient(to bottom, rgba(214, 225, 235, 0), rgba(214, 225, 235, 0.44) 24%, rgba(214, 225, 235, 0))',
                  }}
                />
                <div
                  className="sk-breathe absolute rounded-full"
                  style={{
                    ...boxStyle({ x: -420, y: -420, w: 1500, h: 1100 }),
                    background: 'radial-gradient(closest-side, rgba(240, 224, 190, 0.7), rgba(240, 224, 190, 0))',
                    '--p': '16s',
                    '--o1': 0.5,
                    '--o2': 0.95,
                  }}
                />
              </div>
            </Layer>

            <Layer depth={clouds}>
              {scene.clouds.map((cloud) => (
                <div
                  key={cloud.id}
                  className="sk-drift absolute"
                  style={{ ...boxStyle(cloud.box), '--dx': `${(cloud.drift / cloud.box.w) * 100}%`, '--p': `${cloud.period}s` }}
                >
                  <SketchCloud cloud={cloud} />
                </div>
              ))}
            </Layer>

            <Layer depth={far}>
              <SketchFar far={scene.far} />
            </Layer>

            <Layer depth={range}>
              <SketchRange range={scene.range} />
            </Layer>

            {/* Mist lying along the valley, and veils of cloud passing the peaks. */}
            <Layer depth={mist}>
              <div className="sk-fade absolute inset-0" style={timing(5.2, 3.2)}>
                {scene.mist.map((band, index) => (
                  <div
                    key={index}
                    className="sk-drift absolute"
                    style={{
                      ...boxStyle({ x: band.x - band.w / 2, y: band.y - band.h / 2, w: band.w, h: band.h }),
                      '--dx': `${(band.drift / band.w) * 100}%`,
                      '--p': `${band.period}s`,
                      '--pd': `${-index * 5}s`,
                    }}
                  >
                    <div
                      className="sk-breathe size-full"
                      style={{
                        background: 'radial-gradient(closest-side, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0))',
                        '--o1': band.opacity * 0.55,
                        '--o2': band.opacity,
                        '--p': `${band.period * 0.6}s`,
                      }}
                    />
                  </div>
                ))}
              </div>
            </Layer>

            {/* Birds crossing the sky, and coming round again. */}
            <Layer depth={birds}>
              <div className="sk-fade absolute inset-0" style={timing(TIMING.birds, 1.6)}>
                {scene.birds.flocks.map((flock, index) => (
                  <div
                    key={index}
                    className="sk-fly absolute inset-0"
                    style={{ '--fx0': pct(flock.from), '--fx1': pct(flock.to), '--p': `${flock.period}s`, '--pd': `${flock.delay}s` }}
                  >
                    {flock.birds.map((bird, b) => (
                      <div
                        key={b}
                        className="sk-bob absolute"
                        style={{ ...boxStyle(bird.box), '--p': `${bird.bob}s`, '--pd': `${-bird.bobPhase}s` }}
                      >
                        <SketchBird birds={scene.birds} bird={bird} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </Layer>

            <Layer depth={mid}>
              <SketchMid foothills={scene.foothills} forest={scene.forest} bridge={scene.bridge} />
            </Layer>

            {/* A doe and her yearling, who come along the far bank from the left to graze, and go back: out of sight until they come. */}
            <Layer depth={near}>
              <div ref={herdRef} key={still ? 'still' : 'living'} className="absolute inset-0">
                {HERD_LAYOUT.map((member, index) => (
                  <div
                    key={index}
                    data-deer=""
                    className="absolute will-change-transform"
                    style={{ ...boxStyle(member.box), visibility: still ? 'visible' : 'hidden', transformOrigin: `${member.pivot * 100}% 100%` }}
                  >
                    <SketchDeer frame={member.still} />
                  </div>
                ))}
              </div>
            </Layer>

            <Layer depth={near}>
              <SketchNear water={scene.water} shore={scene.shore} couple={scene.couple} />
              {/* The bride and groom on the bank. */}
              <div ref={coupleRef} key={still ? 'still' : 'living'} className="absolute" style={boxStyle(COUPLE.box)}>
                <SketchCouple frame={still ? COUPLE_STILL : COUPLE_START} />
              </div>
              {/* A pair of mallards paddling past the bridge's reflection, turning, and coming back. */}
              <div className="sk-fade absolute inset-0" style={timing(TIMING.ducks, 1.6)}>
                <div className="sk-swim absolute inset-0" style={{ '--sx': pct(scene.ducks.shift), '--p': `${scene.ducks.period}s` }}>
                  {scene.ducks.pair.map((duck, index) => (
                    <div key={index} className="absolute" style={boxStyle(duck.box)}>
                      <div className="sk-turn relative size-full" style={{ transformOrigin: duck.origin }}>
                        <SketchDuck ducks={scene.ducks} duck={duck} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Layer>

            {/* Tall spruces and bare aspens on the far bank, each swaying a little in the breeze. */}
            <Layer depth={trees}>
              {scene.trees.map((tree, index) => (
                <div
                  key={index}
                  className="sk-sway absolute"
                  style={{
                    ...boxStyle(tree.box),
                    '--p': `${tree.sway}s`,
                    '--pd': `${-index * 1.7}s`,
                    '--a': tree.kind === 'spruce' ? '0.5deg' : '0.75deg',
                  }}
                >
                  <SketchTree tree={tree} />
                </div>
              ))}
            </Layer>

            {reduceMotion ? null : (
              <Layer depth={particles}>
                <div className="sk-fade absolute inset-0" style={timing(8.4, 3)}>
                  {scene.particles.map((particle, index) => (
                    <span
                      key={index}
                      className="sk-fall absolute rounded-full bg-[#8c98a5]"
                      style={{
                        left: pctX(particle.x),
                        top: pctY(particle.y),
                        width: particle.size,
                        height: particle.size,
                        '--p': `${particle.period}s`,
                        '--pd': `${-particle.delay}s`,
                        '--o': particle.opacity,
                        '--fy': `${particle.fall}px`,
                        '--sx': `${particle.sway}px`,
                      }}
                    />
                  ))}
                </div>
              </Layer>
            )}

            {/* The sky dissolves into the page above, the water into the page below. */}
            <div className="sk-edges absolute inset-0" />
          </>
        ) : null}
      </div>
    </div>
  )
}
