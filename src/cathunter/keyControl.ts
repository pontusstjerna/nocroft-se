import { ACTIONS } from './robot'
import type { RobotAction } from './robot'

/** Which controls are held down right now. */
export interface Inputs {
  up: boolean
  left: boolean
  down: boolean
  right: boolean
  cameraUp: boolean
  cameraDown: boolean
}

export const NO_INPUTS: Inputs = {
  up: false,
  left: false,
  down: false,
  right: false,
  cameraUp: false,
  cameraDown: false,
}

interface Outcome {
  inputs: Inputs
  /** What to tell the robot, if anything. */
  action?: RobotAction
}

/**
 * Work out what a key press means given what is already held.
 * Returns null for keys that do not drive the robot.
 */
export function keyDown(key: string, inputs: Inputs): Outcome | null {
  const { up, left, down, right, cameraUp, cameraDown } = inputs
  switch (key) {
    case 'ArrowLeft':
      if (left) return { inputs }
      return {
        inputs: { ...inputs, left: true },
        action: up || down ? ACTIONS.LEFT : ACTIONS.ROTATE_LEFT,
      }
    case 'ArrowUp':
      if (up) return { inputs }
      return {
        inputs: { ...inputs, up: true },
        action: left ? ACTIONS.LEFT : right ? ACTIONS.RIGHT : ACTIONS.FORWARD,
      }
    case 'ArrowRight':
      if (right) return { inputs }
      return {
        inputs: { ...inputs, right: true },
        action: up || down ? ACTIONS.RIGHT : ACTIONS.ROTATE_RIGHT,
      }
    case 'ArrowDown':
      if (down) return { inputs }
      return { inputs: { ...inputs, down: true }, action: ACTIONS.BACKWARD }
    case 'PageUp':
      if (cameraUp) return { inputs }
      return {
        inputs: { ...inputs, cameraUp: true },
        action: ACTIONS.TILT_CAMERA_UP,
      }
    case 'PageDown':
      if (cameraDown) return { inputs }
      return {
        inputs: { ...inputs, cameraDown: true },
        action: ACTIONS.TILT_CAMERA_DOWN,
      }
    default:
      return null
  }
}

/** Work out what releasing a key means given what is still held. */
export function keyUp(key: string, inputs: Inputs): Outcome | null {
  const { up, left, down, right } = inputs
  switch (key) {
    case 'ArrowLeft':
      return {
        inputs: { ...inputs, left: false },
        action: up || down ? ACTIONS.FORWARD : ACTIONS.STOP,
      }
    case 'ArrowUp':
      return {
        inputs: { ...inputs, up: false },
        action: left
          ? ACTIONS.ROTATE_LEFT
          : right
            ? ACTIONS.ROTATE_RIGHT
            : ACTIONS.STOP,
      }
    case 'ArrowRight':
      return {
        inputs: { ...inputs, right: false },
        action: up || down ? ACTIONS.FORWARD : ACTIONS.STOP,
      }
    case 'ArrowDown':
      return { inputs: { ...inputs, down: false }, action: ACTIONS.STOP }
    case 'PageUp':
      return {
        inputs: { ...inputs, cameraUp: false },
        action: ACTIONS.TILT_CAMERA_STOP,
      }
    case 'PageDown':
      return {
        inputs: { ...inputs, cameraDown: false },
        action: ACTIONS.TILT_CAMERA_STOP,
      }
    default:
      return null
  }
}
