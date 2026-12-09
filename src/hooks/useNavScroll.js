import { useEffect, useState } from 'react'

const HIDE_AFTER = 140
const THRESHOLD = 6

function read(lastHidden = false) {
  const y = Math.max(0, window.scrollY)
  return { y, scrolled: y > 8, pastHero: y > window.innerHeight * 0.82, hidden: y > HIDE_AFTER && lastHidden }
}

/**
 * Scroll state for the navbar: hide on scroll down, reveal on scroll up,
 * and know when we've scrolled past a full-screen hero. Re-renders only on change.
 */
export function useNavScroll() {
  const [state, setState] = useState(() => read())

  useEffect(() => {
    let lastY = window.scrollY
    let hidden = false
    let frame = 0

    const update = () => {
      frame = 0
      const y = Math.max(0, window.scrollY)
      if (Math.abs(y - lastY) > THRESHOLD) {
        hidden = y > lastY && y > HIDE_AFTER
        lastY = y
      }
      if (y <= HIDE_AFTER) hidden = false
      const next = read(hidden)
      setState((previous) =>
        previous.scrolled === next.scrolled && previous.pastHero === next.pastHero && previous.hidden === next.hidden
          ? previous
          : next,
      )
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  return state
}
