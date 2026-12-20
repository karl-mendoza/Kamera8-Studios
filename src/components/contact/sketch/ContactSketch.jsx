import { animate, useMotionValue, useMotionValueEvent, useScroll } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { PAPER } from '@/components/sketch/pencil'
import { Fade, Layer, Plane, SketchBird, SketchCloud, SketchTree, Strokes } from '@/components/sketch/SketchKit'
import { boxStyle, pct, pctX, pctY, timing, useDepth, useLineWeight, usePointer, useRoomAbove, useSketchPlayback } from '@/components/sketch/sketchFrame'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { LakeActivity } from '../lake/LakeActivity'
import { buildScene, TIMING } from './contactScene'
import { WeatherFront, WeatherMist, WeatherSky } from '@/components/weather/Weather2D'
import { useWeatherStyle } from '@/components/weather/useWeatherStyle'
import '@/components/about/banffSketch.css'
import './contactSketch.css'

let savedLandscape

/** How long the 3D view takes to fade in or out over the drawing (LakeActivity, and .ct-art in contactSketch.css), in seconds. */
const SOLID_FADE = 0.48

/** Cache the landscape across visits and prepare it after the page has mounted. */
function useIdleScene() {
  const [scene, setScene] = useState(() => savedLandscape)
  useEffect(() => {
    if (scene) return undefined
    const prepare = () => {
      savedLandscape ??= buildScene()
      setScene(savedLandscape)
    }
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(prepare, { timeout: 400 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = window.setTimeout(prepare, 16)
    return () => window.clearTimeout(timer)
  }, [scene])
  return scene
}

/** The range beyond, pale with distance. */
function SketchFar({ far }) {
  return (
    <Plane className="sk-plane-far">
      <defs>
        <linearGradient id="ct-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.3" stopColor="var(--sk-wash-far)" stopOpacity="0" />
          <stop offset="0.8" stopColor="var(--sk-wash-far)" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <path d={far.fill} fill={PAPER} />
      <Fade at={TIMING.washes} dur={2.6}>
        <path d={far.fill} fill="url(#ct-far)" />
      </Fade>
      <Strokes list={far.strokes} />
    </Plane>
  )
}

/** The near range: its rock washed grey, the glacier ice-blue, the last of the sun warm on its summits; the forest on its lower slopes. */
function SketchRange({ range }) {
  return (
    <Plane className="sk-plane-range">
      <defs>
        <linearGradient id="ct-rock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.25" stopColor="var(--sk-wash-rock)" stopOpacity="0" />
          <stop offset="0.85" stopColor="var(--sk-wash-rock)" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="ct-alpenglow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--ct-alpenglow)" stopOpacity="0.38" />
          <stop offset="0.42" stopColor="var(--ct-alpenglow)" stopOpacity="0" />
        </linearGradient>
        {/* The ice bluest in the horn's shadow on its west side, paling into the sun. */}
        <linearGradient id="ct-ice" x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0.1" stopColor="var(--ct-wash-glacier)" stopOpacity="0.55" />
          <stop offset="0.75" stopColor="var(--ct-wash-glacier)" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <path d={range.fill} fill={PAPER} />
      <Fade at={TIMING.washes + 0.2} dur={2.4}>
        <path d={range.fill} fill="url(#ct-rock)" />
        <path d={range.glacier} fill="url(#ct-ice)" />
      </Fade>
      <Fade at={TIMING.washes + 0.8} dur={3.4}>
        <path d={range.fill} fill="url(#ct-alpenglow)" className="sk-breathe" style={{ '--p': '19s', '--o1': 0.7, '--o2': 1 }} />
      </Fade>
      <Strokes list={range.strokes} />
      <path d={range.forest.fill} fill={PAPER} />
      <Fade at={TIMING.washes + 0.4} dur={2.2}>
        <path d={range.forest.fill} fill="var(--sk-wash-forest)" fillOpacity="0.14" />
      </Fade>
      <Strokes list={range.forest.strokes} />
    </Plane>
  )
}

/** The forested hills on the left and the forest along the far shore. */
function SketchMid({ foothills, forest }) {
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
    </Plane>
  )
}

/** The lake: its wash of glacial colour, the ripples and reflections, and the light coming and going on it. */
function SketchLake({ lake }) {
  return (
    <Plane className="sk-plane-near">
      <defs>
        <linearGradient id="ct-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--ct-wash-lake)" stopOpacity="0.34" />
          <stop offset="1" stopColor="var(--ct-wash-lake)" stopOpacity="0.06" />
        </linearGradient>
      </defs>
      {/* Hold out the ends of the mountain layers beneath the lake's translucent wash. */}
      <path d={lake.area} fill={PAPER} />
      <Fade at={TIMING.washes + 0.1} dur={2.4}>
        <path d={lake.area} fill="url(#ct-lake)" />
      </Fade>
      <Strokes list={lake.strokes} />
      <Fade at={TIMING.washes + 1} dur={2}>
        <g className="ct-glints">
          {lake.glints.map((d, index) => (
            <path
              key={index}
              d={d}
              className="ct-glint sk-line sk-breathe"
              fill="none"
              stroke={lake.glint}
              strokeLinecap="round"
              style={{ '--w': 1.1, '--p': `${4.2 + index * 1.3}s`, '--pd': `${-index * 1.9}s`, '--o1': 0.05, '--o2': 0.85 }}
            />
          ))}
        </g>
      </Fade>
    </Plane>
  )
}

/** The near shore: the meadow, the rock at the water's edge, the people's shadows and the couple's reflection. */
function SketchShore({ shore, people }) {
  return (
    <Plane className="ct-plane-meadow">
      <path d={shore.meadow} fill={PAPER} />
      <Fade at={TIMING.washes + 0.3} dur={2.2}>
        <path d={shore.meadow} fill="var(--ct-wash-meadow)" fillOpacity="0.16" />
      </Fade>
      <Strokes list={people.reflection} />
      <path d={shore.rockFill} fill={PAPER} />
      <path d={shore.boulderFill} fill={PAPER} />
      <Fade at={TIMING.washes} dur={1.6}>
        <path d={shore.rockFill} fill="var(--sk-stone)" fillOpacity="0.14" />
        <path d={shore.boulderFill} fill="var(--sk-stone)" fillOpacity="0.12" />
      </Fade>
      <Strokes list={shore.strokes} />
      <Fade at={TIMING.washes + 0.6} dur={2}>
        {shore.flowers.map(({ d, color }) => (
          <path key={color} d={d} className="sk-line" fill="none" stroke={color} strokeOpacity="0.75" strokeLinecap="round" style={{ '--w': 1.6 }} />
        ))}
      </Fade>
      <Strokes list={people.shadows} />
    </Plane>
  )
}

/**
 * A hand-drawn alpine lake in the Canadian Rockies, for the Contact page: the
 * pen sets down the skylines, shades the peaks stroke by stroke, draws the
 * forest and the water, then the near shore and the people working on it;
 * colour washes in last, the last of the sun warm on the summits. Then it
 * comes alive: clouds drift, mist lies along the far shore, the light comes
 * and goes on the water, small birds cross far off, the trees sway, and the
 * planes part gently with scroll and pointer. With reduced motion it appears
 * finished and still. Purely decorative: it never captures the pointer.
 *
 * `paused`: under the scene's 3D view, it holds still with every plane where
 * the drawing has it. `skyAbove`: its sky goes on up past its top edge (as the
 * About page's sketch's does, BanffSketch), for whoever shows it to dissolve
 * into the page there. `lakeView`: the lake's 3D view (ContactSceneViewer);
 * once it is chosen the planes come to rest, and it fades in over them when
 * it is ready and they are still, so the two line up as one gives way to the
 * other.
 */
export function ContactSketch({ className, paused = false, skyAbove = false, lakeView, session }) {
  const ref = useRef(null)
  const stageRef = useRef(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const scene = useIdleScene()
  const { play, drawn, visible } = useSketchPlayback(ref, scene, reduceMotion)

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const chosen = lakeView?.mode === '3d'
  const fixed = paused || chosen
  const pointer = usePointer(!reduceMotion && !fixed)
  const moving = reduceMotion ? 0 : 1
  const settled = useMotionValue(1)
  // Whether every plane has come to rest where the drawing has it, which is where the 3D view has it too.
  const [resting, setResting] = useState(false)
  useMotionValueEvent(settled, 'change', (value) => setResting(value === 0))
  useEffect(() => {
    // The planes come to rest before the 3D view fades in over the drawing, so nothing shifts as one gives way to
    // the other; back on the drawing, they part again once the 3D view has faded out.
    const easing = animate(settled, fixed ? 0 : 1, { duration: reduceMotion ? 0 : 0.6, delay: fixed || reduceMotion ? 0 : SOLID_FADE, ease: [0.4, 0, 0.2, 1] })
    return () => easing.stop()
  }, [fixed, reduceMotion, settled])
  const solid = chosen && lakeView.ready && resting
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

  useLineWeight(stageRef)
  useRoomAbove(ref, stageRef, skyAbove)
  const weather = useWeatherStyle()

  return (
    <div
      ref={ref}
      style={weather}
      role="img"
      aria-label="Two kayakers and a paddle boat cross an alpine lake in the Canadian Rockies. On shore, a Filipino photographer directs a wedding couple on a rock at the water's edge."
      data-play={play}
      data-drawn={drawn || undefined}
      data-solid={solid ? 'true' : undefined}
      data-active={visible && !paused ? 'true' : 'false'}
      data-sky={skyAbove ? 'above' : undefined}
      className={cn('sk-root contact-sketch pointer-events-none select-none', className)}
    >
      <div ref={stageRef} className="sk-stage">
        {scene ? (
          <>
            {/* Warm evening light from the west, over a pale sky; moonlight and stars in the dark theme. */}
            <Layer depth={glow}>
              <div className="sk-fade absolute inset-0" style={timing(0.2, 3)}>
                <div className="sk-sky absolute inset-x-0 -top-[10%] h-[65%]" />
                <div className="sk-glow sk-breathe absolute rounded-full" style={{ ...boxStyle({ x: -420, y: -420, w: 1500, h: 1100 }), '--p': '16s', '--o1': 0.5, '--o2': 0.95 }} />
                <div className="ct-stars absolute inset-0">
                  {scene.stars.map((star, index) => (
                    <span
                      key={index}
                      className="ct-star sk-breathe absolute rounded-full"
                      style={{ left: pctX(star.x), top: pctY(star.y), width: star.size * 2, height: star.size * 2, '--p': `${star.period}s`, '--pd': `${-star.delay}s`, '--o1': star.opacity * 0.35, '--o2': star.opacity }}
                    />
                  ))}
                </div>
              </div>
            </Layer>

            <Layer depth={clouds}>
              {scene.clouds.map((cloud) => (
                <div key={cloud.id} className="sk-drift absolute" style={{ ...boxStyle(cloud.box), '--dx': `${(cloud.drift / cloud.box.w) * 100}%`, '--p': `${cloud.period}s` }}>
                  <SketchCloud cloud={cloud} />
                </div>
              ))}
            </Layer>

            {/* The weather's sky behind the land: in 3D, the sky behind the 3D view. */}
            <Layer depth={clouds}>
              <WeatherSky solid={solid} />
            </Layer>

            <div className="ct-art">
              <Layer depth={far}>
                <SketchFar far={scene.far} />
              </Layer>

              <Layer depth={range}>
                <SketchRange range={scene.range} />
              </Layer>
            </div>

            {/* Mist lying along the far shore, and a veil passing the peaks. */}
            <Layer depth={mist}>
              <div className="sk-fade absolute inset-0" style={timing(4.6, 3.2)}>
                {scene.mist.map((band, index) => (
                  <div
                    key={index}
                    className="sk-drift absolute"
                    style={{ ...boxStyle({ x: band.x - band.w / 2, y: band.y - band.h / 2, w: band.w, h: band.h }), '--dx': `${(band.drift / band.w) * 100}%`, '--p': `${band.period}s`, '--pd': `${-index * 5}s` }}
                  >
                    <div className="sk-mist sk-breathe size-full" style={{ '--o1': band.opacity * 0.55, '--o2': band.opacity, '--p': `${band.period * 0.6}s` }} />
                  </div>
                ))}
              </div>
            </Layer>

            {/* The weather's fog along the far shore. */}
            <Layer depth={mist}>
              <WeatherMist solid={solid} />
            </Layer>

            {/* Birds crossing the sky far off, and coming round again. */}
            <Layer depth={birds}>
              <div className="sk-fade absolute inset-0" style={timing(TIMING.birds, 1.6)}>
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

            <div className="ct-art">
              <Layer depth={mid}>
                <SketchMid foothills={scene.foothills} forest={scene.forest} />
              </Layer>

              <Layer depth={near}>
                <SketchLake lake={scene.lake} />
              </Layer>

              <Layer depth={near}>
                <SketchShore shore={scene.shore} people={scene.people} />
              </Layer>
            </div>
            <Layer depth={near}>
              <LakeActivity play={play} active={visible && !paused} view={lakeView} shown={solid} session={session} />
            </Layer>

            {/* Tall spruces framing the meadow on the right, each swaying a little in the breeze. */}
            <div className="ct-art">
              <Layer depth={trees}>
                {scene.trees.map((tree, index) => (
                  <div key={index} className="sk-sway absolute" style={{ ...boxStyle(tree.box), '--p': `${tree.sway}s`, '--pd': `${-index * 1.7}s`, '--a': '0.5deg' }}>
                    <SketchTree tree={tree} washes={TIMING.washes} />
                  </div>
                ))}
              </Layer>
            </div>

            {reduceMotion ? null : (
              <Layer depth={particles}>
                <div className="sk-fade absolute inset-0" style={timing(7.6, 3)}>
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
            <WeatherFront solid={solid} />

            {/* The sky dissolves into the page above, the meadow into the page below. */}
            <div className="sk-edges absolute inset-0" />
          </>
        ) : null}
      </div>
    </div>
  )
}
