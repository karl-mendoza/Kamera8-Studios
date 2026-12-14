/**
 * The parts every pencil sketch is put together from (the About page's Banff
 * panorama and the Contact page's lake): its strokes, each drawn on at the
 * pen's pace; the fills that fade in once their lines are down; its planes,
 * each the full size of the drawing, and the layers that part them with scroll
 * and pointer for depth; and the trees, clouds and birds every sketch shares
 * (drawn as sketch/pencil.js builds them). Their look is banffSketch.css's.
 */
import { motion } from 'motion/react'
import { cn } from '@/utils/cn'
import { DARK, INK, PAPER } from './pencil'
import { timing, VIEW_BOX } from './sketchFrame'

/** One pen stroke, drawn on at a steady pace when the sketch plays. */
export function Stroke({ stroke }) {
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

export function Strokes({ list }) {
  return list.map((stroke, index) => <Stroke key={index} stroke={stroke} />)
}

/**
 * One shape of a figure (the couple, a deer, a duck): a fill, a pencil
 * outline, or both. Outlines keep their weight on screen like the other lines.
 * `part` names a shape the page redraws as the figure moves.
 */
export function Shape({ shape, part, className, style }) {
  const outline = shape.line != null
  const width = shape.width ?? 0.42
  return (
    <path
      d={shape.d}
      data-part={part}
      className={cn(outline && 'sk-line', className)}
      fill={shape.fill ?? 'none'}
      fillOpacity={shape.opacity}
      stroke={outline ? (shape.stroke ?? DARK) : undefined}
      strokeOpacity={shape.line}
      strokeWidth={outline ? width : undefined}
      strokeLinecap={outline ? 'round' : undefined}
      strokeLinejoin={outline ? 'round' : undefined}
      style={outline ? { '--w': width, ...style } : style}
    />
  )
}

export function Shapes({ list }) {
  return list.map((shape, index) => <Shape key={index} shape={shape} />)
}

/** Fills (colour washes, paper masks) that fade in once their lines are drawn. */
export function Fade({ at, dur = 1.6, children }) {
  return (
    <g className="sk-fade" style={timing(at, dur)}>
      {children}
    </g>
  )
}

/** One plane of the drawing, the full size of the scene. Its class sets its colours at night (banffSketch.css). */
export function Plane({ className, children }) {
  return (
    <svg viewBox={VIEW_BOX} className={cn('absolute inset-0 size-full overflow-visible', className)} aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

/** One tree — a tall spruce or a bare aspen — in its own small box, so it can sway cheaply. `washes`: the beat its colour washes in. */
export function SketchTree({ tree, washes }) {
  const { box } = tree
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="sk-plane-tree absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
      {tree.kind === 'spruce' ? (
        <>
          {/* Paper behind the boughs hides the mountains drawn behind the tree. */}
          <g className="sk-fade" style={timing(tree.at, 0.8)}>
            <path d={tree.silhouette} fill={PAPER} />
          </g>
          <Fade at={washes + 0.6} dur={1.8}>
            <path d={tree.silhouette} fill="var(--sk-wash-forest)" fillOpacity="0.2" />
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
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="sk-plane-cloud absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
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

/** A plane of the drawing, shifted with scroll and pointer for depth. Composited, so moving it never repaints the drawing. */
export function Layer({ depth, children }) {
  return (
    <motion.div className="absolute inset-0 will-change-transform" style={depth}>
      {children}
    </motion.div>
  )
}
