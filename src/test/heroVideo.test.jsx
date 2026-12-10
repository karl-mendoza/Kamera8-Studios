import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HeroTimeline } from '@/components/sections/HeroTimeline'
import { HeroVideo } from '@/components/sections/HeroVideo'
import { resolveHeroVideo } from '@/data/site'
import { createClock } from '@/utils/clock'
import { formatTimecode } from '@/utils/format'
import { isYouTubeUrl, parseYouTubeId } from '@/utils/youtube'

describe('YouTube links', () => {
  it('reads the video id from every common link format', () => {
    expect(parseYouTubeId('https://youtu.be/X1MRviPGIL4?si=v17WONUhr5RRifWK')).toBe('X1MRviPGIL4')
    expect(parseYouTubeId('https://www.youtube.com/watch?v=X1MRviPGIL4&t=30s')).toBe('X1MRviPGIL4')
    expect(parseYouTubeId('https://m.youtube.com/watch?v=X1MRviPGIL4')).toBe('X1MRviPGIL4')
    expect(parseYouTubeId('https://www.youtube.com/shorts/X1MRviPGIL4')).toBe('X1MRviPGIL4')
    expect(parseYouTubeId('https://www.youtube.com/embed/X1MRviPGIL4')).toBe('X1MRviPGIL4')
    expect(parseYouTubeId('https://www.youtube.com/live/X1MRviPGIL4?feature=share')).toBe('X1MRviPGIL4')
    expect(parseYouTubeId('https://www.youtube.com/@kamera8studios')).toBeNull()
    expect(parseYouTubeId('https://example.com/watch?v=X1MRviPGIL4')).toBeNull()
    expect(parseYouTubeId('/hero.mp4')).toBeNull()
    expect(isYouTubeUrl('https://www.youtube.com/@kamera8studios')).toBe(true)
  })

  it('builds the hero film settings', () => {
    expect(resolveHeroVideo('', '')).toBeNull()
    expect(resolveHeroVideo('https://www.youtube.com/@kamera8studios')).toBeNull()

    expect(resolveHeroVideo('https://youtu.be/X1MRviPGIL4?si=abc')).toMatchObject({
      type: 'youtube',
      youTubeId: 'X1MRviPGIL4',
      poster: 'https://i.ytimg.com/vi/X1MRviPGIL4/maxresdefault.jpg',
      posterFallback: 'https://i.ytimg.com/vi/X1MRviPGIL4/hqdefault.jpg',
    })
    // A YouTube link as the poster uses that video's thumbnail.
    expect(resolveHeroVideo('https://youtu.be/X1MRviPGIL4', 'https://youtu.be/x5_l91N16Og').poster).toBe(
      'https://i.ytimg.com/vi/x5_l91N16Og/maxresdefault.jpg',
    )
    expect(resolveHeroVideo('https://youtu.be/X1MRviPGIL4', '/poster.jpg')).toMatchObject({
      poster: '/poster.jpg',
      posterFallback: null,
    })
    expect(resolveHeroVideo('/hero.mp4', '')).toMatchObject({ type: 'file', src: '/hero.mp4', poster: '', delayMs: 0 })
    expect(resolveHeroVideo('/hero.mp4', '', '2.5').delayMs).toBe(2500)
    expect(resolveHeroVideo('/hero.mp4', '', 999).delayMs).toBe(30000)
    expect(resolveHeroVideo('/hero.mp4', '', 'abc').delayMs).toBe(0)
  })
})

describe('YouTube hero film', () => {
  let player
  let options

  beforeEach(() => {
    player = { mute: vi.fn(), playVideo: vi.fn(), pauseVideo: vi.fn(), destroy: vi.fn() }
    options = null
    window.YT = {
      PlayerState: { PLAYING: 1, PAUSED: 2 },
      Player: vi.fn(function Player(target, playerOptions) {
        options = playerOptions
        const iframe = document.createElement('iframe')
        target.replaceWith(iframe)
        return player
      }),
    }
  })

  afterEach(() => {
    delete window.YT
  })

  const video = resolveHeroVideo('https://youtu.be/X1MRviPGIL4?si=abc')

  it('keeps the poster up for the start delay before playing', async () => {
    vi.useFakeTimers()
    try {
      const delayed = resolveHeroVideo('https://youtu.be/X1MRviPGIL4', '', 4)
      expect(delayed.delayMs).toBe(4000)
      render(<HeroVideo video={delayed} paused={false} />)
      await act(async () => {})
      act(() => options.events.onReady({ target: player }))
      expect(player.playVideo).not.toHaveBeenCalled()

      act(() => vi.advanceTimersByTime(3900))
      expect(player.playVideo).not.toHaveBeenCalled()
      act(() => vi.advanceTimersByTime(200))
      expect(player.playVideo).toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('plays the film muted and looping, without controls, behind its poster', async () => {
    const { container } = render(<HeroVideo video={video} paused={false} />)
    await act(async () => {})

    expect(window.YT.Player).toHaveBeenCalledOnce()
    expect(options).toMatchObject({
      host: 'https://www.youtube-nocookie.com',
      videoId: 'X1MRviPGIL4',
      playerVars: { autoplay: 0, mute: 1, loop: 1, playlist: 'X1MRviPGIL4', controls: 0, playsinline: 1 },
    })
    const iframe = container.querySelector('iframe')
    expect(iframe).toHaveAttribute('aria-hidden', 'true')
    expect(iframe).toHaveAttribute('tabindex', '-1')

    const poster = container.querySelector('img')
    expect(poster).toHaveAttribute('src', 'https://i.ytimg.com/vi/X1MRviPGIL4/maxresdefault.jpg')
    expect(poster).toHaveClass('opacity-100')

    act(() => {
      options.events.onReady({ target: player })
      options.events.onStateChange({ data: 1 })
    })
    expect(player.mute).toHaveBeenCalled()
    expect(player.playVideo).toHaveBeenCalled()
    // Poster fades away once the film is actually playing.
    expect(poster).toHaveClass('opacity-0')
  })

  it('follows the hero pause button and cleans up', async () => {
    const { rerender, unmount } = render(<HeroVideo video={video} paused={false} />)
    await act(async () => {})
    act(() => options.events.onReady({ target: player }))

    rerender(<HeroVideo video={video} paused />)
    expect(player.pauseVideo).toHaveBeenCalledOnce()
    rerender(<HeroVideo video={video} paused={false} />)
    expect(player.playVideo).toHaveBeenCalledTimes(2)

    unmount()
    expect(player.destroy).toHaveBeenCalled()
  })

  it('falls back to the standard thumbnail when there is no HD one', async () => {
    const { container } = render(<HeroVideo video={video} paused={false} />)
    await act(async () => {})
    const poster = container.querySelector('img')
    Object.defineProperty(poster, 'naturalWidth', { value: 120 })
    act(() => poster.dispatchEvent(new Event('load')))
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://i.ytimg.com/vi/X1MRviPGIL4/hqdefault.jpg')
    expect(screen.queryAllByRole('img')).toHaveLength(0) // decorative only
  })
})

describe('hero timeline', () => {
  it('formats film timecode at 24 fps', () => {
    expect(formatTimecode(0)).toBe('00:00:00:00')
    expect(formatTimecode(12.5)).toBe('00:00:12:12')
    expect(formatTimecode(3725.99)).toBe('01:02:05:23')
    expect(formatTimecode(NaN)).toBe('00:00:00:00')
  })

  it("follows the YouTube player's position and length", async () => {
    vi.useFakeTimers()
    const state = { time: 0, duration: 90, status: 2 }
    const player = {
      mute: vi.fn(),
      playVideo: vi.fn(),
      pauseVideo: vi.fn(),
      destroy: vi.fn(),
      getCurrentTime: () => state.time,
      getDuration: () => state.duration,
      getPlayerState: () => state.status,
    }
    window.YT = {
      PlayerState: { PLAYING: 1, PAUSED: 2 },
      Player: vi.fn(function Player(target, playerOptions) {
        target.replaceWith(document.createElement('iframe'))
        setTimeout(() => playerOptions.events.onReady({ target: player }))
        return player
      }),
    }
    try {
      const clock = createClock()
      const film = resolveHeroVideo('https://youtu.be/X1MRviPGIL4', '', 0)
      const { container } = render(
        <>
          <HeroVideo video={film} paused={false} clock={clock} />
          <HeroTimeline clock={clock} />
        </>,
      )
      await act(async () => {})
      // Before playback: standing by at the start.
      act(() => vi.advanceTimersByTime(300))
      expect(container.querySelector('[data-timeline]')).toHaveAttribute('data-playing', 'false')
      expect(container.textContent).toContain('00:00:00:00')

      // The player reports 12.5 s of a 90 s film: the playhead and timecode follow.
      Object.assign(state, { time: 12.5, status: 1 })
      act(() => vi.advanceTimersByTime(300))
      expect(container.querySelector('[data-timeline]')).toHaveAttribute('data-playing', 'true')
      expect(container.textContent).toMatch(/00:00:12:[0-9][0-9]/)
      expect(container.textContent).toContain('00:01:30:00')
      const playhead = container.querySelector('[style*="left"]')
      expect(parseFloat(playhead.style.left)).toBeCloseTo((12.5 / 90) * 100, 0)

      // Seeking (or the loop restarting) moves it straight back.
      Object.assign(state, { time: 0.2 })
      act(() => vi.advanceTimersByTime(300))
      expect(parseFloat(container.querySelector('[style*="left"]').style.left)).toBeLessThan(2)
    } finally {
      vi.useRealTimers()
      delete window.YT
    }
  })
})
