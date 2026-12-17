/** A joystick position. `x` is right, `y` is forward, and the length is at most 1. */
export interface Vector {
  x: number
  y: number
}

export const CENTRE: Vector = { x: 0, y: 0 }

/** Which arrow keys are held down right now. */
export interface Keys {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
}

export const NO_KEYS: Keys = {
  up: false,
  down: false,
  left: false,
  right: false,
}

/** The arrow key a keyboard event's `key` stands for, if any. */
export function arrowOf(key: string): keyof Keys | null {
  switch (key) {
    case 'ArrowUp':
      return 'up'
    case 'ArrowDown':
      return 'down'
    case 'ArrowLeft':
      return 'left'
    case 'ArrowRight':
      return 'right'
    default:
      return null
  }
}

/** Movements this close to the centre count as no movement, so a resting thumb does not creep. */
const DEAD_ZONE = 0.1

/**
 * Where the knob is, from how far the finger is from the middle of the
 * joystick. `dx` and `dy` are in screen pixels, so down is positive, and
 * `travel` is how many pixels the knob can move from the middle. A finger
 * outside that circle holds the knob at its edge.
 */
export function fromOffset(dx: number, dy: number, travel: number): Vector {
  if (!(travel > 0)) return CENTRE
  const x = dx / travel
  const y = -dy / travel
  const length = Math.hypot(x, y)
  if (length === 0) return CENTRE
  const scale = length > 1 ? 1 / length : 1
  return { x: x * scale, y: y * scale }
}

/**
 * Where the arrow keys put the knob: all the way out in the direction held.
 * Two neighbouring keys give the diagonal, and opposite keys cancel out.
 */
export function fromKeys(keys: Keys): Vector {
  const x = Number(keys.right) - Number(keys.left)
  const y = Number(keys.up) - Number(keys.down)
  const length = Math.hypot(x, y)
  return length === 0 ? CENTRE : { x: x / length, y: y / length }
}

/**
 * What to tell the robot for a knob position: nothing inside the dead zone,
 * and from there a smooth climb to full, rounded to two decimals.
 */
export function toCommand(knob: Vector): Vector {
  const length = Math.hypot(knob.x, knob.y)
  if (length <= DEAD_ZONE) return CENTRE
  const wanted = (Math.min(length, 1) - DEAD_ZONE) / (1 - DEAD_ZONE)
  const scale = wanted / length
  return { x: round(knob.x * scale), y: round(knob.y * scale) }
}

function round(value: number): number {
  return Math.round(value * 100) / 100 || 0 // "|| 0" turns -0 into 0
}
