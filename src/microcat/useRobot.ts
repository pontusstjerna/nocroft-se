import { useCallback, useEffect, useRef, useState } from 'react'
import { connectRobot } from './robot'
import type { RobotConnection, RobotLink } from './robot'
import type { RobotStatus } from './status'

export interface Robot {
  link: RobotLink
  /** The robot's latest report, or null while there is none. */
  status: RobotStatus | null
  drive: (x: number, y: number) => void
  honk: () => void
  /** Connect again after another browser took over. That one then loses the robot. */
  takeBack: () => void
}

/**
 * The control connection to a robot, open while `enabled`. Closing it tells
 * the server nobody is driving, and the server stops the robot.
 */
export function useRobot(name: string, enabled: boolean): Robot {
  const [link, setLink] = useState<RobotLink>('connecting')
  const [status, setStatus] = useState<RobotStatus | null>(null)
  const [attempt, setAttempt] = useState(0)
  const connection = useRef<RobotConnection | null>(null)

  useEffect(() => {
    if (!enabled) return
    const robot = connectRobot(name, { onLink: setLink, onStatus: setStatus })
    connection.current = robot

    // A browser can keep a page it navigated away from alive for a while (the
    // back/forward cache), connections included. Let go of the robot at once,
    // and connect again if the page is brought back.
    const onPageHide = () => robot.close()
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setAttempt(count => count + 1)
    }
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)

    return () => {
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
      connection.current = null
      robot.close()
    }
  }, [name, enabled, attempt])

  const drive = useCallback(
    (x: number, y: number) => connection.current?.drive(x, y),
    []
  )
  const honk = useCallback(() => connection.current?.honk(), [])
  const takeBack = useCallback(() => setAttempt(count => count + 1), [])

  return {
    link: enabled ? link : 'connecting',
    status: enabled ? status : null,
    drive,
    honk,
    takeBack,
  }
}
