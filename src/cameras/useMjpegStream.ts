import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { notifyUnauthorized, streamUrl } from '../api'
import { readMjpeg } from './mjpeg.ts'

/**
 * - `idle`: not asked to stream (off screen, tab hidden)
 * - `connecting`: waiting for the first frame, or reconnecting
 * - `live`: frames are arriving
 * - `stalled`: connected, but no frame for a while
 * - `offline`: the server does not know this camera right now
 */
export type StreamStatus =
  'idle' | 'connecting' | 'live' | 'stalled' | 'offline'

interface Options {
  name: string
  /** The <img> that shows the stream. */
  image: RefObject<HTMLImageElement | null>
  /** If given, always holds the newest frame as the JPEG the camera sent. */
  latestFrame?: RefObject<Blob | null>
  /** Limit the frame rate, for cheap previews. Omit for the camera's full rate. */
  fps?: number
  /** Stream only while true. The camera itself stops when nobody streams it. */
  enabled: boolean
  /** Also report the measured frame rate, which re-renders once a second. */
  measureRate?: boolean
}

export interface MjpegStream {
  status: StreamStatus
  /** True once a frame is on screen. It stays up, stale, while not live. */
  hasFrame: boolean
  /** Pixel size of the camera's picture, known after the first frame. */
  size: { width: number; height: number } | null
  /** Frames received in the last second, if `measureRate` is on. */
  frameRate: number | null
}

const RETRY_MIN_MS = 1000
const RETRY_MAX_MS = 5000
const RETRY_OFFLINE_MS = 3000

/**
 * Plays a camera's MJPEG stream into an <img>.
 *
 * The stream is read with fetch instead of pointing the <img> at it. That
 * way every frame's arrival is known, so a frozen picture can be told from a
 * live one, and the connection can be closed the moment it is not needed.
 */
export function useMjpegStream({
  name,
  image: imageRef,
  latestFrame,
  fps,
  enabled,
  measureRate = false,
}: Options): MjpegStream {
  const [status, setStatus] = useState<StreamStatus>('connecting')
  const [hasFrame, setHasFrame] = useState(false)
  const [size, setSize] = useState<MjpegStream['size']>(null)
  const [frameRate, setFrameRate] = useState<number | null>(null)
  const [resumes, setResumes] = useState(0)

  useEffect(() => {
    if (!enabled) return

    const controller = new AbortController()
    const { signal } = controller
    const stallAfterMs = Math.max(3000, fps ? 3000 / fps : 0)
    let connected = false
    let lastFrameAt = 0
    let framesThisSecond = 0

    // Decoding one image at a time, always moving on to the newest frame,
    // keeps a slow phone showing the present instead of a growing backlog.
    let decoding = false
    let waiting: Blob | null = null
    let shownUrl: string | null = null

    const show = (frame: Blob) => {
      const image = imageRef.current
      if (!image) return
      if (decoding) {
        waiting = frame
        return
      }
      decoding = true
      const url = URL.createObjectURL(frame)
      const finish = () => {
        if (shownUrl) URL.revokeObjectURL(shownUrl)
        shownUrl = url
        decoding = false
        if (signal.aborted) return
        const { naturalWidth: width, naturalHeight: height } = image
        if (width && height) {
          setHasFrame(true)
          setSize(old =>
            old?.width === width && old.height === height
              ? old
              : { width, height }
          )
        }
        if (waiting) {
          const next = waiting
          waiting = null
          show(next)
        }
      }
      image.onload = finish
      image.onerror = finish
      image.src = url
    }

    const play = async () => {
      let retryMs = RETRY_MIN_MS
      while (!signal.aborted) {
        setStatus('connecting')
        try {
          const response = await fetch(streamUrl(name, fps), {
            signal,
            cache: 'no-store',
          })
          if (response.status === 401) {
            notifyUnauthorized()
            return
          }
          if (response.status === 404) {
            setStatus('offline')
            retryMs = RETRY_OFFLINE_MS
          } else if (response.ok && response.body) {
            connected = true
            for await (const jpeg of readMjpeg(response.body)) {
              lastFrameAt = performance.now()
              framesThisSecond += 1
              retryMs = RETRY_MIN_MS
              const frame = new Blob([jpeg], { type: 'image/jpeg' })
              if (latestFrame) latestFrame.current = frame
              show(frame)
              setStatus('live')
            }
          }
        } catch {
          // Network trouble or an aborted request. Either way: retry below, unless stopped.
        }
        connected = false
        if (signal.aborted) return
        setStatus(old => (old === 'offline' ? old : 'connecting'))
        await sleep(retryMs, signal)
        retryMs = Math.min(retryMs * 2, RETRY_MAX_MS)
      }
    }

    const everySecond = setInterval(() => {
      if (measureRate) setFrameRate(connected ? framesThisSecond : null)
      framesThisSecond = 0
      if (
        connected &&
        lastFrameAt &&
        performance.now() - lastFrameAt > stallAfterMs
      ) {
        setStatus(old => (old === 'live' ? 'stalled' : old))
      }
    }, 1000)

    // A browser can keep a page it navigated away from alive for a while (the
    // back/forward cache), connections included. Close the stream at once, so
    // the camera can stop, and start again if the page is brought back.
    const onPageHide = () => controller.abort()
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setResumes(count => count + 1)
    }
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)

    void play()

    return () => {
      controller.abort()
      clearInterval(everySecond)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
      if (shownUrl) URL.revokeObjectURL(shownUrl)
    }
  }, [name, imageRef, latestFrame, fps, enabled, measureRate, resumes])

  return {
    status: enabled ? status : 'idle',
    hasFrame,
    size,
    frameRate: enabled ? frameRate : null,
  }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        resolve()
      },
      { once: true }
    )
  })
}
