import { AnimatePresence, motion, useIsPresent, useMotionValue, useScroll } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { PACE, PAPER, VIEW_H, VIEW_W } from '@/components/sketch/pencil'
import { Fade, Layer, Plane, SketchBird, SketchCloud, SketchTree, Strokes } from '@/components/sketch/SketchKit'
import { boxStyle, pct, pctX, pctY, timing, useDepth, useLineWeight, usePointer, useSketchPlayback } from '@/components/sketch/sketchFrame'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { buildScene, TIMING, VARIANT_FOR, VARIANTS } from './workScenes'
import '@/components/about/banffSketch.css'
import './workSketch.css'

/* ── building the drawings ──────────────────────────────────────────────── */

/** Each drawing is built once, the first time it is wanted, and kept. */
const built = new Map()
const sceneFor = (variant) => {
  if (!built.has(variant)) built.set(variant, buildScene(variant))
  return built.get(variant)
}
const canIdle = () => typeof window !== 'undefined' && 'requestIdleCallback' in window

/** A drawing, built when the browser is next idle unless it already is, so it never holds up the page or the click that asked for it. */
function useScene(variant) {
  const [scene, setScene] = useState(() => (built.has(variant) || !canIdle() ? sceneFor(variant) : null))
  useEffect(() => {
    if (scene) return undefined
    const id = window.requestIdleCallback(() => setScene(sceneFor(variant)), { timeout: 250 })
    return () => window.cancelIdleCallback(id)
  }, [scene, variant])
  return scene
}

/**
 * Once the first drawing is on the page, build the others one at a time while
 * the browser is idle, so choosing a filter swaps its drawing in at once. It
 * waits until the pen has finished, as building one holds the page up for a
 * moment, which would show while lines are still being drawn on.
 */
function usePrebuild(ready) {
  useEffect(() => {
    if (!ready || !canIdle()) return undefined
    let idle = 0
    const next = () => {
      const variant = VARIANTS.find((name) => !built.has(name))
      if (variant) idle = window.requestIdleCallback(() => (sceneFor(variant), next()), { timeout: 4000 })
    }
    const wait = window.setTimeout(next, (TIMING.washes + 3) * PACE * 1000)
    return () => {
      window.clearTimeout(wait)
      window.cancelIdleCallback(idle)
    }
  }, [ready])
}

/* ── the planes of a drawing ────────────────────────────────────────────── */

/** One plane: its paper, colour washes and pencil lines, painted in order. */
function ScenePlane({ plane, id }) {
  return (
    <Plane className={plane.className}>
      {plane.items.map((item, index) => {
        const key = `${id}-${index}`
        if (item.type === 'paper') return <path key={key} d={item.d} fill={PAPER} />
        if (item.type === 'wash') {
          return (
            <Fade key={key} at={item.at} dur={item.dur}>
              <path d={item.d} fill={item.color} fillOpacity={item.opacity} />
            </Fade>
          )
        }
        if (item.type === 'gradient') {
          return (
            <Fade key={key} at={item.at} dur={item.dur}>
              <defs>
                <linearGradient id={key} x1="0" y1="0" x2={item.to[0]} y2={item.to[1]}>
                  {item.stops.map(([offset, color, opacity]) => (
                    <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
                  ))}
                </linearGradient>
              </defs>
              <path d={item.d} fill={`url(#${key})`} />
            </Fade>
          )
        }
        return <Strokes key={key} list={item.list} />
      })}
    </Plane>
  )
}

/** Mist lying in a valley, drifting slowly along it and thinning and thickening as it goes. */
function Mist({ bands }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.life - 0.4, 3)}>
      {bands.map((band, index) => (
        <div
          key={index}
          className="sk-drift absolute"
          style={{ ...boxStyle({ x: band.x - band.w / 2, y: band.y - band.h / 2, w: band.w, h: band.h }), '--dx': `${(band.drift / band.w) * 100}%`, '--p': `${band.period}s`, '--pd': `${-index * 7}s` }}
        >
          <div className="sk-mist sk-breathe size-full" style={{ '--o1': band.opacity * 0.55, '--o2': band.opacity, '--p': `${band.period * 0.6}s` }} />
        </div>
      ))}
    </div>
  )
}

/** The sun in the col, or the young moon over the meadow: a washed disc and its pencil edge, with a halo that breathes. */
function Orb({ orb, kind }) {
  const halo = orb.r * (kind === 'sun' ? 5.2 : 3.4)
  return (
    <>
      <div className="sk-fade absolute inset-0" style={timing(TIMING.range, 2.6)}>
        <div
          className={cn('wk-halo sk-breathe absolute rounded-full', kind === 'moon' && 'wk-halo-moon')}
          style={{ ...boxStyle({ x: orb.x - halo, y: orb.y - halo, w: halo * 2, h: halo * 2 }), '--p': kind === 'sun' ? '9s' : '7s', '--o1': 0.6, '--o2': 1 }}
        />
      </div>
      <Plane className="wk-orb">
        <Fade at={TIMING.range + 0.4} dur={1.8}>
          <path d={orb.disc} fill={kind === 'sun' ? 'var(--wk-sun-core)' : 'var(--wk-moon)'} fillOpacity={kind === 'sun' ? 0.9 : 0.85} />
        </Fade>
        <Strokes list={orb.strokes} />
      </Plane>
    </>
  )
}

/**
 * The sun's light laid across the water: a soft wedge from the shore below the
 * sun, widening towards us and fading as it comes (workSketch.css), brightening
 * and dimming very slowly, as the light does through thin cloud.
 */
function SunPath({ path }) {
  const lead = 26
  const half = path.spread * (path.h + lead)
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.washes + 0.3, 2.6)}>
      <div
        className="wk-sunpath sk-breathe absolute"
        style={{
          ...boxStyle({ x: path.x - half, y: path.y, w: half * 2, h: path.h }),
          '--apex': `${(-lead / path.h) * 100}%`,
          '--half': `${(Math.atan(path.spread) * 180) / Math.PI}deg`,
          '--p': '9s',
          '--o1': 0.72,
          '--o2': 1,
        }}
      />
    </div>
  )
}

/** The path of light across the water: short bright strokes, each coming and going on its own slow rhythm. */
function Glints({ list }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.washes, 2.4)}>
      {list.map((glint, index) => (
        <span
          key={index}
          className="wk-glint sk-breathe absolute"
          style={{ left: pctX(glint.x - glint.w / 2), top: pctY(glint.y), width: pctX(glint.w), '--p': `${glint.period}s`, '--pd': `${-glint.delay}s`, '--o1': glint.opacity * 0.08, '--o2': glint.opacity }}
        />
      ))}
    </div>
  )
}

/** Rings spreading on still water from where a trout has risen, one after another, each fading as it widens. */
function Ripples({ sources }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.life, 1)}>
      {sources.flatMap((source, s) =>
        Array.from({ length: source.rings }, (_, k) => (
          <span
            key={`${s}-${k}`}
            className="wk-ripple absolute"
            style={{
              ...boxStyle({ x: source.x - source.rx, y: source.y - source.ry, w: source.rx * 2, h: source.ry * 2 }),
              '--p': `${source.period}s`,
              '--pd': `${-(source.delay + (k * source.period) / source.rings)}s`,
            }}
          />
        )),
      )}
    </div>
  )
}

/** The river's current: long strokes down its length, always moving on, one dash and gap per loop so it never jumps back. */
function Current({ flows }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.water + 1.1, 1.6)}>
      <Plane className="wk-current">
        {flows.map((flow, index) => (
          <path
            key={index}
            d={flow.d}
            className="wk-flow sk-line"
            fill="none"
            stroke="var(--wk-current)"
            strokeOpacity={flow.opacity}
            strokeLinecap="round"
            strokeDasharray={`${flow.dash} ${flow.gap}`}
            style={{ '--w': flow.width, '--dl': -(flow.dash + flow.gap), '--p': `${flow.period}s`, '--pd': `${flow.delay}s` }}
          />
        ))}
      </Plane>
    </div>
  )
}

/** The clouds' shadows, crossing the land under them as they drift (and only the land: the sky is masked out). */
function CloudShadows({ shadows }) {
  const mask = useMemo(() => {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${VIEW_W} ${VIEW_H}' preserveAspectRatio='none'><path d='${shadows.mask}'/></svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  }, [shadows.mask])
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.life - 0.2, 2.4)}>
      <div className="wk-shadows absolute inset-0" style={{ maskImage: mask, WebkitMaskImage: mask }}>
        {shadows.list.map((shadow, index) => (
          <div key={index} className="sk-drift absolute" style={{ ...boxStyle(shadow.box), '--dx': `${(shadow.drift / shadow.box.w) * 100}%`, '--p': `${shadow.period}s` }}>
            <div className="wk-shadow size-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** The tent lit from inside, its light spilling from the door onto the grass. */
function TentGlow({ door }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.life - 0.3, 1.8)}>
      <div className="wk-tent-glow sk-breathe absolute rounded-full" style={{ ...boxStyle({ x: door.x - 190, y: door.y - 110, w: 380, h: 220 }), '--p': '5.5s', '--o1': 0.72, '--o2': 1 }} />
    </div>
  )
}

/** The lights along the strands, glowing a little brighter one after another, so a slow wave runs along them. */
function Lights({ lights }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.life, 1.6)}>
      {lights.bulbs.map((bulb, index) => (
        <span
          key={index}
          className="wk-bulb sk-breathe absolute"
          style={{ left: pctX(bulb.x), top: pctY(bulb.y), '--s': bulb.size, '--p': `${lights.period}s`, '--pd': `${-bulb.delay}s`, '--o1': 0.55, '--o2': 1 }}
        />
      ))}
    </div>
  )
}

/** Fireflies over the meadow, each wandering a small loop of its own and glowing as it goes. */
function Fireflies({ list }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(TIMING.life + 0.6, 2.4)}>
      {list.map((fly, index) => (
        <span
          key={index}
          className="wk-wander absolute"
          style={{ left: pctX(fly.x), top: pctY(fly.y), '--r': fly.wander, '--p': `${fly.period}s`, '--pd': `${-fly.delay}s` }}
        >
          <span className="wk-firefly sk-breathe block rounded-full" style={{ '--s': fly.size, '--p': `${fly.blink}s`, '--pd': `${-fly.delay * 0.7}s`, '--o1': 0.08, '--o2': 1 }} />
        </span>
      ))}
    </div>
  )
}

/** Stars, by night only, each glimmering on its own slow rhythm. */
function Stars({ list }) {
  return (
    <div className="wk-stars absolute inset-0">
      {list.map((star, index) => (
        <span
          key={index}
          className="wk-star sk-breathe absolute rounded-full"
          style={{ left: pctX(star.x), top: pctY(star.y), width: star.size * 2, height: star.size * 2, '--p': `${star.period}s`, '--pd': `${-star.delay}s`, '--o1': star.opacity * 0.35, '--o2': star.opacity }}
        />
      ))}
    </div>
  )
}

/* ── a drawing ──────────────────────────────────────────────────────────── */

/**
 * One of the drawings: the pen sets down the distant skylines, the peaks and
 * their shading, the forest, the water or the meadow and what stands in it;
 * colour washes in last. Then it comes alive, each in its own way — mist
 * drifting in the valleys, light on the water and rings spreading on it, the
 * river running and cloud shadows crossing the slopes, the lights coming on at
 * dusk — and its planes part gently with scroll and pointer. With reduced
 * motion it appears finished and still. While it is being replaced, it stays
 * on top of the next one, fading away as the pen draws that one beneath it.
 */
function WorkScene({ variant, reduceMotion }) {
  const ref = useRef(null)
  const stageRef = useRef(null)
  const scene = useScene(variant)
  const { play, drawn, visible } = useSketchPlayback(ref, scene, reduceMotion)

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const pointer = usePointer(!reduceMotion)
  const moving = reduceMotion ? 0 : 1
  const settled = useMotionValue(1)
  const glow = useDepth(scrollYProgress, pointer, 30 * moving, 2 * moving, settled)
  const clouds = useDepth(scrollYProgress, pointer, 40 * moving, 3 * moving, settled)
  const far = useDepth(scrollYProgress, pointer, 26 * moving, 4 * moving, settled)
  const middle = useDepth(scrollYProgress, pointer, 20 * moving, 6 * moving, settled)
  const range = useDepth(scrollYProgress, pointer, 14 * moving, 8 * moving, settled)
  const mist = useDepth(scrollYProgress, pointer, 18 * moving, 10 * moving, settled)
  const birds = useDepth(scrollYProgress, pointer, 28 * moving, 6 * moving, settled)
  const near = useDepth(scrollYProgress, pointer, 0, 12 * moving, settled)
  const trees = useDepth(scrollYProgress, pointer, -10 * moving, 16 * moving, settled)
  const layers = { far, middle, range, mist, near }

  useLineWeight(stageRef)

  return (
    <div
      ref={ref}
      data-play={play}
      data-drawn={drawn || undefined}
      data-active={visible ? 'true' : 'false'}
      className={cn('sk-root work-sketch', `wk-${variant}`)}
      style={scene ? { '--fx': scene.focus.x / VIEW_W, '--fy': scene.focus.y / VIEW_H } : undefined}
    >
      <div ref={stageRef} className="sk-stage">
        {scene ? (
          <>
            {/* The light of the hour over a pale sky; moonlight and stars in the dark theme. */}
            <Layer depth={glow}>
              <div className="sk-fade absolute inset-0" style={timing(0.2, 3)}>
                <div className="sk-sky absolute inset-x-0 -top-[10%] h-[70%]" />
                <div className="sk-glow sk-breathe absolute rounded-full" style={{ ...boxStyle(scene.glow), '--p': '16s', '--o1': 0.55, '--o2': 0.95 }} />
                {scene.stars ? <Stars list={scene.stars} /> : null}
              </div>
              {scene.sun ? <Orb orb={scene.sun} kind="sun" /> : null}
              {scene.moon ? <Orb orb={scene.moon} kind="moon" /> : null}
            </Layer>

            {scene.clouds ? (
              <Layer depth={clouds}>
                {scene.clouds.map((cloud) => (
                  <div key={cloud.id} className="sk-drift absolute" style={{ ...boxStyle(cloud.box), '--dx': `${(cloud.drift / cloud.box.w) * 100}%`, '--p': `${cloud.period}s` }}>
                    <SketchCloud cloud={cloud} />
                  </div>
                ))}
              </Layer>
            ) : null}

            {scene.planes.map((plane, index) =>
              plane.mist ? (
                <Layer key={index} depth={mist}>
                  <Mist bands={plane.mist} />
                </Layer>
              ) : (
                <Layer key={index} depth={layers[plane.layer]}>
                  <ScenePlane plane={plane} id={`wk-${variant}-${index}`} />
                </Layer>
              ),
            )}

            {scene.shadows ? (
              <Layer depth={near}>
                <CloudShadows shadows={scene.shadows} />
              </Layer>
            ) : null}

            {scene.birds ? (
              <Layer depth={birds}>
                <div className="sk-fade absolute inset-0" style={timing(TIMING.life, 1.6)}>
                  {scene.birds.flocks.map((flock, index) => (
                    <div key={index} className="sk-fly absolute inset-0" style={{ '--fx0': pct(flock.from), '--fx1': pct(flock.to), '--p': `${flock.period}s`, '--pd': `${flock.delay}s` }}>
                      {flock.birds.map((bird, b) => (
                        <div key={b} className="sk-bob absolute" style={{ ...boxStyle(bird.box), '--p': `${bird.bob}s`, '--pd': `${-bird.bobPhase}s` }}>
                          <SketchBird birds={scene.birds} bird={bird} />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </Layer>
            ) : null}

            {scene.glints || scene.ripples || scene.river || scene.tent ? (
              <Layer depth={near}>
                {scene.river ? <Current flows={scene.river.flows} /> : null}
                {scene.sunPath ? <SunPath path={scene.sunPath} /> : null}
                {scene.glints ? <Glints list={scene.glints} /> : null}
                {scene.ripples && !reduceMotion ? <Ripples sources={scene.ripples} /> : null}
                {scene.tent ? <TentGlow door={scene.tent.door} /> : null}
              </Layer>
            ) : null}

            {scene.trees ? (
              <Layer depth={trees}>
                {scene.trees.map((tree, index) => (
                  <div key={index} className="sk-sway absolute" style={{ ...boxStyle(tree.box), '--p': `${tree.sway}s`, '--pd': `${-index * 1.7}s`, '--a': '0.45deg' }}>
                    <SketchTree tree={tree} washes={TIMING.washes} />
                  </div>
                ))}
              </Layer>
            ) : null}

            {scene.lights || scene.fireflies ? (
              <Layer depth={near}>
                {scene.lights ? <Lights lights={scene.lights} /> : null}
                {scene.fireflies ? <Fireflies list={scene.fireflies} /> : null}
              </Layer>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
}

/**
 * Where a drawing lies in the frame. While it gives way to the next, it lies
 * over it, fading away as the pen draws the next one beneath it: each
 * drawing's paper is opaque, so the next one could not show through from above.
 */
function Slot({ reduceMotion, children }) {
  const present = useIsPresent()
  return (
    <motion.div
      className="absolute inset-0"
      style={{ zIndex: present ? 0 : 1 }}
      exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 1.1, ease: [0.4, 0, 0.2, 1] } }}
    >
      {children}
    </motion.div>
  )
}

/**
 * The Work page's header drawing: a pencil sketch of the Rockies for each of
 * the portfolio's filters (workScenes.js), that changes when the filter does.
 * Purely decorative: hidden from assistive technology, and it never takes the
 * pointer. It fills the box its page gives it (workSketch.css), drawn on its right.
 */
export function WorkSketch({ category, className }) {
  const variant = VARIANT_FOR[category] ?? 'range'
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [first] = useState(variant)
  usePrebuild(useScene(first) !== null)
  return (
    <div aria-hidden="true" data-variant={variant} className={cn('work-sketch-frame pointer-events-none select-none', className)}>
      <AnimatePresence initial={false}>
        <Slot key={variant} reduceMotion={reduceMotion}>
          <WorkScene variant={variant} reduceMotion={reduceMotion} />
        </Slot>
      </AnimatePresence>
    </div>
  )
}
