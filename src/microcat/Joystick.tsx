import { useRef } from 'react'
import type { PointerEvent } from 'react'
import { fromOffset } from './stick'
import type { Vector } from './stick'

interface Props {
  /** Where to draw the knob. */
  knob: Vector
  /** True while a finger or the mouse holds the knob. It then follows without delay. */
  held: boolean
  disabled?: boolean
  /** Called with the knob position while a finger or the mouse holds it, and with null when let go. */
  onDrag: (knob: Vector | null) => void
}

/** How far the knob's middle can move from the joystick's middle, as a share of the joystick's width. */
const TRAVEL = 0.3

/**
 * A round joystick. Press anywhere on it and drag: the knob follows, also
 * when the finger slides off the edge, and springs back when let go.
 */
export default function Joystick({ knob, held, disabled, onDrag }: Props) {
  const holder = useRef<number | null>(null)

  const position = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return fromOffset(
      event.clientX - (box.left + box.width / 2),
      event.clientY - (box.top + box.height / 2),
      box.width * TRAVEL
    )
  }

  const letGo = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== holder.current) return
    holder.current = null
    onDrag(null)
  }

  return (
    <div
      className="p-microcat__joystick"
      role="group"
      aria-label="Joystick. The arrow keys work too."
      data-disabled={disabled}
      data-held={held}
      onPointerDown={event => {
        if (disabled || holder.current !== null) return
        event.preventDefault() // no text selection, no scrolling
        // Keeps the events coming when the finger leaves the joystick.
        event.currentTarget.setPointerCapture(event.pointerId)
        holder.current = event.pointerId
        onDrag(position(event))
      }}
      onPointerMove={event => {
        if (event.pointerId === holder.current) onDrag(position(event))
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onLostPointerCapture={letGo}
      onContextMenu={event => event.preventDefault()}
    >
      <div
        className="p-microcat__knob"
        style={{
          left: `${50 + knob.x * TRAVEL * 100}%`,
          top: `${50 - knob.y * TRAVEL * 100}%`,
        }}
      />
    </div>
  )
}
