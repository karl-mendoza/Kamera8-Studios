import { animate, useMotionValue, useScroll } from 'motion/react'
import { Fragment, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArtLayerContext } from '@/hooks/artLayerContext'
import { Fade, Layer, Plane, Shape, Shapes, SketchBird, SketchCloud, SketchTree, Stroke, Strokes } from '@/components/sketch/SketchKit'
import { boxStyle, pct, pctX, pctY, timing, useDepth, useLineWeight, usePointer, useRoomAbove, useSketchPlayback, VIEW_BOX, viewIn } from '@/components/sketch/sketchFrame'
import { cn } from '@/utils/cn'
import { sceneSound } from './banffAudio'
import { COUPLE, COUPLE_START, COUPLE_STILL, createCouple } from './banffCouple'
import { createHerd, DEER, HERD_LAYOUT, stillShifts, watchCatch } from './banffDeer'
import { drawDucks, drawFeathers, drawRiver, partsOf, write } from './banffDraw'
import { createPaddling, createStartles, drawnSwim } from './banffDucks'
import { createEagle, EAGLE_STILL } from './banffEagle'
import { EAGLE_LINE, EAGLE_PARTS } from './banffEagleModel'
import { anchorOf, drawingIn, drawOnPage, followViewport, landingPlace, screenAt } from './banffPage'
import { perchedStill } from './banffPerch'
import { createRiver, RIVER_BOX } from './banffRiver'
import { buildScene, DARK, DUCKS, PALE, PAPER, TIMING, VIEW_W } from './banffScene'
import { createSoundTrack } from './banffSound'
import { stillSchool } from './banffSchool'
import { LooseFeathers } from './SketchFeathers'
import { SketchRainbow } from './SketchRainbow'
import { SketchSun } from './SketchSun'
import { Mist, SketchRiver, Spray, Trout } from './SketchRiver'
import { WeatherFront, WeatherMist, WeatherSky } from '@/components/weather/Weather2D'
import { useWeatherStyle } from '@/components/weather/useWeatherStyle'
import './banffSketch.css'

const STONE = 'var(--sk-stone)'

/** The range beyond, pale with distance. */
export function SketchFar({ far }) {
  return (
    <Plane className="sk-plane-far">
      <defs>
        <linearGradient id="sk-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.3" stopColor="var(--sk-wash-far)" stopOpacity="0" />
          <stop offset="0.8" stopColor="var(--sk-wash-far)" stopOpacity="0.16" />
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
    <Plane className="sk-plane-range">
      <defs>
        <linearGradient id="sk-rock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.25" stopColor="var(--sk-wash-rock)" stopOpacity="0" />
          <stop offset="0.85" stopColor="var(--sk-wash-rock)" stopOpacity="0.2" />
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
      <g className="sk-plane-foothills">
        <path d={foothills.fill} fill={PAPER} />
        <Fade at={TIMING.washes + 0.3} dur={2.4}>
          <path d={foothills.fill} fill="var(--sk-wash-hills)" fillOpacity="0.12" />
        </Fade>
        <Strokes list={foothills.strokes} />
      </g>

      <g className="sk-plane-forest">
        <path d={forest.fill} fill={PAPER} />
        <Fade at={TIMING.washes + 0.4} dur={2.2}>
          <path d={forest.fill} fill="var(--sk-wash-forest)" fillOpacity="0.17" />
        </Fade>
        <Strokes list={forest.strokes} />
      </g>

      <g className="sk-plane-bridge">
        {/* The bridge's wood hides the forest behind it once it is drawn. */}
        <Fade at={TIMING.bridge + 0.6} dur={1}>
          <path d={bridge.wood} fill={PAPER} />
        </Fade>
        <Fade at={TIMING.washes + 0.6} dur={2}>
          <path d={bridge.wood} fill="var(--sk-wash-wood)" fillOpacity="0.3" />
        </Fade>
        {/* The stone footings its near end stands on. */}
        <Fade at={TIMING.bridge + 0.5} dur={0.8}>
          <path d={bridge.footings} fill={PAPER} />
        </Fade>
        <Fade at={TIMING.washes + 0.6} dur={2}>
          <path d={bridge.footings} fill="var(--sk-wash-footing)" fillOpacity="0.34" />
        </Fade>
        <Strokes list={bridge.strokes} />
      </g>
    </Plane>
  )
}

/** The river's wash of colour: the trout swim over it, under the lines of its ripples (SketchNear). */
export function SketchWater({ water }) {
  return (
    <Plane className="sk-plane-near">
      <defs>
        <linearGradient id="sk-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sk-wash-water)" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--sk-wash-water)" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <Fade at={TIMING.washes + 0.2} dur={2.4}>
        <path d={water.area} fill="url(#sk-water)" />
      </Fade>
    </Plane>
  )
}

/** The river's ripples and stones, and its banks, with the bride and groom's shadow and reflection (they are drawn apart, as they move). */
export function SketchNear({ water, shore, couple }) {
  return (
    <Plane className="sk-plane-near">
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

/**
 * The bald eagle, drawn over the whole drawing: its parts far to near, each
 * filled over its own pencil line (so only the line's outer half shows) with a
 * few faint feather lines. Living, the page redraws it every frame
 * (banffEagle.js); `parts` is how it is drawn to begin with, if at all.
 */
export function SketchEagle({ parts }) {
  return (
    <svg viewBox={VIEW_BOX} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      {EACH_PART.map((index) => {
        const part = parts?.[index]
        return (
          <g key={index}>
            <path
              data-part={`eagle${index}`}
              d={part?.d ?? ''}
              className="sk-line"
              fill={part?.fill ?? 'none'}
              stroke={EAGLE_LINE.stroke}
              strokeOpacity={EAGLE_LINE.opacity}
              strokeWidth={EAGLE_LINE.width}
              strokeLinejoin="round"
              paintOrder="stroke"
              style={{ '--w': EAGLE_LINE.width }}
            />
            <path
              data-part={`eagleDetail${index}`}
              d={part?.detail ?? ''}
              className="sk-line"
              fill="none"
              stroke={DARK}
              strokeOpacity={part?.detailOpacity ?? 0}
              strokeWidth={EAGLE_LINE.detail}
              strokeLinecap="round"
              style={{ '--w': EAGLE_LINE.detail }}
            />
          </g>
        )
      })}
    </svg>
  )
}

const EACH_PART = Array.from({ length: EAGLE_PARTS }, (_, index) => index)

/** As it carries a trout, its far wing and far leg are drawn behind it, the rest in front: it is drawn before this part. */
const HELD_BEFORE = 3

/**
 * The same eagle over the page, where it comes to stand on the title: larger
 * and drawn more closely, each part with a wash of shade over it. The page
 * draws it (drawOnPage in banffPage.js). The mask keeps what of it hangs down
 * behind the title behind its letters, but not its feet. As it hunts, the
 * trout it has caught is in its talons, and the water it throws up from the
 * river is in front of it and behind (SketchRiver.jsx).
 */
export function PageEagle({ ref }) {
  return (
    <svg ref={ref} className="absolute inset-0 size-full" style={{ visibility: 'hidden' }} aria-hidden="true" focusable="false">
      <mask id="sk-perch" data-part="cover" maskUnits="userSpaceOnUse">
        <rect width="100%" height="100%" fill="#fff" />
        <text data-part="word" fill="#000" stroke="#000" strokeWidth="0.6" />
        {[0, 1].map((index) => (
          <path key={index} data-part={`cover${index}`} fill="#fff" stroke="#fff" strokeWidth="1.5" />
        ))}
      </mask>
      <Mist />
      <Spray name="spray0" />
      <g data-part="bird">
        {EACH_PART.map((index) => (
          <Fragment key={index}>
            {index === HELD_BEFORE ? <Trout name="held" wet /> : null}
            <g>
              <path
                data-part={`eagle${index}`}
                fill="none"
                stroke={EAGLE_LINE.stroke}
                strokeOpacity={EAGLE_LINE.opacity}
                strokeLinejoin="round"
                paintOrder="stroke"
              />
              <path data-part={`eagleShade${index}`} fill={DARK} />
              <path data-part={`eagleDetail${index}`} fill="none" stroke={DARK} strokeLinecap="round" />
            </g>
          </Fragment>
        ))}
      </g>
      <Spray name="spray1" />
    </svg>
  )
}

/**
 * A deer, facing right: a jointed drawing whose parts carry their names
 * (`data-part`), so the page can pose it frame by frame (banffDeer.js). Its
 * shadow on the bank; the legs, far pair first, each a leg and a cannon
 * hinged at the knee or hock; the body over their tops; the tail; the neck,
 * drawn afresh between body and head; and the head with its ears.
 */
export function SketchDeer({ frame }) {
  const { transforms: t, paths } = frame
  return (
    <svg viewBox={DEER.view} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      <g transform="scale(-1 1)">
        <Shape shape={DEER.shadow} />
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

/** A pencil line of a duck's, kept a fine weight on screen like the drawing's others. */
function DuckLine({ width, ...path }) {
  return <path className="sk-line" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={width} style={{ '--w': width }} {...path} />
}

/** How many rings a duck leaves spreading on the water at once, as it springs up and splashes down (banffDucks.js). */
const DUCK_RINGS = [0, 1, 2, 3]
/** Its belly, seen as it flies, and the line of it; and its feet, as orange as a mallard's. */
const DUCK_BELLY = 'M-17.6 -5.2Q-17.4 2.2 -7.8 3.4Q2.6 4.4 9.6 1.6Q13.4 -0.2 15.6 -3.6L7.6 -0.9L-7.4 -0.9Q-15.6 -1.2 -17.6 -5.2Z'
const DUCK_BELLY_LINE = 'M-17.6 -5.2Q-17.4 2.2 -7.8 3.4Q2.6 4.4 9.6 1.6Q13.4 -0.2 15.6 -3.6'
const DUCK_FEET = '#d9782d'

/** The water a startled duck throws up, behind it or before it: drops, pale with a darker edge, as the river's spray is. */
function DuckDrops({ name }) {
  return (
    <g data-part={name} display="none" fill="none" strokeLinecap="round">
      {[
        ['heavy', 1.3],
        ['fine', 0.8],
      ].map(([kind, width]) => (
        <g key={kind}>
          <path data-part={`${name}-${kind}Edge`} stroke="var(--sk-spray-edge)" strokeOpacity="0.6" strokeWidth={width + 0.6} />
          <path data-part={`${name}-${kind}`} stroke="var(--sk-spray)" strokeWidth={width} />
        </g>
      ))}
    </g>
  )
}

/**
 * A duck on the river: the water it stirs (its wake, and its reflection) stays level while the duck rocks gently
 * on it. Startled, it springs up, its wings beating, flies on low over the water and splashes down, the water it
 * throws up behind it and before it, rings spreading where it touched. The page draws it (drawDucks in
 * banffDraw.js, from banffDucks.js): its parts carry their names (`data-part`), after its own (`name`).
 */
export function SketchDuck({ ducks, duck, name }) {
  const water = `sk-${name}-water`
  const [, tint] = duck.body
  return (
    <svg viewBox={ducks.view} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      {/* Nothing of it shows below the water. */}
      <clipPath id={water} clipPathUnits="userSpaceOnUse">
        <rect x="-400" y="-400" width="800" height="401.5" />
      </clipPath>
      <g data-part={`${name}-behind`}>
        {DUCK_RINGS.map((index) => (
          <g key={index} data-part={`${name}-ring${index}`} opacity="0">
            <DuckLine data-part={`${name}-ringDark${index}`} stroke="var(--sk-ripple)" width={1.1} />
            <DuckLine data-part={`${name}-ringLight${index}`} stroke="var(--sk-gleam)" width={1.2} />
          </g>
        ))}
        <path data-part={`${name}-foam`} opacity="0" fill="var(--sk-spray)" />
        <DuckDrops name={`${name}-back`} />
      </g>
      <g data-part={name}>
        <g data-part={`${name}-turn`}>
          <g data-part={`${name}-wake`}>
            <Shapes list={duck.wake} />
          </g>
          <g data-part={`${name}-mirror`}>
            <Shapes list={duck.mirror} />
          </g>
          <g clipPath={`url(#${water})`}>
            <g data-part={`${name}-flight`}>
              <g data-part={`${name}-rock`}>
                <g data-part={`${name}-farWing`} display="none">
                  <path data-part={`${name}-far`} />
                  <DuckLine data-part={`${name}-farLine`} stroke={DARK} strokeOpacity="0.5" width={0.4} />
                </g>
                {duck.body.map((shape, index) => (
                  <Shape key={index} part={`${name}-shape${index}`} shape={shape} />
                ))}
                <g data-part={`${name}-feet`} opacity="0">
                  <DuckLine data-part={`${name}-legs`} stroke={DUCK_FEET} width={1} />
                  <path data-part={`${name}-webs`} fill={DUCK_FEET} stroke={DARK} strokeOpacity="0.5" strokeWidth="0.3" strokeLinejoin="round" />
                </g>
                <g data-part={`${name}-belly`} opacity="0">
                  <path d={DUCK_BELLY} fill={`color-mix(in srgb, ${PALE}, ${tint.fill} ${Math.round((tint.opacity ?? 1) * 100)}%)`} />
                  <DuckLine d={DUCK_BELLY_LINE} stroke={DARK} strokeOpacity="0.75" width={0.7} />
                </g>
                <g data-part={`${name}-nearWing`} display="none">
                  <path data-part={`${name}-arm`} />
                  <path data-part={`${name}-hand`} />
                  <DuckLine data-part={`${name}-speculum`} stroke="#45607e" strokeOpacity="0.85" width={1.3} />
                  <DuckLine data-part={`${name}-line`} stroke={DARK} strokeOpacity="0.6" width={0.45} />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
      <DuckDrops name={`${name}-front`} />
    </svg>
  )
}

/** The pair, each with its place in it (`index`), the farther first (the higher its waterline), so that the nearer is drawn over it where they cross in the air. */
function farFirst(pair) {
  const waterline = ({ box }) => box.y + (box.h * 2) / 3
  return pair.map((duck, index) => ({ duck, index })).sort((a, b) => waterline(a.duck) - waterline(b.duck))
}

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

/** The page's title, if the eagle may land on it: the one marked `data-art-perch` beside the sketch. */
const titleNear = (sketch) => sketch?.closest('section')?.querySelector('[data-art-perch]') ?? null

/** Pose a figure: each part's transform, and the outlines drawn afresh each frame. */
function pose(parts, frame) {
  for (const [key, value] of Object.entries(frame.transforms)) write(parts[key], 'transform', value)
  for (const [key, value] of Object.entries(frame.paths)) write(parts[key], 'd', value)
}

/** The eagle over the page when it is not drawn here (drawOnPage). */
const GONE = { visible: false }

/**
 * The doe and her yearling, the bride and groom, the trout in the river and
 * the eagle, living: while `running`, every frame decides what each of them
 * does (banffDeer.js, banffCouple.js, banffRiver.js, banffEagle.js) and writes
 * their poses straight into their drawings, not through React. Paused, they
 * wait, and carry on where they left off. The deer come and go at the edges
 * of whatever stretch of the drawing is in view; the eagle keeps to the sky
 * in view that is clear of the page's text (an element of the page marked
 * `data-art-clear`, where it lies over the drawing), or comes down onto the
 * page's title, over the page, and may fish the river from there. While it
 * does, the picture is raised as a camera tilts down (banffRiver.js), as far
 * as the water it fishes needs, and let down again after. `drift` is how far
 * the river's plane is moved, across and up, with the pointer. The pair of
 * ducks paddle on the river (`drawnDucks`, as the drawing has them), and are
 * startled as it strikes the water (banffDucks.js).
 *
 * Under the scene's 3D view (`under`), the drawing is out of sight: what is in
 * it holds still, but the eagle lives on over the page, and the river with
 * it, for the 3D view to show (see `link` on BanffSketch); and once the 3D
 * view can draw that eagle in three dimensions (`inThree`), it does, in place
 * of the drawing's. The ducks' startle is the 3D view's to draw there too.
 */
function useLife(running, under, inThree, linkRef, layer, { root, stage, herd, couple, river: stream, eagle, pageEagle, feathers, ducks }, [driftX, driftY], drawnDucks, drawn) {
  const life = useRef(null)
  useEffect(() => {
    if (!running || !root.current || !stage.current || !herd.current || !couple.current || !stream.current || !eagle.current) return undefined
    life.current ??= { herd: createHerd(), couple: createCouple(), river: createRiver(), eagle: createEagle(), sound: createSoundTrack() }
    // The ducks are startled as the eagle strikes the water: both views draw that (banffDucks.js). The drawing's paddle on as they always have.
    life.current.ducks ??= createStartles()
    life.current.paddling ??= createPaddling(drawnSwim, 48)
    if (linkRef) linkRef.current.life = life.current
    const { herd: doeAndYearling, couple: brideAndGroom, river, eagle: baldEagle, sound: track, ducks: startles, paddling } = life.current
    const { soaring, perching } = baldEagle
    // The eagle's bill keeps the time of its calls as they are heard, while they are (banffVoice.js).
    perching.voice.clock = sceneSound.clock
    soaring.voice.clock = sceneSound.clock
    const deer =[...herd.current.querySelectorAll('[data-deer]')].map((node) => ({ node, parts: partsOf(node), shown: null, at: null, opacity: null }))
    const pair = partsOf(couple.current)
    const water = { parts: partsOf(stream.current) }
    const bird = { node: eagle.current, parts: partsOf(eagle.current), shown: null, opacity: null }
    const onPage = layer && pageEagle.current ? { node: pageEagle.current, parts: partsOf(pageEagle.current), shown: null } : null
    const loose = layer && feathers.current ? { node: feathers.current, parts: partsOf(feathers.current), shown: null } : null
    const pond =
      ducks.current && drawnDucks
        ? {
            node: ducks.current,
            parts: partsOf(ducks.current),
            at: null,
            looks: drawnDucks.pair.map((duck, index) => ({ index, scale: DUCKS.pair[index].scale, shapes: duck.body, rock: duck.rock, phase: duck.phase })),
          }
        : null
    // What the eagle and the river are placed on: the layer over the page, or else the sketch itself.
    const ground = layer ?? root.current

    // The stretch of the drawing in view, in its own units: on narrow screens the stage is wider than the page, and cropped.
    const view = { left: 0, right: VIEW_W }
    const sky = { left: 0, right: VIEW_W }
    const measure = () => {
      const outer = root.current?.getBoundingClientRect()
      const inner = stage.current?.getBoundingClientRect()
      if (!outer || !inner || inner.width <= 0) return
      Object.assign(view, viewIn(outer, inner))
      // Where the page's text lies over the upper part of the drawing, the sky to its right: the right half of the
      // view at least, as the page also lays a pale wash over the drawing behind its text. The drawing stands on the
      // sketch's foot, however far it is raised now.
      sky.left = view.left
      sky.right = view.right
      const top = outer.bottom - inner.height
      const text = root.current.closest('section')?.querySelector('[data-art-clear]')?.getBoundingClientRect()
      if (text && text.width > 0 && text.top < top + inner.height * 0.55 && text.bottom > top) {
        const clear = ((text.right - inner.left) / inner.width) * VIEW_W
        sky.left = Math.min(view.right, Math.max(clear, (view.left + view.right) / 2))
      }
    }
    measure()
    if (drawn) doeAndYearling.finishEntrance(view)
    // Where on the page the eagle can land, and where the drawing is: looked for again every half second, as text
    // loads and wraps. What is in view is looked at every frame.
    const title = onPage ? titleNear(root.current) : null
    let landing = null
    let drawing = null
    let anchor = null
    // How far the page is scrolled, as the browser has told of it, before this frame.
    const scrolled = followViewport()
    let looked = Infinity
    // How far the picture is raised, as it was last written; not yet, here.
    let raised = null
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      measure()
      looked = Infinity
    })
    observer?.observe(root.current)
    observer?.observe(stage.current)

    let last = null
    let id = 0
    const frame = (now) => {
      // Seconds since the last frame; never a leap, even after the tab was in the background.
      const dt = last === null ? 0 : Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      looked += dt
      if (looked > 0.5) {
        drawing = drawingIn(ground, stage.current)
        anchor = anchorOf(ground)
        scrolled.look()
        if (title) landing = landingPlace(title, layer) ?? landing
        looked = 0
      }
      // What is in view, from where the page is scrolled: nothing is measured here, so the page is not laid out mid-frame.
      const screen = screenAt(anchor, landing?.nav ?? 0, scrolled.viewport)
      const place = landing && { ...landing, screen, drawing }
      const hidden = under.current
      // The river, framed: raised while the eagle fishes it. What lives in it is drawn while any of it is in view.
      // Under the 3D view, it may be fished only while that looks at it as the drawing does.
      river.open = linkRef?.current.fishing?.() ?? true
      river.settle(dt, drawing, screen, { x: driftX.get(), y: driftY.get() })
      const tilt = Math.round(river.raised * 100) / 100
      if (tilt !== raised) {
        stage.current.style.transform = tilt ? `translate3d(0, ${-tilt}px, 0)` : ''
        linkRef?.current.raise?.(tilt)
        raised = tilt
      }
      const inSight = river.shown(screen)
      const shown = !hidden && inSight
      river.update(dt, shown)
      baldEagle.update(dt, sky, place, river)
      startles.update(dt, perching)
      // The two views have different stretches of bank, but watch the very same catch.
      life.current.deerWatch = watchCatch(life.current.deerWatch, river, perching)
      // Under the 3D view, the drawing's own figures hold still where they are.
      if (!hidden) {
        doeAndYearling.update(dt, view, life.current.deerWatch)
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
          // Fading in, where they first appear.
          const opacity = member.opacity.toFixed(2)
          if (figure.opacity !== opacity) {
            figure.node.style.opacity = opacity
            figure.opacity = opacity
          }
          pose(figure.parts, member.frame)
        })
        brideAndGroom.update(dt)
        pose(pair, brideAndGroom.frame)
      }
      // What is heard, from this same life whichever view shows it: so the drawing and the 3D view sound alike, and
      // going from one to the other neither repeats a sound nor drops one (banffSound.js, banffAudio.js).
      sceneSound.hear(track.listen(dt, { eagle: baldEagle, place, view, river, inSight }))
      const solid = hidden && inThree.current ? linkRef?.current.pageEagle : null
      solid?.draw(place ? perching : null, place)
      if (onPage && place) drawOnPage(onPage, solid ? GONE : perching, place, solid ? null : river)
      // The feathers it shakes loose there, in front of whichever eagle is drawn.
      if (loose) drawFeathers(loose, perching.feathers, Boolean(solid))
      if (shown) drawRiver(water, river)
      if (hidden) {
        id = requestAnimationFrame(frame)
        return
      }
      // The pair of ducks on the river, paddling; and startled, if the eagle has just struck.
      if (pond) drawDucks(pond, paddling.step(dt, startles.startle), VIEW_W)
      if (bird.shown !== soaring.visible) {
        bird.node.style.visibility = soaring.visible ? 'visible' : 'hidden'
        bird.shown = soaring.visible
      }
      if (soaring.visible) {
        const opacity = soaring.opacity.toFixed(2)
        if (bird.opacity !== opacity) {
          bird.node.style.opacity = opacity
          bird.opacity = opacity
        }
        soaring.parts.forEach((part, index) => {
          write(bird.parts[`eagle${index}`], 'd', part.d)
          write(bird.parts[`eagle${index}`], 'fill', part.fill)
          write(bird.parts[`eagleDetail${index}`], 'd', part.detail)
          write(bird.parts[`eagleDetail${index}`], 'stroke-opacity', part.detailOpacity)
        })
      }
      id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(id)
      observer?.disconnect()
      scrolled.stop()
      sceneSound.hush()
    }
  }, [running, under, inThree, linkRef, layer, root, stage, herd, couple, stream, eagle, pageEagle, feathers, ducks, driftX, driftY, drawnDucks, drawn])
}

/**
 * With nothing moving, the eagle stands on the page's title, where it can;
 * else it stays over the range. The picture is where it rests. `linkRef` hears
 * which (see BanffSketch). Under the 3D view, once it can be (`inThree`), the
 * eagle on the title is drawn in three dimensions there.
 */
function useStillPerch(still, linkRef, layer, inThree, { root, stage, eagle, pageEagle }) {
  useEffect(() => {
    if (still) {
      stage.current?.style.removeProperty('transform')
      // The 3D view uses its still wildlife and water. Keep the simulation in useLife for resuming.
      if (linkRef) {
        linkRef.current.life = null
        linkRef.current.raise?.(0)
      }
    }
    if (!still || !layer || !pageEagle.current || !eagle.current) return undefined
    const overRange = { node: eagle.current }
    const onPage = { node: pageEagle.current, parts: partsOf(pageEagle.current), shown: null }
    const draw = () => {
      if (pageEagle.current !== onPage.node) return
      const place = landingPlace(titleNear(root.current), layer)
      const perched = place ? perchedStill(place) : null
      const solid = inThree ? linkRef?.current.pageEagle : null
      solid?.draw(perched, place)
      drawOnPage(onPage, (solid ? null : perched) ?? GONE, place)
      overRange.node.style.visibility = perched ? 'hidden' : 'visible'
      if (linkRef) linkRef.current.perched = Boolean(perched)
    }
    draw()
    document.fonts?.ready.then(draw)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw)
    observer?.observe(layer)
    return () => observer?.disconnect()
  }, [still, linkRef, layer, inThree, root, stage, eagle, pageEagle])
}

/**
 * With nothing moving, the doe and her yearling stand where they stop to
 * graze when they come: where the drawing's left is cropped, as on phones,
 * moved right just as far, so they are in sight. Placed again as the page
 * is resized.
 */
function useStillHerd(still, { root, stage, herd }) {
  useEffect(() => {
    if (!still || !root.current || !stage.current || !herd.current) return undefined
    const deer = [...herd.current.querySelectorAll('[data-deer]')]
    const place = () => {
      const outer = root.current?.getBoundingClientRect()
      const inner = stage.current?.getBoundingClientRect()
      if (!outer || !inner || inner.width <= 0) return
      stillShifts(viewIn(outer, inner)).forEach((shift, index) => {
        const node = deer[index]
        if (!node) return
        if (shift) node.style.setProperty('transform', `translate3d(${pct(shift / HERD_LAYOUT[index].box.w)}, 0, 0)`)
        else node.style.removeProperty('transform')
      })
    }
    place()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    observer?.observe(root.current)
    observer?.observe(stage.current)
    return () => observer?.disconnect()
  }, [still, root, stage, herd])
}

/**
 * An animated, hand-drawn panorama of the Rockies at Banff, built around the
 * studio's own mountain engagement photo. The pen sets down the skylines
 * first, then shades the peaks stroke by stroke, then draws the valley, the
 * footbridge and the river, and the bride and groom; colour washes in last,
 * and a rainbow comes softly into the sky opposite the morning sun.
 * Then the scene comes alive: clouds and mist drift, trees sway, small birds
 * cross the sky far off, a pair of ducks paddle on the river and trout swim
 * in it, a doe and her yearling come along the bank from the left to graze
 * and look about, then turn and go back the way they came, the bride and
 * groom turn to each other and hold hands, and the planes part gently with
 * scroll and pointer. A bald eagle flies down to stand on the page's title,
 * looks about, sees a trout rise, drops on it and carries it off; then it
 * soars over the range, and so on. With reduced motion it appears finished
 * and still. Purely decorative: it never captures the pointer or the scroll.
 *
 * `paused`: shown under the scene's 3D view (BanffSceneViewer), it holds still with
 * every plane where the drawing has it, so the two match as one fades into the
 * other; it carries on when unpaused. The eagle over the page lives on all the
 * while, and fishes the river the 3D view shows. `link` (a ref) is how the two
 * keep together: the sketch puts its `life` there (the river with its trout
 * and water, and the eagle) and whether, with nothing moving, the eagle is
 * `perched` on the title; it asks it whether the river may be `fishing` now,
 * and tells it how far the picture is raised (`raise`, in pixels). Once the
 * 3D view can draw the eagle over the page in three dimensions (`eagleIn3d`),
 * it draws it there (`pageEagle` on the link) in place of the drawing's.
 *
 * `skyAbove`: the page leaves room over the drawing (on a wide screen, where it
 * lies behind the whole section), so its sky goes on up past its top edge, for
 * whoever shows it to dissolve into the page there (BanffSceneViewer).
 */
export function BanffSketch({ className, reduceMotion, paused = false, link = null, eagleIn3d = false, skyAbove = false }) {
  const ref = useRef(null)
  const stageRef = useRef(null)
  const herdRef = useRef(null)
  const coupleRef = useRef(null)
  const riverRef = useRef(null)
  const eagleRef = useRef(null)
  const pageEagleRef = useRef(null)
  const feathersRef = useRef(null)
  const ducksRef = useRef(null)
  const layer = useContext(ArtLayerContext)
  const scene = useIdleScene()
  const { play, drawn, visible } = useSketchPlayback(ref, scene, reduceMotion)
  const still = play === 'static'
  const stillTrout = useMemo(() => (still ? stillSchool() : null), [still])

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const pointer = usePointer(!reduceMotion)
  const moving = reduceMotion ? 0 : 1
  // Paused, the planes ease back to where the drawing has them.
  const settled = useMotionValue(1)
  useEffect(() => {
    const easing = animate(settled, paused ? 0 : 1, { duration: reduceMotion ? 0 : 0.6, ease: [0.4, 0, 0.2, 1] })
    return () => easing.stop()
  }, [paused, reduceMotion, settled])
  const glow = useDepth(scrollYProgress, pointer, 36 * moving, 2 * moving, settled)
  const clouds = useDepth(scrollYProgress, pointer, 44 * moving, 3 * moving, settled)
  const far = useDepth(scrollYProgress, pointer, 28 * moving, 4 * moving, settled)
  const range = useDepth(scrollYProgress, pointer, 18 * moving, 7 * moving, settled)
  const birds = useDepth(scrollYProgress, pointer, 30 * moving, 6 * moving, settled)
  const mist = useDepth(scrollYProgress, pointer, 22 * moving, 9 * moving, settled)
  const mid = useDepth(scrollYProgress, pointer, 10 * moving, 11 * moving, settled)
  const near = useDepth(scrollYProgress, pointer, 0, 14 * moving, settled)
  const trees = useDepth(scrollYProgress, pointer, -14 * moving, 18 * moving, settled)
  const particles = useDepth(scrollYProgress, pointer, -26 * moving, 22 * moving, settled)

  const figures = { root: ref, stage: stageRef, herd: herdRef, couple: coupleRef, river: riverRef, eagle: eagleRef, pageEagle: pageEagleRef, feathers: feathersRef, ducks: ducksRef }
  // Whether the drawing is under the 3D view now: read by its life each frame, which goes on regardless.
  const under = useRef(paused)
  useEffect(() => {
    under.current = paused
  }, [paused])
  const inThree = useRef(eagleIn3d)
  useEffect(() => {
    inThree.current = eagleIn3d
  }, [eagleIn3d])
  useLife(play === 'on' && visible, under, inThree, link, layer, figures, [near.x, near.y], scene?.ducks, drawn)
  useStillPerch(still && scene !== null, link, layer, eagleIn3d, figures)
  useStillHerd(still && scene !== null, figures)

  // Keep the pencil lines a fine, even weight on screen however large the drawing is shown.
  useLineWeight(stageRef)
  // How far the sky goes on up (--sk-above), for the weather's sky and rain to go up with it.
  useRoomAbove(ref, stageRef, skyAbove)
  const weather = useWeatherStyle()

  return (
    <div
      ref={ref}
      style={weather}
      role="img"
      aria-label="Hand-drawn panorama of the Canadian Rockies at Banff: snow-capped peaks above forested foothills, with a soft morning sun and rainbow overhead, a wooden footbridge over the river, and a bride and groom holding hands on the riverbank, deer grazing along the bank, ducks on the water, trout in the river, birds far overhead and a bald eagle soaring above the peaks to fish."
      data-play={play}
      data-drawn={drawn || undefined}
      data-active={visible && !paused ? 'true' : 'false'}
      data-sky={skyAbove ? 'above' : undefined}
      className={cn('sk-root pointer-events-none select-none', className)}
    >
      <div ref={stageRef} className="sk-stage">
        {scene ? (
          <>
            {/* Soft morning light from the left, over a pale sky; moonlight in the dark theme. */}
            <Layer depth={glow}>
              <div className="sk-fade absolute inset-0" style={timing(0.2, 3)}>
                <div className="sk-sky absolute inset-x-0 -top-[10%] h-[65%]" />
                <div
                  className="sk-glow sk-breathe absolute rounded-full"
                  style={{
                    ...boxStyle({ x: -420, y: -420, w: 1500, h: 1100 }),
                    '--p': '16s',
                    '--o1': 0.5,
                    '--o2': 0.95,
                  }}
                />
              </div>
            </Layer>

            {/* The sun, drawn into the same morning sky and kept well left of the rainbow. */}
            <Layer depth={glow}>
              <div className="sk-fade absolute inset-0" style={timing(TIMING.washes + 0.5, 3.2)}>
                <div className="wx-sun absolute inset-0">
                  <SketchSun />
                </div>
              </div>
            </Layer>

            {/* A rainbow opposite the low sun, coming softly once the drawing is washed in colour: as far off as the sky, behind the clouds and the land. */}
            <Layer depth={glow}>
              <div className="sk-fade absolute inset-0" style={timing(TIMING.washes + 1.2, 7)}>
                <div className="wx-sun absolute inset-0">
                  <div className="sk-breathe absolute inset-0" style={{ '--p': '23s', '--o1': 0.78, '--o2': 1 }}>
                    <SketchRainbow />
                  </div>
                </div>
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

            {/* The weather's sky: its wash, its clouds and its lightning, behind the land. */}
            <Layer depth={clouds}>
              <WeatherSky off={paused} />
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
                      className="sk-mist sk-breathe size-full"
                      style={{
                        '--o1': band.opacity * 0.55,
                        '--o2': band.opacity,
                        '--p': `${band.period * 0.6}s`,
                      }}
                    />
                  </div>
                ))}
              </div>
            </Layer>

            {/* The weather's fog in the valley. */}
            <Layer depth={mist}>
              <WeatherMist off={paused} />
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
              {/* A bald eagle soaring over the range: out of sight until it comes. */}
              <div
                ref={eagleRef}
                key={still ? 'still' : 'living'}
                className="absolute inset-0"
                style={{ visibility: still ? 'visible' : 'hidden' }}
              >
                <SketchEagle parts={still ? EAGLE_STILL : null} />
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

            {/* The river: its wash, the trout that live in it, and over them the lines of its ripples and its banks. */}
            <Layer depth={near}>
              <SketchWater water={scene.water} />
            </Layer>

            <Layer depth={near}>
              <div className="sk-fade absolute" style={{ ...boxStyle(RIVER_BOX), ...timing(TIMING.washes + 0.6, 2.4) }}>
                <SketchRiver key={still ? 'still' : 'living'} ref={riverRef} trout={stillTrout} />
              </div>
            </Layer>

            <Layer depth={near}>
              <SketchNear water={scene.water} shore={scene.shore} couple={scene.couple} />
              {/* The bride and groom on the bank. */}
              <div ref={coupleRef} key={still ? 'still' : 'living'} className="absolute" style={boxStyle(COUPLE.box)}>
                <SketchCouple frame={still ? COUPLE_STILL : COUPLE_START} />
              </div>
              {/* A pair of mallards paddling past the bridge's reflection, turning, and coming back; startled as the eagle strikes, they fly up and on a little way. */}
              <div className="sk-fade absolute inset-0" style={timing(TIMING.ducks, 1.6)}>
                <div ref={ducksRef} key={still ? 'still' : 'living'} className="absolute inset-0 will-change-transform">
                  {farFirst(scene.ducks.pair).map(({ duck, index }) => (
                    <div key={index} className="absolute" style={boxStyle(duck.box)}>
                      <SketchDuck ducks={scene.ducks} duck={duck} name={`duck${index}`} />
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
                  <SketchTree tree={tree} washes={TIMING.washes} />
                </div>
              ))}
            </Layer>

            {reduceMotion ? null : (
              <Layer depth={particles}>
                <div className="sk-fade absolute inset-0" style={timing(8.4, 3)}>
                  {scene.particles.map((particle, index) => (
                    <span
                      key={index}
                      className="sk-fall absolute rounded-full bg-(--sk-fleck)"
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

            {/* The weather over everything: the light of the hour, rain, snow, fog, gusts, a lightning flash. */}
            <WeatherFront off={paused} />

            {/* The sky dissolves into the page above, the water into the page below. */}
            <div className="sk-edges absolute inset-0" />
          </>
        ) : null}
      </div>
      {/* The eagle again, over the page: out of sight until it comes to stand on the title. */}
      {layer
        ? createPortal(
            <div className="absolute inset-0">
              <PageEagle key={still ? 'eagle-still' : 'eagle-living'} ref={pageEagleRef} />
              <LooseFeathers key={still ? 'feathers-still' : 'feathers-living'} ref={feathersRef} />
            </div>,
            layer,
          )
        : null}
    </div>
  )
}
