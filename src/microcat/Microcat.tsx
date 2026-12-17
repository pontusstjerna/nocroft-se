import { useEffect, useRef, useState } from 'react'
import CameraFeed from '../cameras/CameraFeed'
import { usePageVisible } from '../usePageVisible'
import Joystick from './Joystick'
import { arrowOf, CENTRE, fromKeys, NO_KEYS, toCommand } from './stick'
import type { Vector } from './stick'
import './microcat.css'
import { ROBOT_NAME } from './robot'
import type { RobotLink } from './robot'
import { extraRows } from './status'
import type { RobotStatus } from './status'
import { useRobot } from './useRobot'

/**
 * How often the joystick position is sent while it is off-centre. The robot
 * stops by itself when the commands stop coming, so this must stay well
 * inside its timeout (300 ms).
 */
const SEND_EVERY_MS = 66

const NOTICES: Record<Exclude<RobotLink, 'online'>, string> = {
  connecting: 'Connecting...',
  offline: 'Microcat is offline.',
  taken: 'Someone else took over the controls.',
}

export default function Microcat() {
  const visible = usePageVisible()
  const robot = useRobot(ROBOT_NAME, visible)
  const [keys, setKeys] = useState(NO_KEYS)
  const [drag, setDrag] = useState<Vector | null>(null)
  const online = robot.link === 'online'

  // A finger on the joystick wins over the arrow keys.
  const knob = drag ?? fromKeys(keys)

  // The position to send, kept where the timer below finds the newest one.
  const wanted = useRef(CENTRE)
  useEffect(() => {
    wanted.current = toCommand(knob)
  })

  const { drive } = robot
  useEffect(() => {
    if (!online) return
    let moving = false
    const timer = setInterval(() => {
      const { x, y } = wanted.current
      const move = x !== 0 || y !== 0
      // Repeated while off-centre, and once more when back, as the stop.
      if (move || moving) drive(x, y)
      moving = move
    }, SEND_EVERY_MS)
    return () => {
      clearInterval(timer)
      drive(0, 0)
    }
  }, [online, drive])

  useEffect(() => {
    const onKey = (held: boolean) => (event: KeyboardEvent) => {
      const arrow = arrowOf(event.key)
      // With a modifier the arrows belong to the browser, for example Alt+Left for back.
      if (!arrow || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault() // no scrolling while driving
      setKeys(old => (old[arrow] === held ? old : { ...old, [arrow]: held }))
    }
    const onKeyDown = onKey(true)
    const onKeyUp = onKey(false)
    // A key released while another window has the focus is never reported,
    // and would leave the robot driving. So losing the focus lets go of everything.
    const letGo = () => {
      setKeys(NO_KEYS)
      setDrag(null)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)
    document.addEventListener('visibilitychange', letGo)
    window.addEventListener('blur', letGo)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup', onKeyUp)
      document.removeEventListener('visibilitychange', letGo)
      window.removeEventListener('blur', letGo)
    }
  }, [])

  return (
    <div className="p-microcat">
      <h1>Microcat</h1>
      <div className="p-microcat__video">
        <CameraFeed name={ROBOT_NAME} fit="contain" enabled={visible} />
      </div>
      <Battery status={robot.status} />
      {robot.link !== 'online' && (
        <p className="p-microcat__notice" role="status">
          {NOTICES[robot.link]}{' '}
          {robot.link === 'taken' && (
            <button onClick={robot.takeBack}>Take back</button>
          )}
        </p>
      )}
      <div className="p-microcat__controls">
        <Joystick
          knob={online ? knob : CENTRE}
          held={drag !== null}
          disabled={!online}
          onDrag={setDrag}
        />
        <button
          className="p-microcat__honk"
          disabled={!online}
          onClick={robot.honk}
        >
          Honk
        </button>
      </div>
      <MoreData status={robot.status} />
    </div>
  )
}

/** The three figures that are always in view: level, voltage and whether it is charging. */
function Battery({ status }: { status: RobotStatus | null }) {
  const battery = status?.battery
  return (
    <dl className="p-microcat__battery">
      <div>
        <dt>Battery</dt>
        <dd>{battery ? `${battery.percent}%` : '–'}</dd>
      </div>
      <div>
        <dt>Voltage</dt>
        <dd>{battery ? `${battery.voltage.toFixed(2)} V` : '–'}</dd>
      </div>
      <div data-charging={battery?.charging}>
        <dt>Charging</dt>
        <dd>{battery ? (battery.charging ? 'Yes' : 'No') : '–'}</dd>
      </div>
    </dl>
  )
}

function MoreData({ status }: { status: RobotStatus | null }) {
  const rows = status ? extraRows(status) : []
  if (rows.length === 0) return null
  return (
    <details className="p-microcat__more">
      <summary>More data</summary>
      <dl>
        {rows.map(([label, text]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
