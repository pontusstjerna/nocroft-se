/** Everything the robot understands. The names are the messages it listens for. */
export const ACTIONS = {
  /** Wakes the robot, and repeated every few seconds keeps it awake. */
  START: 'start',
  FORWARD: 'forward',
  BACKWARD: 'backward',
  LEFT: 'left',
  RIGHT: 'right',
  ROTATE_LEFT: 'rot_left',
  ROTATE_RIGHT: 'rot_right',
  STOP: 'stop',
  START_CHARGING: 'start_charging',
  STOP_CHARGING: 'stop_charging',
  SET_POWER_LOW: 'set_power_low',
  SET_POWER_MEDIUM_LOW: 'set_power_medium_low',
  SET_POWER_MEDIUM: 'set_power_medium',
  SET_POWER_HIGH: 'set_power_high',
  TILT_CAMERA_UP: 'tilt_camera_up',
  TILT_CAMERA_DOWN: 'tilt_camera_down',
  TILT_CAMERA_STOP: 'tilt_camera_stop',
} as const

export type RobotAction = (typeof ACTIONS)[keyof typeof ACTIONS]

/** What the robot reports about itself, for example `battery_voltage`. */
export type RobotStatus = Record<string, string | number | boolean>

export interface RobotLink {
  send: (action: RobotAction) => void
  /** Subscribe to status reports. Returns the unsubscribe function. */
  onStatus: (listener: (status: RobotStatus) => void) => () => void
  close: () => void
}

/** The name the robot's camera will have once it runs tiny-http-streamer. */
export const ROBOT_CAMERA = 'catero_huntero_3.0'

/**
 * Open the control connection to the robot.
 *
 * There is none at the moment. The robot was driven over MQTT through the old
 * backend, and that path was removed. When the robot gets its new connection,
 * implement it here and the page works again without further changes.
 */
export function connectRobot(): RobotLink | null {
  return null
}
