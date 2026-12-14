import { useRef } from 'react'
import styles from './cameras.module.css'
import { useMjpegStream } from './useMjpegStream'

interface Props {
  name: string
  fps?: number
  enabled?: boolean
  /** `cover` fills the box and crops, `contain` shows the whole picture. */
  fit?: 'cover' | 'contain'
  className?: string
}

const NOTICES = {
  idle: 'Paused',
  connecting: 'Connecting...',
  stalled: 'No signal',
  offline: 'Camera is offline',
} as const

/** A camera picture that fills its container. For the pages that embed one camera. */
export default function CameraFeed({
  name,
  fps,
  enabled = true,
  fit = 'cover',
  className,
}: Props) {
  const image = useRef<HTMLImageElement>(null)
  const stream = useMjpegStream({ name, image, fps, enabled })
  const live = stream.status === 'live'

  return (
    <div className={`${styles.feed} ${className ?? ''}`}>
      <img
        ref={image}
        className={styles.image}
        style={{ objectFit: fit }}
        data-stale={!live}
        hidden={!stream.hasFrame}
        alt={`Camera ${name}`}
        draggable={false}
      />
      {stream.status !== 'live' && (
        <p className={styles.notice}>{NOTICES[stream.status]}</p>
      )}
    </div>
  )
}
