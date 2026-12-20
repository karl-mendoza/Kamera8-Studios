import { animate, AnimatePresence, motion, useIsPresent, useMotionValue, useMotionValueEvent, useScroll } from 'motion/react'
import { Component, Fragment, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { handleCameraKey } from '@/components/sketch/cameraKeys'
import { PACE } from '@/components/sketch/pencil'
import { Mist, ScenePlane } from '@/components/sketch/ScenePlane'
import { Layer, Plane, SketchBird, SketchCloud, SketchTree } from '@/components/sketch/SketchKit'
import { boxStyle, pct, pctX, pctY, seconds, timing, useDepth, useLineWeight, usePointer, useRoomAbove, useSketchPlayback } from '@/components/sketch/sketchFrame'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { leadOf } from './weddingMotion'
import { loadWedding3D } from './scene3d/loadWedding3D'
import { builtWedding, DEPTHS, HOLD, MOMENTS, TIMING } from './weddingScene'
import { WeatherFront, WeatherMist, WeatherSky } from '@/components/weather/Weather2D'
import { useWeatherStyle } from '@/components/weather/useWeatherStyle'
import { useWeather } from '@/components/weather/weatherStore'
import { weddingLightFor } from '@/components/weather/weddingLightFor'
import '@/components/about/banffSketch.css'
import './weddingSketch.css'

/** The 3D view (scene3d/), fetched only when it is first wanted. */
const Wedding3D = lazy(loadWedding3D)

/** How long the 3D view takes to fade in or out over the drawing (and .wd-art in weddingSketch.css), in seconds. */
const SOLID_FADE = 0.48

/* ── building the drawing ───────────────────────────────────────────────── */

const wedding = () => builtWedding()
const canIdle = () => typeof window !== 'undefined' && 'requestIdleCallback' in window

/** The drawing, built when the browser is next idle (once, and kept), so it never holds up the page. */
function useWedding() {
  const [scene, setScene] = useState(() => (builtWedding(false) || !canIdle() ? wedding() : null))
  useEffect(() => {
    if (scene) return undefined
    const id = window.requestIdleCallback(() => setScene(wedding()), { timeout: 300 })
    return () => window.cancelIdleCallback(id)
  }, [scene])
  return scene
}

/* ── the moments taking turns ───────────────────────────────────────────── */

const watchPage = (changed) => {
  document.addEventListener('visibilitychange', changed)
  return () => document.removeEventListener('visibilitychange', changed)
}

/** Whether the page is shown (not in a background tab). */
const usePageShown = () =>
  useSyncExternalStore(
    watchPage,
    () => document.visibilityState !== 'hidden',
    () => true,
  )

/**
 * Which turn it is: each moment stays its while (HOLD, the first a little
 * longer, as the landscape is drawn first), counted only while `running`
 * (playing, in view, the page shown), so none is missed while no one looks.
 */
function useTurn(running) {
  const [turn, setTurn] = useState(0)
  const left = useRef(null)
  useEffect(() => {
    if (!running) return undefined
    if (left.current === null) left.current = (HOLD[MOMENTS[turn % MOMENTS.length]] + (turn === 0 ? TIMING.people * PACE : 0)) * 1000
    const begun = performance.now()
    const timer = window.setTimeout(() => {
      left.current = null
      setTurn((value) => value + 1)
    }, left.current)
    return () => {
      window.clearTimeout(timer)
      if (left.current !== null) left.current = Math.max(0, left.current - (performance.now() - begun))
    }
  }, [running, turn])
  return turn
}

/**
 * The drawing's clock, which its 3D view and its sound keep time by: seconds
 * since the pen began, counted only while the drawing plays where it can be
 * seen (as its people's movements are, weddingSketch.css), when the current
 * turn began by it, and the turn before (whose people are fading as the next
 * come in).
 */
function useWeddingClock(running, turn) {
  const [ref] = useState(() => ({
    current: {
      elapsed: 0,
      start: null,
      turn: 0,
      turnAt: 0,
      last: null,
      read() {
        return this.elapsed + (this.start === null ? 0 : (performance.now() - this.start) / 1000)
      },
    },
  }))
  useLayoutEffect(() => {
    const clock = ref.current
    if (!running) return undefined
    clock.start = performance.now()
    return () => {
      clock.elapsed = clock.read()
      clock.start = null
    }
  }, [ref, running])
  // A turn's people come in as it is shown: so it begins by the clock when it is laid out.
  useLayoutEffect(() => {
    const clock = ref.current
    if (clock.turn === turn) return
    clock.last = { turn: clock.turn, at: clock.turnAt }
    clock.turn = turn
    clock.turnAt = clock.read()
  }, [ref, turn])
  return ref
}

/** Catches the 3D view failing (its code not loading, no WebGL), so the drawing carries on. */
class Fallback extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    this.props.onError(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/* ── drawing ─────────────────────────────────────────────────────────────── */

/**
 * A shape's colour once washed (or the paper's, if it has none). Only ever a plain colour: a shape's colour is
 * animated from the paper's, and browsers do not reliably animate to a colour mixed with color-mix().
 */
const washed = (item) => item.color ?? 'var(--wd-paper)'

/**
 * A figure's drawing, `lead` beats later than its own schedule: its pencil
 * lines drawn on; its shapes, paper as soon as the pen reaches them, washed
 * with their colours at beat `wash`; fills of their own colour (a veil).
 */
function Art({ items, wash, lead }) {
  return items.map((item, index) => {
    if (item.type === 'stroke') {
      return (
        <path
          key={index}
          d={item.d}
          className="sk-draw sk-line"
          fill="none"
          stroke={item.color}
          strokeOpacity={item.opacity}
          strokeWidth={item.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ ...timing(item.at + lead, item.dur), '--w': item.width, '--len': item.len }}
        />
      )
    }
    if (item.type === 'shape') return <path key={index} d={item.d} className="wd-shape" style={{ ...timing(item.at + lead, 0.3), '--dw': seconds(wash + lead), '--c': washed(item) }} />
    return <path key={index} d={item.d} className="sk-fade" fill={item.color} fillOpacity={item.opacity} style={timing(item.at + lead, item.dur ?? 0.3)} />
  })
}

/** How each part of a figure moves (weddingSketch.css). */
const MOTION = { wave: 'wd-swing', swish: 'wd-swing', sway: 'wd-swing', pump: 'wd-pump', clap: 'wd-clap', flutter: 'wd-flutter', tilt: 'wd-tilt', lean: 'wd-lean' }

/** A box within another, and a point within a box, as shares of it. */
const within = (inner, outer) => ({
  left: pct((inner.x - outer.x) / outer.w),
  top: pct((inner.y - outer.y) / outer.h),
  width: pct(inner.w / outer.w),
  height: pct(inner.h / outer.h),
})
const originIn = ([x, y], box) => `${pct((x - box.x) / box.w)} ${pct((y - box.y) / box.h)}`
const viewOf = (box) => `${box.x} ${box.y} ${box.w} ${box.h}`

/**
 * One figure, in its own box: the parts of it that move behind it (a veil, a
 * skirt), its own drawing, and the parts in front (an arm waving a bouquet,
 * clapping hands), each turning about its own point. They begin to move once
 * the figure is drawn; a figure may also sway a little from its feet.
 */
function Figure({ figure, lead }) {
  const { box } = figure
  const alive = lead + figure.wash
  const part = (item) => (
    <div
      key={item.id}
      className={cn('absolute', MOTION[item.anim])}
      style={{ ...within(item.box, box), transformOrigin: originIn(item.pivot, item.box), '--a': `${item.a}deg`, '--p': `${item.p}s`, '--pd': `${(alive * PACE + (item.pd ?? 0)).toFixed(2)}s` }}
    >
      <svg viewBox={viewOf(item.box)} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
        <Art items={item.items} wash={figure.wash} lead={lead} />
      </svg>
    </div>
  )
  const { sway } = figure
  return (
    <div
      className={cn('absolute', sway && 'wd-swing')}
      style={{ ...boxStyle(box), ...(sway ? { transformOrigin: originIn(figure.feet, box), '--a': `${sway.a}deg`, '--p': `${sway.p}s`, '--pd': `${(alive * PACE + 0.4).toFixed(2)}s` } : null) }}
    >
      {figure.parts.filter((item) => item.behind).map(part)}
      <svg viewBox={viewOf(box)} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
        <Art items={figure.body} wash={figure.wash} lead={lead} />
      </svg>
      {figure.parts.filter((item) => !item.behind).map(part)}
    </div>
  )
}

/**
 * A moment's people in one gap among the chairs. While it gives way to the
 * next moment it lies over it, fading, as the pen draws the next one in.
 */
function Gathering({ figures, lead, reduceMotion }) {
  const present = useIsPresent()
  return (
    <motion.div className="absolute inset-0" style={{ zIndex: present ? 0 : 1 }} exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 1.4, ease: [0.4, 0, 0.2, 1] } }}>
      {figures.map((figure, index) => (
        <Figure key={index} figure={figure} lead={lead} />
      ))}
    </motion.div>
  )
}

/** One gap among the chairs (`slot`), with whoever of this moment stands in it. */
function Gap({ moment, turn, slot, reduceMotion }) {
  const figures = moment.figures.filter((figure) => figure.slot === slot)
  return (
    <div className="absolute inset-0 isolate">
      <AnimatePresence initial={false}>{figures.length ? <Gathering key={turn} figures={figures} lead={leadOf(turn)} reduceMotion={reduceMotion} /> : null}</AnimatePresence>
    </div>
  )
}

/** A row of white chairs, its back to us, the tulle tied to the two at the aisle. */
function Row({ row }) {
  return (
    <Plane className="wd-plane-stand">
      <Art items={row.items} wash={0} lead={0} />
      {row.decor.map((decor, index) => (
        <Art key={index} items={decor.body} wash={decor.wash} lead={0} />
      ))}
    </Plane>
  )
}

/**
 * The ceremony's setting, near to far as the eye meets it: whoever of this
 * moment stands beyond the arbour, the arbour, then each row of chairs, from
 * the back, with whoever stands behind it before it, so the chairs hide them as
 * they would.
 */
function Stand({ scene, moment, turn, reduceMotion }) {
  return (
    <>
      <Gap moment={moment} turn={turn} slot={0} reduceMotion={reduceMotion} />
      <Figure figure={scene.arbour} lead={0} />
      {scene.rows.map((row, index) => (
        <Fragment key={row.Z}>
          <Gap moment={moment} turn={turn} slot={index + 1} reduceMotion={reduceMotion} />
          <Row row={row} />
        </Fragment>
      ))}
      <Gap moment={moment} turn={turn} slot={DEPTHS.length} reduceMotion={reduceMotion} />
    </>
  )
}

/* ── what lives in each moment ──────────────────────────────────────────── */

/** How wide a petal is for its length (weddingSketch.css). */
const PETAL = 1.55

/**
 * Petals thrown over the couple, drifting down on their own paths and tumbling
 * as they fall, again and again. How far each falls and sways is given as a
 * share of its own size, so the browser can move it without working out its
 * style afresh each frame.
 */
function Petals({ list, at }) {
  const share = (units, size) => pct(units / size)
  return (
    <div className="sk-fade absolute inset-0" style={timing(at, 2)}>
      {list.map((petal, index) => (
        <span
          key={index}
          className="wd-petal absolute"
          style={{
            left: pctX(petal.x),
            top: pctY(petal.y),
            width: pctX(petal.size),
            '--tx': share(petal.drift, petal.size),
            '--ty': share(petal.fall, petal.size / PETAL),
            '--p': `${petal.period}s`,
            '--pd': `${-petal.delay}s`,
          }}
        >
          <span
            className={cn('wd-tumble block size-full', petal.tint === 'white' && 'wd-petal-white')}
            style={{ '--sw': share(petal.sway, petal.size), '--turn': index % 2 ? -1 : 1 }}
          />
        </span>
      ))}
    </div>
  )
}

/** The lanterns' flames, lit one after another as the pen reaches them, each flickering on its own. */
function Flames({ list, lead }) {
  return list.map((flame, index) => (
    <div key={index} className="sk-fade absolute inset-0" style={timing(flame.at + lead, 1.2)}>
      <span className="wd-flame absolute" style={{ left: pctX(flame.x), top: pctY(flame.y), '--s': flame.size, '--p': `${flame.period}s`, '--pd': `${flame.delay}s` }} />
    </div>
  ))
}

/** Specks of light in the low sun, wandering slowly over the meadow. */
function Motes({ list, at }) {
  return (
    <div className="sk-fade absolute inset-0" style={timing(at, 2.4)}>
      {list.map((mote, index) => (
        <span key={index} className="wd-wander absolute" style={{ left: pctX(mote.x), top: pctY(mote.y), '--r': mote.wander, '--p': `${mote.period}s`, '--pd': `${-mote.delay}s` }}>
          <span className="wd-mote sk-breathe block" style={{ '--s': mote.size, '--p': `${mote.blink}s`, '--pd': `${-mote.delay * 0.6}s`, '--o1': 0.15, '--o2': 1 }} />
        </span>
      ))}
    </div>
  )
}

/** One moment's life over the drawing, fading out with it when the next comes in. */
function Life({ moment, lead, reduceMotion }) {
  const present = useIsPresent()
  const at = lead + moment.life
  return (
    <motion.div className="absolute inset-0" style={{ zIndex: present ? 0 : 1 }} exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 1.4, ease: [0.4, 0, 0.2, 1] } }}>
      {moment.petals && !reduceMotion ? <Petals list={moment.petals} at={at} /> : null}
      {moment.flames ? <Flames list={moment.flames} lead={lead} /> : null}
      {moment.motes && !reduceMotion ? <Motes list={moment.motes} at={at} /> : null}
    </motion.div>
  )
}

/** Stars, by night only, each glimmering on its own slow rhythm. */
function Stars({ list }) {
  return (
    <div className="wd-stars absolute inset-0">
      {list.map((star, index) => (
        <span
          key={index}
          className="wd-star absolute rounded-full"
          style={{ left: pctX(star.x), top: pctY(star.y), width: star.size * 2, height: star.size * 2, '--p': `${star.period}s`, '--pd': `${-star.delay}s`, '--o1': star.opacity * 0.35, '--o2': star.opacity }}
        />
      ))}
    </div>
  )
}

/* ── the drawing ─────────────────────────────────────────────────────────── */

/**
 * The Weddings page's drawing (weddingScene.js): a ceremony in the Rockies,
 * under a great layered peak. The pen sets down the ranges and the peak, the
 * forest and the meadow, the arbour and the chairs, and then the first of three
 * moments, which take turns there, each drawn as it comes in while the last
 * fades: the couple coming back down the aisle just married, her bouquet held
 * high and his fist in the air, the guests clapping and petals falling; the two
 * of them alone at golden hour, among lanterns, the peak aglow; and the vows,
 * seen from the back rows. The light changes with them. Its planes part a
 * little with scroll and pointer. With reduced motion it is the first moment,
 * finished and still.
 *
 * It fills the box its page gives it (ContentPage), its sky going on up behind
 * the page's title and dissolving into the page under the header.
 *
 * `view`: the scene's 3D view (WeddingSceneViewer). Once it is chosen the
 * planes come to rest where the drawing has them, which is where the 3D view
 * has everything too, and it fades in over them when it is ready, in place of
 * the land, the ceremony and its life; the sky, the clouds and the birds stay
 * the drawing's. Both keep time by the drawing's clock (`clockRef` shares it,
 * with the scene's sound), so the same people move the same way whichever is
 * shown.
 */
export function WeddingSketch({ className, view, clockRef }) {
  const ref = useRef(null)
  const stageRef = useRef(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const scene = useWedding()
  const { play, drawn, visible } = useSketchPlayback(ref, scene, reduceMotion)
  const shown = usePageShown()
  const running = play === 'on' && visible && shown
  const turn = useTurn(running)
  const clock = useWeddingClock(running, turn)
  useEffect(() => {
    if (!clockRef) return undefined
    clockRef.current = clock.current
    return () => {
      clockRef.current = null
    }
  }, [clockRef, clock])
  const name = reduceMotion ? MOMENTS[0] : MOMENTS[turn % MOMENTS.length]
  const moment = scene?.moments[name]

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const chosen = view?.mode === '3d'
  const pointer = usePointer(!reduceMotion && !chosen)
  const moving = reduceMotion ? 0 : 1
  const settled = useMotionValue(1)
  // Whether every plane has come to rest where the drawing has it, which is where the 3D view has it too.
  const [resting, setResting] = useState(false)
  useMotionValueEvent(settled, 'change', (value) => setResting(value === 0))
  useEffect(() => {
    // The planes come to rest before the 3D view fades in over the drawing, so nothing shifts as one gives way to
    // the other; back on the drawing, they part again once the 3D view has faded out.
    const easing = animate(settled, chosen ? 0 : 1, { duration: reduceMotion ? 0 : 0.6, delay: chosen || reduceMotion ? 0 : SOLID_FADE, ease: [0.4, 0, 0.2, 1] })
    return () => easing.stop()
  }, [chosen, reduceMotion, settled])
  const solid = chosen && view.ready && (resting || reduceMotion)
  const glow = useDepth(scrollYProgress, pointer, 34 * moving, 2 * moving, settled)
  const clouds = useDepth(scrollYProgress, pointer, 42 * moving, 3 * moving, settled)
  const far = useDepth(scrollYProgress, pointer, 28 * moving, 4 * moving, settled)
  const range = useDepth(scrollYProgress, pointer, 18 * moving, 7 * moving, settled)
  const veils = useDepth(scrollYProgress, pointer, 24 * moving, 8 * moving, settled)
  const hill = useDepth(scrollYProgress, pointer, 14 * moving, 9 * moving, settled)
  const mist = useDepth(scrollYProgress, pointer, 20 * moving, 10 * moving, settled)
  const birds = useDepth(scrollYProgress, pointer, 30 * moving, 6 * moving, settled)
  const near = useDepth(scrollYProgress, pointer, 0, 13 * moving, settled)
  const air = useDepth(scrollYProgress, pointer, -16 * moving, 19 * moving, settled)

  useLineWeight(stageRef)
  useRoomAbove(ref, stageRef)
  // Turned away from the front view, the drawing's cloud and birds before the peak no longer lie where it has them.
  const away = solid && view.navigation?.view !== 'front'
  const weather = useWeatherStyle()
  // The light of the chosen time of day, as the 3D view takes it; the moment's own at auto and by night.
  const { time } = useWeather()
  const light = weddingLightFor(null, name, time).moment

  return (
    <div
      ref={ref}
      style={weather}
      role={chosen ? 'group' : 'img'}
      aria-label="Hand-drawn pencil sketch of a wedding in the Canadian Rockies: white chairs in rows either side of an aisle leading to a wooden arbour hung with greenery, under a great layered limestone peak. The just-married couple come back down the aisle, the bride raising her bouquet and the groom his fist, as their guests clap and petals fall; then the two of them alone at golden hour among lanterns; then their vows at the arbour."
      data-play={play}
      data-drawn={drawn || undefined}
      data-active={visible && shown ? 'true' : 'false'}
      data-solid={solid ? 'true' : undefined}
      data-away={away ? 'true' : undefined}
      data-sky="above"
      data-moment={name}
      data-light={light}
      className={cn('sk-root wedding-sketch pointer-events-none select-none', className)}
    >
      <div ref={stageRef} className="sk-stage">
        {scene ? (
          <>
            {/* The light of the hour over a pale sky; moonlight and stars in the dark theme. */}
            <Layer depth={glow}>
              <div className="sk-fade absolute inset-0" style={timing(0.2, 3)}>
                <div className="sk-sky absolute inset-x-0 -top-[10%] h-[70%]" />
                {/* Each moment's own light, coming in as it does. */}
                {MOMENTS.map((light) => (
                  <div key={light} className={cn('wd-light absolute', `wd-for-${light}`)} style={boxStyle(scene.glow)}>
                    <div className="wd-glow sk-breathe size-full rounded-full" style={{ '--p': '16s', '--o1': 0.6, '--o2': 1 }} />
                  </div>
                ))}
                <Stars list={scene.stars} />
              </div>
            </Layer>

            <Layer depth={clouds}>
              {scene.clouds.behind.map((cloud) => (
                <div key={cloud.id} className="sk-drift absolute" style={{ ...boxStyle(cloud.box), '--dx': `${(cloud.drift / cloud.box.w) * 100}%`, '--p': `${cloud.period}s` }}>
                  <SketchCloud cloud={cloud} />
                </div>
              ))}
            </Layer>

            {/* The weather's sky behind the land: in 3D, the sky behind the 3D view. */}
            <Layer depth={clouds}>
              <WeatherSky solid={solid} />
            </Layer>

            {/* In 3D, the land, the ceremony and its life are the 3D view's; the drawing keeps them, unseen, so its pen never starts again. */}
            <div className="wd-art">
              <Layer depth={far}>
                <ScenePlane plane={scene.planes[0]} id="wd-far" />
              </Layer>

              {/* The peak, and the evening light on it at golden hour. */}
              <Layer depth={range}>
                <ScenePlane plane={scene.planes[1]} id="wd-peak" />
                <Plane className="wd-light wd-for-golden wd-alpenglow">
                  <defs>
                    <linearGradient id="wd-alpenglow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0.15" stopColor="var(--wd-alpenglow)" stopOpacity="0.95" />
                      <stop offset="0.7" stopColor="var(--wd-alpenglow)" stopOpacity="0.25" />
                      <stop offset="1" stopColor="var(--wd-alpenglow)" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={scene.peakFill} fill="url(#wd-alpenglow)" />
                </Plane>
              </Layer>
            </div>

            {/* The cloud before the peak's flank and the streak over its summit: in front of the 3D peak too. */}
            <div className="wd-over">
              <Layer depth={veils}>
                {scene.clouds.front.map((cloud) => (
                  <div key={cloud.id} className="sk-drift absolute" style={{ ...boxStyle(cloud.box), '--dx': `${(cloud.drift / cloud.box.w) * 100}%`, '--p': `${cloud.period}s` }}>
                    <SketchCloud cloud={cloud} />
                  </div>
                ))}
              </Layer>
            </div>

            <div className="wd-art">
              <Layer depth={hill}>
                <ScenePlane plane={scene.planes[2]} id="wd-hill" />
              </Layer>

              <Layer depth={mist}>
                <Mist bands={scene.mist} at={TIMING.life - 0.6} />
                <div className="wd-light wd-for-vows wd-haze absolute inset-0" />
              </Layer>

              {/* The weather's fog in the valley. */}
              <Layer depth={mist}>
                <WeatherMist solid={solid} />
              </Layer>

              <Layer depth={near}>
                <ScenePlane plane={scene.forest} id="wd-forest" />
                <ScenePlane plane={scene.meadow} id="wd-meadow" />
                {scene.trees.map((tree, index) => (
                  <div key={index} className="sk-sway absolute" style={{ ...boxStyle(tree.box), '--p': `${tree.sway}s`, '--pd': `${-index * 1.7}s`, '--a': '0.45deg' }}>
                    <SketchTree tree={tree} washes={TIMING.washes} />
                  </div>
                ))}
                <Stand scene={scene} moment={moment} turn={turn} reduceMotion={reduceMotion} />
              </Layer>
            </div>

            <div className="wd-over">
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
            </div>

            {/* The low sun's warmth over everything at golden hour, and the morning's cool light at the vows. */}
            <div className="wd-light wd-for-golden wd-dusk absolute inset-0" />
            <div className="wd-light wd-for-vows wd-morning absolute inset-0" />

            <div className="wd-art">
              <Layer depth={air}>
                <AnimatePresence initial={false}>
                  <Life key={turn} moment={moment} lead={leadOf(turn)} reduceMotion={reduceMotion} />
                </AnimatePresence>
              </Layer>
            </div>

            {/* The weather over everything: the light of the hour, rain, snow, fog, gusts, a lightning flash. */}
            <WeatherFront solid={solid} />

            {/* The 3D view, once chosen: made unseen, then shown once the planes are at rest where it has them. */}
            {/* A failed canvas is let go of at once, so even a quick retry makes a new one. */}
            <AnimatePresence key={view?.failed ? 'failed' : 'world'} onExitComplete={view?.onExit}>
              {chosen ? (
                <motion.div
                  key="world"
                  data-camera-layer=""
                  role="application"
                  aria-roledescription="3D view"
                  aria-label="Wedding ceremony. Use the arrow keys to look around, plus and minus to zoom, and Home to return to the front view."
                  tabIndex={solid ? 0 : -1}
                  aria-hidden={!view.ready}
                  onKeyDown={event => handleCameraKey(event, view.navigation?.api.current)}
                  className={cn('wd-world absolute inset-x-0 bottom-0', solid && 'pointer-events-auto')}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: solid ? 1 : 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduceMotion ? 0 : SOLID_FADE }}
                >
                  <Fallback onError={view.onError}>
                    <Suspense fallback={null}>
                      <Wedding3D
                        scene={scene}
                        clock={clock}
                        navigation={view.navigation}
                        active={visible && shown}
                        still={reduceMotion}
                        theme={view.theme}
                        moment={name}
                        onReady={view.onReady}
                        onError={view.onError}
                      />
                    </Suspense>
                  </Fallback>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {/* The meadow dissolves into the page below. */}
            <div className="sk-edges absolute inset-0" />
          </>
        ) : null}
      </div>
      {/* The sky dissolves into the page under its header. */}
      <div className="wd-veil absolute inset-x-0 top-0" />
    </div>
  )
}
