import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { usePageVisible } from '../usePageVisible'
import styles from './cameras.module.css'
import StatusPill from './StatusPill'
import { useCameras } from './useCameras'
import { useMjpegStream } from './useMjpegStream'

const SWIPE_MIN_PX = 60
const TAP_MAX_PX = 10

export default function CameraViewer() {
  const { name = '' } = useParams()
  // Keyed by name, so switching camera starts from a clean slate.
  return <Viewer key={name} name={name} />
}

/** One camera at full rate, filling the screen. */
function Viewer({ name }: { name: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const pageVisible = usePageVisible()
  const { cameras, loaded } = useCameras()
  const names = cameras.map(camera => camera.name)
  const camera = cameras.find(candidate => candidate.name === name)
  const offline = loaded && !camera

  const image = useRef<HTMLImageElement>(null)
  const latestFrame = useRef<Blob | null>(null)
  const stream = useMjpegStream({
    name,
    image,
    latestFrame,
    enabled: pageVisible && !offline,
    measureRate: true,
  })
  const live = stream.status === 'live'

  const container = useRef<HTMLDivElement>(null)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const [controlsShown, setControlsShown] = useState(true)
  const [fullscreen, setFullscreen] = useState(false)

  const close = useCallback(() => {
    // Back to the grid we came from if there is one, otherwise open the grid.
    if (location.key !== 'default') navigate(-1)
    else navigate('/cameras', { replace: true })
  }, [location.key, navigate])

  const step = useCallback(
    (direction: 1 | -1) => {
      if (names.length < 2) return
      const index = names.indexOf(name)
      const next = names[(index + direction + names.length) % names.length]
      if (next && next !== name)
        navigate(`/cameras/${encodeURIComponent(next)}`, { replace: true })
    },
    [name, names, navigate]
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) close()
      else if (event.key === 'ArrowRight') step(1)
      else if (event.key === 'ArrowLeft') step(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [close, step])

  // The page behind must not scroll while the viewer covers it.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  // Keep the phone's screen on while watching.
  useEffect(() => {
    if (!pageVisible || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let released = false
    navigator.wakeLock.request('screen').then(
      sentinel => {
        lock = sentinel
        if (released) void sentinel.release()
      },
      () => undefined // refused, for example in battery saver mode
    )
    return () => {
      released = true
      void lock?.release()
    }
  }, [pageVisible])

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void container.current?.requestFullscreen().catch(() => undefined)
  }

  const saveSnapshot = () => {
    const frame = latestFrame.current
    if (!frame) return
    const url = URL.createObjectURL(frame)
    const link = document.createElement('a')
    link.href = url
    link.download = `${name}-${timestamp()}.jpg`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const onPointerDown = (event: PointerEvent) => {
    pointerStart.current = { x: event.clientX, y: event.clientY }
  }

  const onPointerUp = (event: PointerEvent) => {
    const start = pointerStart.current
    pointerStart.current = null
    if (!start) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > 2 * Math.abs(dy))
      step(dx < 0 ? 1 : -1)
    else if (Math.abs(dx) < TAP_MAX_PX && Math.abs(dy) < TAP_MAX_PX)
      setControlsShown(shown => !shown)
  }

  const bar = (side: string | undefined) =>
    `${styles.bar} ${side} ${controlsShown ? '' : styles.barHidden}`

  return (
    <div ref={container} className={styles.viewer}>
      <div
        className={styles.stage}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <img
          ref={image}
          className={styles.viewerImage}
          data-stale={!live}
          hidden={!stream.hasFrame}
          alt={`Camera ${name}`}
          draggable={false}
        />
        {!live && (
          <p className={styles.notice}>
            {offline
              ? `${name} is not connected.`
              : stream.status === 'idle'
                ? 'Paused'
                : stream.status === 'stalled'
                  ? 'No signal from the camera.'
                  : (camera?.error ?? 'Connecting...')}
          </p>
        )}
      </div>

      <div className={bar(styles.barTop)}>
        <IconButton label="Back to all cameras" onClick={close}>
          <path d="M15 5l-7 7 7 7" />
        </IconButton>
        <span className={styles.viewerName}>{name}</span>
        {live && stream.frameRate !== null && (
          <span className={styles.rate}>{stream.frameRate} fps</span>
        )}
        <StatusPill status={offline ? 'offline' : stream.status} />
      </div>

      <div className={bar(styles.barBottom)}>
        <IconButton
          label="Previous camera"
          onClick={() => step(-1)}
          disabled={names.length < 2}
        >
          <path d="M15 5l-7 7 7 7" />
        </IconButton>
        <IconButton
          label="Save a snapshot"
          onClick={saveSnapshot}
          disabled={!stream.hasFrame}
        >
          <path d="M4 8h3.5l1.5-2h6l1.5 2H20v11H4z" />
          <circle cx="12" cy="13.5" r="3.5" />
        </IconButton>
        {document.fullscreenEnabled && (
          <IconButton
            label={fullscreen ? 'Leave fullscreen' : 'Fullscreen'}
            onClick={toggleFullscreen}
          >
            {fullscreen ? (
              <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
            ) : (
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            )}
          </IconButton>
        )}
        <IconButton
          label="Next camera"
          onClick={() => step(1)}
          disabled={names.length < 2}
        >
          <path d="M9 5l7 7-7 7" />
        </IconButton>
      </div>
    </div>
  )
}

interface IconButtonProps {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}

function IconButton({ label, onClick, disabled, children }: IconButtonProps) {
  return (
    <button
      className={styles.iconButton}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        {children}
      </svg>
    </button>
  )
}

function timestamp(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  return `${date}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}
