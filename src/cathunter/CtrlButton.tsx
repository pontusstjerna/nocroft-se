import { useState } from 'react'
import { ACTIONS } from './robot'
import type { RobotAction } from './robot'

interface Props {
  action: RobotAction
  label: string
  /** Lit up from outside, when the matching key is held. */
  active?: boolean
  disabled?: boolean
  onAction: (action: RobotAction) => void
}

/** A hold-to-drive button: sends its action when pressed and stop when let go. */
export default function CtrlButton({
  action,
  label,
  active,
  disabled,
  onAction,
}: Props) {
  const [held, setHeld] = useState(false)

  const release = () => {
    if (!held) return
    setHeld(false)
    onAction(ACTIONS.STOP)
  }

  return (
    <button
      className={active || held ? 'active' : ''}
      id={`btn-${action}`}
      aria-label={label}
      disabled={disabled}
      onPointerDown={event => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        setHeld(true)
        onAction(action)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={event => event.preventDefault()}
    />
  )
}
