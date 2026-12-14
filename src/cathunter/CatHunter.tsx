import { useEffect, useRef, useState } from 'react'
import CameraFeed from '../cameras/CameraFeed'
import CtrlButton from './CtrlButton'
import './cathunter.css'
import { keyDown, keyUp, NO_INPUTS } from './keyControl'
import { ACTIONS, connectRobot, ROBOT_CAMERA } from './robot'
import type { RobotAction, RobotLink, RobotStatus } from './robot'

const HEARTBEAT_MS = 10_000

export default function CatHunter() {
  // Created once per visit. Null while the robot has no control connection.
  const [link] = useState<RobotLink | null>(connectRobot)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState<RobotStatus>({})
  const [inputs, setInputs] = useState(NO_INPUTS)
  const [power, setPower] = useState('')
  const heldKeys = useRef(NO_INPUTS)

  const send = (action: RobotAction) => link?.send(action)

  useEffect(() => {
    if (!link) return
    const unsubscribe = link.onStatus(setStatus)
    return () => {
      unsubscribe()
      link.close()
    }
  }, [link])

  // Arrow keys drive, Page Up and Page Down tilt the camera.
  useEffect(() => {
    if (!link || !running) return
    const handle = (resolve: typeof keyDown) => (event: KeyboardEvent) => {
      const outcome = resolve(event.key, heldKeys.current)
      if (!outcome) return
      event.preventDefault() // no scrolling while driving
      heldKeys.current = outcome.inputs
      setInputs(outcome.inputs)
      if (outcome.action) link.send(outcome.action)
    }
    const onDown = handle(keyDown)
    const onUp = handle(keyUp)
    document.addEventListener('keydown', onDown)
    document.addEventListener('keyup', onUp)
    return () => {
      document.removeEventListener('keydown', onDown)
      document.removeEventListener('keyup', onUp)
      link.send(ACTIONS.STOP)
    }
  }, [link, running])

  // The robot goes back to sleep if it stops hearing "start" from the driver.
  useEffect(() => {
    if (!link || !running) return
    link.send(ACTIONS.START)
    const timer = setInterval(() => link.send(ACTIONS.START), HEARTBEAT_MS)
    return () => clearInterval(timer)
  }, [link, running])

  const pad = (
    <div className="buttons">
      <CtrlButton
        action={ACTIONS.LEFT}
        label="Forward left"
        disabled={!link}
        onAction={send}
      />
      <CtrlButton
        action={ACTIONS.FORWARD}
        label="Forward"
        active={inputs.up}
        disabled={!link}
        onAction={send}
      />
      <CtrlButton
        action={ACTIONS.RIGHT}
        label="Forward right"
        disabled={!link}
        onAction={send}
      />
      <br />
      <CtrlButton
        action={ACTIONS.ROTATE_LEFT}
        label="Rotate left"
        active={inputs.left}
        disabled={!link}
        onAction={send}
      />
      <CtrlButton
        action={ACTIONS.BACKWARD}
        label="Backward"
        active={inputs.down}
        disabled={!link}
        onAction={send}
      />
      <CtrlButton
        action={ACTIONS.ROTATE_RIGHT}
        label="Rotate right"
        active={inputs.right}
        disabled={!link}
        onAction={send}
      />
    </div>
  )

  if (!link) {
    return (
      <div className="p-cathunter">
        <h1>CatHunter 3.0 - offline</h1>
        <p className="p-cathunter__offline">
          The robot cannot be driven from here right now. Its old control
          connection was removed with the move away from MQTT, and the new one
          is not built yet.
        </p>
        {pad}
      </div>
    )
  }

  if (!running) {
    return (
      <div className="p-cathunter">
        <h1>CatHunter 3.0 - idle</h1>
        <StatusPanel status={status} />
        <button onClick={() => setRunning(true)}>Start</button>
      </div>
    )
  }

  return (
    <div className="p-cathunter">
      <h1>CatHunter 3.0</h1>
      <div className="p-cathunter__video">
        <CameraFeed name={ROBOT_CAMERA} fit="contain" />
      </div>
      {pad}
      <div>
        <label htmlFor="power">Set power mode: </label>
        <select
          id="power"
          value={power}
          onChange={event => {
            const action = event.target.value as RobotAction | ''
            setPower(action)
            if (action) send(action)
          }}
        >
          <option value="">--Select power--</option>
          <option value={ACTIONS.SET_POWER_LOW}>Low</option>
          <option value={ACTIONS.SET_POWER_MEDIUM_LOW}>Medium low</option>
          <option value={ACTIONS.SET_POWER_MEDIUM}>Medium</option>
          <option value={ACTIONS.SET_POWER_HIGH}>High</option>
        </select>
      </div>
      <StatusPanel status={status} />
      <button onClick={() => setRunning(false)}>Stop</button>
    </div>
  )
}

function StatusPanel({ status }: { status: RobotStatus }) {
  const entries = Object.entries(status)
  if (entries.length === 0) return <p>Waiting for CatHunter status...</p>

  return (
    <div className="p-cathunter__status">
      {entries.map(([key, value]) => {
        const [label, text] = describeStatus(key, value)
        return (
          <p key={key}>
            {label}: <b>{text}</b>
          </p>
        )
      })}
    </div>
  )
}

function describeStatus(
  key: string,
  value: string | number | boolean
): [string, string] {
  if (key === 'battery_voltage') {
    // A single lithium cell: 3.3 V is empty and 4.2 V is full.
    const volts = Number(value) / 1000
    const percent = ((volts - 3.3) / (4.2 - 3.3)) * 100
    return ['Battery', `${percent.toFixed(0)}% (${volts.toFixed(2)}v)`]
  }
  const label = key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ')
  return [label, String(value).replace('true', 'YES').replace('false', 'NO')]
}
