import { useEffect, useRef, useState } from 'react'
import { useAllowed } from '@/consent/useConsent'
import { cn } from '@/utils/cn'

const YOUTUBE_API_SRC = 'https://www.youtube.com/iframe_api'
let youTubeApi = null

/** Loads YouTube's IFrame Player API once (https://developers.google.com/youtube/iframe_api_reference). */
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  youTubeApi ??= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve(window.YT)
    }
    const script = document.createElement('script')
    script.src = YOUTUBE_API_SRC
    script.async = true
    script.onerror = () => {
      youTubeApi = null
      script.remove()
      reject(new Error('The YouTube player could not be loaded.'))
    }
    document.head.append(script)
  })
  return youTubeApi
}

/** Image shown until the film is playing (and whenever it can't play). */
function Poster({ src, fallback, hidden }) {
  const [current, setCurrent] = useState({ for: src, src, fallback })
  // Start again when a different poster is passed in (derived state).
  if (current.for !== src) setCurrent({ for: src, src, fallback })
  if (!current.src) return null
  return (
    <img
      src={current.src}
      alt=""
      aria-hidden="true"
      fetchPriority="high"
      decoding="async"
      onLoad={(event) => {
        // YouTube answers a missing HD thumbnail with a 120×90 placeholder.
        if (current.fallback && event.currentTarget.naturalWidth <= 120) {
          setCurrent({ ...current, src: current.fallback, fallback: null })
        }
      }}
      onError={() => current.fallback && setCurrent({ ...current, src: current.fallback, fallback: null })}
      className={cn(
        'absolute inset-0 size-full object-cover transition-opacity duration-1000 ease-out',
        hidden ? 'opacity-0' : 'opacity-100',
      )}
    />
  )
}

/**
 * A muted, looping YouTube film filling its container like object-fit: cover.
 * Controls are hidden, the player ignores the pointer, and the poster covers
 * YouTube's loading screen until playback starts.
 */
function YouTubeBackground({ videoId, poster, posterFallback, paused, clock }) {
  const hostRef = useRef(null)
  const playerRef = useRef(null)
  const pausedRef = useRef(paused)
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    let cancelled = false
    let player = null

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !host) return
        // The API replaces this element with its iframe; React never renders inside `host`.
        const target = document.createElement('div')
        host.replaceChildren(target)
        player = new YT.Player(target, {
          host: 'https://www.youtube-nocookie.com',
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 0, // playback is started below, once the start delay is over
            mute: 1,
            loop: 1,
            playlist: videoId, // required for a single video to loop
            controls: 0,
            disablekb: 1,
            fs: 0,
            rel: 0,
            iv_load_policy: 3,
            playsinline: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              playerRef.current = event.target
              event.target.mute()
              if (pausedRef.current) event.target.pauseVideo()
              else event.target.playVideo()
            },
            onStateChange: (event) => {
              if (event.data === YT.PlayerState.PLAYING) setStarted(true)
            },
            // Embedding disabled, private or removed video: the poster stays.
            onError: () => setStarted(false),
          },
        })
        const iframe = host.querySelector('iframe')
        if (iframe) {
          iframe.title = 'Background film'
          iframe.tabIndex = -1
          iframe.setAttribute('aria-hidden', 'true')
        }
      })
      .catch(() => {
        // Blocked by the browser or network: the poster stays.
      })

    return () => {
      cancelled = true
      playerRef.current = null
      try {
        player?.destroy?.()
      } catch {
        // The player may not have finished setting up.
      }
      host?.replaceChildren()
      setStarted(false)
    }
  }, [videoId])

  // Report the playback position to the timeline bar a few times a second.
  useEffect(() => {
    if (!clock) return undefined
    const timer = setInterval(() => {
      const player = playerRef.current
      if (typeof player?.getCurrentTime !== 'function') return
      clock.set({
        time: player.getCurrentTime() || 0,
        duration: player.getDuration?.() || 0,
        // Playing, or briefly buffering while playing (YouTube states 1 and 3).
        playing: [window.YT?.PlayerState?.PLAYING ?? 1, window.YT?.PlayerState?.BUFFERING ?? 3].includes(
          player.getPlayerState?.(),
        ),
      })
    }, 250)
    return () => clearInterval(timer)
  }, [clock])

  useEffect(() => {
    pausedRef.current = paused
    const player = playerRef.current
    if (!player) return
    if (paused) player.pauseVideo?.()
    else player.playVideo?.()
  }, [paused])

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ containerType: 'size' }}>
      {/* 16:9 box sized to cover the hero, slightly oversized to crop YouTube's edge overlays. */}
      <div
        ref={hostRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-1000 [&>iframe]:block [&>iframe]:size-full',
          started ? 'opacity-100' : 'opacity-0',
        )}
        style={{ width: 'max(116cqw, 206.2cqh)', height: 'max(116cqh, 65.25cqw)' }}
      />
      <Poster src={poster} fallback={posterFallback} hidden={started} />
    </div>
  )
}

/** A muted, looping video file (MP4/WebM). */
function FileBackground({ src, poster, posterFallback, paused, clock }) {
  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !clock) return undefined
    const report = () =>
      clock.set({ time: video.currentTime, duration: Number.isFinite(video.duration) ? video.duration : 0, playing: !video.paused })
    const events = ['timeupdate', 'play', 'pause', 'loadedmetadata']
    events.forEach((name) => video.addEventListener(name, report))
    return () => events.forEach((name) => video.removeEventListener(name, report))
  }, [clock])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (paused) video.pause()
    else video.play()?.catch?.(() => {})
  }, [paused])

  return (
    <video
      ref={videoRef}
      className="size-full object-cover"
      src={src}
      poster={poster || posterFallback || undefined}
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
    />
  )
}

/**
 * The hero's background film: YouTube or a video file, as configured in site.hero.video. YouTube's player may set
 * cookies, so without the visitor's consent it is never loaded and only the film's still picture shows.
 */
export function HeroVideo({ video, fallbackPoster, paused, clock }) {
  const poster = video.poster || fallbackPoster
  const mediaAllowed = useAllowed('media')
  // The poster (the film's first frame) stays on screen for video.delayMs before the film starts.
  const [delayOver, setDelayOver] = useState(!video.delayMs)
  useEffect(() => {
    if (delayOver) return undefined
    const timer = setTimeout(() => setDelayOver(true), video.delayMs)
    return () => clearTimeout(timer)
  }, [delayOver, video.delayMs])
  const held = paused || !delayOver

  if (video.type === 'youtube') {
    if (!mediaAllowed) return <Poster src={poster} fallback={video.posterFallback} />
    return (
      <YouTubeBackground
        videoId={video.youTubeId}
        poster={poster}
        posterFallback={video.posterFallback}
        paused={held}
        clock={clock}
      />
    )
  }
  return <FileBackground src={video.src} poster={poster} posterFallback={video.posterFallback} paused={held} clock={clock} />
}
