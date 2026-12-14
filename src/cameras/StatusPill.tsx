import styles from './cameras.module.css'
import type { StreamStatus } from './useMjpegStream'

const LABELS: Record<StreamStatus, string> = {
  idle: 'Paused',
  connecting: 'Connecting',
  live: 'Live',
  stalled: 'No signal',
  offline: 'Offline',
}

interface Props {
  status: StreamStatus
  /** Shown instead of "Live" for a reduced-rate preview. */
  preview?: boolean
}

export default function StatusPill({ status, preview = false }: Props) {
  const kind = status === 'live' && preview ? 'preview' : status
  return (
    <span className={styles.pill} data-status={kind}>
      <span className={styles.dot} aria-hidden="true"></span>
      {kind === 'preview' ? 'Preview' : LABELS[status]}
    </span>
  )
}
