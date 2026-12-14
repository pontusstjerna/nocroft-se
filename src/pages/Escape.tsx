import { useEffect } from 'react'
import { useLocation } from 'react-router'
import CameraFeed from '../cameras/CameraFeed'

const CAMERA = 'picamera2'
/** The code to listen for: the length of each beep in seconds. */
const CODE = [1, 1, 3, 4, 2, 2]
const FIRST_BEEP_HZ = 440
const BEEP_HZ = 380
const BEEP_EVERY_MS = 10_000

/** The home-made escape room: a camera, a clue on top of it, and a code played as beeps. */
export default function Escape() {
  const clue = safeDecode(useLocation().search.slice(1))

  useEffect(() => {
    const audio = new AudioContext()
    let position = 0
    let interval: ReturnType<typeof setInterval> | undefined

    const beep = () => {
      const index = position++ % CODE.length
      const oscillator = audio.createOscillator()
      oscillator.frequency.value = index === 0 ? FIRST_BEEP_HZ : BEEP_HZ
      oscillator.connect(audio.destination)
      oscillator.start()
      oscillator.stop(audio.currentTime + CODE[index]! + 0.5)
    }

    const start = setTimeout(() => {
      beep()
      interval = setInterval(beep, BEEP_EVERY_MS)
    }, 3000)

    return () => {
      clearTimeout(start)
      clearInterval(interval)
      void audio.close()
    }
  }, [])

  return (
    <div className="p-escape">
      <CameraFeed name={CAMERA} />
      <h1 className="p-escape__overlay">{clue}</h1>
      <h1 className="p-escape__log">LOG 663</h1>
    </div>
  )
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}
