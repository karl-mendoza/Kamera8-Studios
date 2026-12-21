import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { formatDuration } from '@/utils/format'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'

const SOURCE_NAMES = { instagram: 'Instagram', facebook: 'Facebook' }
const IDLE_MS = 2600

function ControlButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-9 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white"
    >
      {children}
    </button>
  )
}

/**
 * Minimal custom video player: big play button, scrubber, time, mute,
 * full screen, auto-hiding controls and keyboard shortcuts (K / M / F).
 * Falls back to a link to the original post when the file can't be played.
 */
export function VideoPlayer({ src, poster, title, autoPlay = false, permalink, source, className, aspectRatio = 16 / 9 }) {
  const { t } = useI18n()
  const containerRef = useRef(null)
  const videoRef = useRef(null)
  const idleTimer = useRef(0)
  const touchWokeRef = useRef(false)

  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [muted, setMuted] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffering, setBuffering] = useState(false)
  const [failed, setFailed] = useState(!src)
  const [idle, setIdle] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  const play = useCallback(async () => {
    const video = videoRef.current
    if (!video) return
    try {
      await video.play()
    } catch (error) {
      // Autoplay with sound was blocked: retry muted (the viewer can unmute).
      if (error?.name === 'NotAllowedError' && !video.muted) {
        video.muted = true
        try {
          await video.play()
        } catch {
          /* still blocked — the big play button stays visible */
        }
      }
    }
  }, [])

  useEffect(() => {
    if (autoPlay && src) play()
  }, [autoPlay, src, play])

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === containerRef.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      clearTimeout(idleTimer.current)
    }
  }, [])

  const toggle = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused || video.ended) play()
    else video.pause()
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (video) video.muted = !video.muted
  }

  const toggleFullscreen = () => {
    const container = containerRef.current
    const video = videoRef.current
    if (document.fullscreenElement) document.exitFullscreen?.()
    else if (container?.requestFullscreen) container.requestFullscreen().catch(() => {})
    else video?.webkitEnterFullscreen?.() // iOS Safari
  }

  const wake = () => {
    setIdle(false)
    clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => setIdle(true), IDLE_MS)
  }

  const onKeyDown = (event) => {
    if (event.target instanceof HTMLInputElement) return
    const key = event.key.toLowerCase()
    if (key === 'k') toggle()
    else if (key === 'm') toggleMute()
    else if (key === 'f') toggleFullscreen()
    else return
    event.preventDefault()
    wake()
  }

  const seek = (event) => {
    const video = videoRef.current
    const value = Number(event.target.value)
    if (video && Number.isFinite(value)) {
      video.currentTime = value
      setTime(value)
    }
  }

  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0
  const controlsVisible = !playing || !idle

  if (failed) {
    return (
      <div
        className={cn('on-ink relative flex items-center justify-center overflow-hidden bg-black text-white', className)}
        style={{ aspectRatio }}
      >
        {poster ? <img src={poster} alt="" className="absolute inset-0 size-full object-cover opacity-35" /> : null}
        <div className="relative max-w-sm px-6 text-center">
          <p className="font-display text-2xl">{t('media.cantPlay')}</p>
          {permalink ? (
            <a href={permalink} target="_blank" rel="noopener noreferrer" className="link-underline mt-4 inline-block text-sm text-white/85">
              {t('media.watchOn', { source: SOURCE_NAMES[source] ?? t('media.originalPost') })}
            </a>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    // Keyboard shortcuts bubble up from the focused controls inside.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={containerRef}
      dir="ltr"
      className={cn('group/player on-ink relative overflow-hidden bg-black', !controlsVisible && 'cursor-none', className)}
      style={{ aspectRatio }}
      onPointerMove={wake}
      onPointerDown={(event) => {
        // On touch, the first tap only brings back hidden controls.
        touchWokeRef.current = event.pointerType === 'touch' && playing && idle
        wake()
      }}
      onKeyDown={onKeyDown}
    >
      {/* Captions aren't available from the Instagram / Facebook APIs. */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        playsInline
        preload="metadata"
        aria-label={title ? `${t('media.video')}: ${title}` : t('media.video')}
        className="size-full object-contain"
        onClick={() => {
          if (touchWokeRef.current) touchWokeRef.current = false
          else toggle()
        }}
        onPlay={() => {
          setPlaying(true)
          setStarted(true)
          wake()
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
        onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
        onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => setBuffering(false)}
        onError={() => setFailed(true)}
      />

      {!started ? (
        <button
          type="button"
          onClick={toggle}
          aria-label={title ? t('media.playTitle', { title }) : t('media.playVideo')}
          className="group/play absolute inset-0 flex items-center justify-center"
        >
          <span className="flex size-20 items-center justify-center rounded-full border border-white/60 bg-black/20 text-white backdrop-blur-md transition-[scale,background-color] duration-500 ease-out-expo group-hover/play:scale-105 group-hover/play:bg-black/35">
            <Play className="ml-1.5 size-7 fill-current" strokeWidth={0} />
          </span>
        </button>
      ) : null}

      {buffering && playing ? (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white">
          <Spinner className="size-8" />
        </span>
      ) : null}

      <div
        className={cn(
          'absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 via-black/30 to-transparent px-3 pt-12 pb-2 text-white transition-opacity duration-500 sm:px-4',
          started && controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <input
          type="range"
          className="video-range block"
          min={0}
          max={duration || 0}
          step="any"
          value={Math.min(time, duration || 0)}
          onChange={seek}
          aria-label={t('media.seek')}
          aria-valuetext={`${formatDuration(time)} ${t('media.of')} ${formatDuration(duration)}`}
          style={{ '--progress': `${progress}%` }}
          data-no-swipe=""
        />
        <div className="flex items-center gap-1">
          <ControlButton label={t(playing ? 'media.pauseKey' : 'media.playKey')} onClick={toggle}>
            {playing ? <Pause className="size-4.5 fill-current" strokeWidth={0} /> : <Play className="size-4.5 fill-current" strokeWidth={0} />}
          </ControlButton>
          <ControlButton label={t(muted ? 'media.unmuteKey' : 'media.muteKey')} onClick={toggleMute}>
            {muted ? <VolumeX className="size-4.5" strokeWidth={1.5} /> : <Volume2 className="size-4.5" strokeWidth={1.5} />}
          </ControlButton>
          <span className="ml-1 text-xs text-white/80 tabular-nums">
            {formatDuration(time)} <span className="text-white/70">/ {formatDuration(duration)}</span>
          </span>
          <span className="flex-1" />
          <ControlButton label={t(fullscreen ? 'media.exitFullscreenKey' : 'media.fullscreenKey')} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className="size-4.5" strokeWidth={1.5} /> : <Maximize className="size-4.5" strokeWidth={1.5} />}
          </ControlButton>
        </div>
      </div>
    </div>
  )
}
