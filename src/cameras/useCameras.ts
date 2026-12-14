import { useEffect, useState } from 'react'
import { fetchCameras } from '../api'
import type { CameraInfo } from '../api'
import { usePageVisible } from '../usePageVisible'
import { rememberCameras } from './knownCameras'

const POLL_MS = 4000

interface Cameras {
  cameras: CameraInfo[]
  /** False until the first answer from the server. */
  loaded: boolean
  /** Set while the server cannot be reached. The last known list is kept. */
  error: string | null
}

/** The cameras connected to the server, refreshed every few seconds while the page is visible. */
export function useCameras(): Cameras {
  const [result, setResult] = useState<Cameras>({
    cameras: [],
    loaded: false,
    error: null,
  })
  const visible = usePageVisible()

  useEffect(() => {
    if (!visible) return
    const controller = new AbortController()

    const poll = async () => {
      try {
        const cameras = await fetchCameras(controller.signal)
        rememberCameras(cameras.map(camera => camera.name))
        setResult({ cameras, loaded: true, error: null })
      } catch {
        if (controller.signal.aborted) return
        setResult(old => ({ ...old, error: 'Cannot reach the server.' }))
      }
    }

    void poll()
    const timer = setInterval(() => void poll(), POLL_MS)
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [visible])

  return result
}
