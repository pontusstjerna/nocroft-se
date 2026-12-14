import { useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import type { CameraInfo } from '../api'
import { usePageVisible } from '../usePageVisible'
import styles from './cameras.module.css'
import { forgetCamera, getKnownCameras, subscribe } from './knownCameras'
import StatusPill from './StatusPill'
import { useCameras } from './useCameras'
import { useInView } from './useInView'
import { useMjpegStream } from './useMjpegStream'

const FULL_RATE_KEY = 'nocroft.cameras.fullRateGrid'
const PREVIEW_FPS = 1

export default function CamerasPage() {
  const { cameras, loaded, error } = useCameras()
  const known = useSyncExternalStore(subscribe, getKnownCameras)
  const [fullRate, setFullRate] = useState(
    () => localStorage.getItem(FULL_RATE_KEY) === 'true'
  )

  const online = new Set(cameras.map(camera => camera.name))
  const offline = loaded ? known.filter(name => !online.has(name)) : []

  const toggleFullRate = (checked: boolean) => {
    setFullRate(checked)
    localStorage.setItem(FULL_RATE_KEY, String(checked))
  }

  return (
    <div className={styles.page}>
      <header className={styles.toolbar}>
        <div>
          <h2 className={styles.title}>Cameras</h2>
          <p className={styles.count} aria-live="polite">
            {describeCount(loaded, cameras.length, offline.length)}
          </p>
        </div>
        <label className={styles.switch}>
          <input
            type="checkbox"
            role="switch"
            checked={fullRate}
            onChange={event => toggleFullRate(event.target.checked)}
          />
          <span className={styles.track} aria-hidden="true"></span>
          Full rate
        </label>
      </header>

      {error && (
        <p className={styles.banner} role="alert">
          {error} Retrying...
        </p>
      )}

      {loaded && cameras.length === 0 && offline.length === 0 && (
        <div className={styles.empty}>
          <p>No cameras are connected.</p>
          <p className={styles.hint}>
            Start tiny-http-streamer on a camera and it shows up here within a
            few seconds.
          </p>
        </div>
      )}

      <div className={styles.grid}>
        {cameras.map(camera => (
          <CameraTile key={camera.name} camera={camera} fullRate={fullRate} />
        ))}
        {offline.map(name => (
          <OfflineTile key={name} name={name} />
        ))}
      </div>

      {cameras.length > 0 && (
        <p className={styles.hint}>
          {fullRate
            ? 'Every camera is streaming at full rate.'
            : 'Previews update once a second. Tap a camera for full rate, or switch on Full rate to have it here.'}
        </p>
      )}
    </div>
  )
}

function describeCount(
  loaded: boolean,
  online: number,
  offline: number
): string {
  if (!loaded) return 'Looking for cameras...'
  const parts = [`${online} online`]
  if (offline) parts.push(`${offline} offline`)
  return parts.join(', ')
}

function CameraTile({
  camera,
  fullRate,
}: {
  camera: CameraInfo
  fullRate: boolean
}) {
  const tile = useRef<HTMLAnchorElement>(null)
  const inView = useInView(tile)
  const pageVisible = usePageVisible()
  const image = useRef<HTMLImageElement>(null)
  const stream = useMjpegStream({
    name: camera.name,
    image,
    fps: fullRate ? undefined : PREVIEW_FPS,
    enabled: inView && pageVisible,
  })
  const live = stream.status === 'live'

  return (
    <Link
      ref={tile}
      to={`/cameras/${encodeURIComponent(camera.name)}`}
      className={styles.tile}
      style={
        stream.size
          ? { aspectRatio: `${stream.size.width} / ${stream.size.height}` }
          : undefined
      }
      aria-label={`Open camera ${camera.name}`}
    >
      <img
        ref={image}
        className={styles.image}
        data-stale={!live}
        hidden={!stream.hasFrame}
        alt=""
        draggable={false}
      />
      <StatusPill status={stream.status} preview={!fullRate} />
      {camera.error && !live && <p className={styles.notice}>{camera.error}</p>}
      <span className={styles.label}>
        <span className={styles.name}>{camera.name}</span>
      </span>
    </Link>
  )
}

function OfflineTile({ name }: { name: string }) {
  return (
    <div className={`${styles.tile} ${styles.offline}`}>
      <StatusPill status="offline" />
      <p className={styles.notice}>Not connected</p>
      <span className={styles.label}>
        <span className={styles.name}>{name}</span>
        <button className={styles.forget} onClick={() => forgetCamera(name)}>
          Forget
        </button>
      </span>
    </div>
  )
}
