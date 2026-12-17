import { notifyUnauthorized } from '../api'
import { parseStatus } from './status'
import type { RobotStatus } from './status'

/** The name the robot connects to the server under, for both control and camera. */
export const ROBOT_NAME = 'microcat'

/**
 * - `connecting`: no connection to the server yet, or reconnecting
 * - `offline`: the server is reached, but the robot is not connected to it
 * - `online`: the robot is listening
 * - `taken`: another browser took over the controls
 */
export type RobotLink = 'connecting' | 'offline' | 'online' | 'taken'

export interface RobotConnection {
  /** Send a joystick position: `x` right and `y` forward, each from -1 to 1. */
  drive: (x: number, y: number) => void
  honk: () => void
  close: () => void
}

interface Listeners {
  onLink: (link: RobotLink) => void
  /** Null when the robot's status is no longer known. */
  onStatus: (status: RobotStatus | null) => void
}

const CLOSE_TAKEN_OVER = 4001
const CLOSE_NOT_LOGGED_IN = 4401
const RETRY_MIN_MS = 500
const RETRY_MAX_MS = 5000

/**
 * Open the control connection to a robot, through the backend. It reconnects
 * by itself until closed, except after another browser has taken over: two
 * pages would otherwise keep snatching the robot from each other.
 */
export function connectRobot(
  name: string,
  listeners: Listeners
): RobotConnection {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
  const url = `${scheme}://${location.host}/api/robots/${encodeURIComponent(name)}/control`
  let socket: WebSocket | null = null
  let closed = false
  let retryMs = RETRY_MIN_MS
  let retry: ReturnType<typeof setTimeout> | undefined

  const open = () => {
    listeners.onLink('connecting')
    const current = new WebSocket(url)
    socket = current

    current.onopen = () => {
      retryMs = RETRY_MIN_MS
    }
    current.onmessage = event => {
      const message = parseMessage(event.data)
      if (message?.type === 'online') {
        listeners.onLink(message.value === true ? 'online' : 'offline')
        if (message.value !== true) listeners.onStatus(null)
      } else if (message?.type === 'status') {
        listeners.onStatus(parseStatus(message))
      }
    }
    current.onclose = event => {
      if (closed || socket !== current) return
      socket = null
      listeners.onStatus(null)
      if (event.code === CLOSE_TAKEN_OVER) {
        listeners.onLink('taken')
      } else if (event.code === CLOSE_NOT_LOGGED_IN) {
        notifyUnauthorized()
      } else {
        listeners.onLink('connecting')
        retry = setTimeout(open, retryMs)
        retryMs = Math.min(retryMs * 2, RETRY_MAX_MS)
      }
    }
  }

  const send = (message: object) => {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message))
    }
  }

  open()
  return {
    drive: (x, y) => send({ type: 'drive', x, y }),
    honk: () => send({ type: 'honk' }),
    close: () => {
      closed = true
      clearTimeout(retry)
      socket?.close()
      socket = null
    },
  }
}

function parseMessage(data: unknown): Record<string, unknown> | null {
  if (typeof data !== 'string') return null
  try {
    const message: unknown = JSON.parse(data)
    return typeof message === 'object' && message !== null
      ? (message as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}
