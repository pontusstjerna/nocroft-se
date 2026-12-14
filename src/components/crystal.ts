/**
 * The moving parts of the logo on the home page: a wireframe crystal with
 * depth. Its lines fade on their own, it turns to face the mouse, and a
 * click sends a ring and a new colour spreading out from where it landed.
 *
 * Nothing here touches the page. Symmetry.tsx draws it on a canvas.
 */

export interface Rgb {
  r: number
  g: number
  b: number
}

export interface Point {
  x: number
  y: number
}

/** A corner as it appears on screen. */
export interface Corner extends Point {
  /** How far towards the viewer it is: positive is nearer. */
  depth: number
}

export interface Line {
  /** How brightly the line shines on its own, 0 to 1. */
  glow: number
  /** Change in glow per second. */
  rate: number
  color: Rgb
  target: Rgb
  /** True from a click until its colour wave reaches this line. */
  waiting: boolean
  /** When that wave arrives. */
  arrival: number
  /** The burst of light as the wave passes, 1 fading to 0. */
  flash: number
  /** How much of the line has been drawn in, 0 to 1. */
  drawn: number
}

/** The ring that spreads from a click. */
export interface Ripple {
  x: number
  y: number
  age: number
  color: Rgb
}

export interface Look {
  color: Rgb
  strength: number
}

export const COLORS: readonly Rgb[] = [
  { r: 177, g: 218, b: 249 }, // blue
  { r: 50, g: 250, b: 100 }, // green
  { r: 250, g: 90, b: 90 }, // red
  { r: 250, g: 250, b: 80 }, // yellow
  { r: 97, g: 218, b: 251 }, // cyan
  { r: 200, g: 80, b: 200 }, // purple
]
export const WHITE: Rgb = { r: 255, g: 255, b: 255 }

/** The space the logo takes up in the page layout, centred on (0, 0). */
export const FRAME = { width: 660, height: 720 }
/** How much larger than that the drawing area is, so a turned crystal is not cut off. */
export const OVERSCAN = 1.5
export const VIEW = {
  width: FRAME.width * OVERSCAN,
  height: FRAME.height * OVERSCAN,
}

// The six corners of the logo as it is drawn flat: x, y, and how far the
// corner sticks out towards the viewer, which only shows when the crystal turns.
const CORNERS: readonly (readonly [number, number, number])[] = [
  [120, 0, -130], // 0 top left
  [0, 180, 0], // 1 left
  [420, 0, -130], // 2 top right
  [540, 180, 0], // 3 right
  [270, 390, 190], // 4 centre
  [270, 600, -50], // 5 bottom
]
const CENTRE: Point = { x: 270, y: 300 }

/** The logo's twelve lines, as pairs of corners. */
export const EDGES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 5],
  [1, 4],
  [1, 2],
  [0, 4],
  [0, 2],
  [0, 3],
  [2, 4],
  [3, 4],
  [2, 3],
  [3, 5],
  [4, 5],
]

/** A near viewpoint, so that what swings towards the viewer visibly grows. */
const CAMERA_DISTANCE = 1000
/** Depths from -DEPTH_SPAN to +DEPTH_SPAN cover the crystal however it is turned. */
const DEPTH_SPAN = 300

const DIMMEST = 0.05
const STILL_GLOW = 0.9

const INTRO_DELAY = 0.3
const INTRO_STAGGER = 0.12
const INTRO_LINE = 0.9

/** How fast the ring and the colour spread from a click, per second. */
export const WAVE_SPEED = 900
export const RIPPLE_SECONDS = 0.9
const FLASH_SECONDS = 0.6
const COLOR_EASE = 8

/** How far it turns to face a mouse at the edge of the window. */
export const LEAN_YAW = 0.75
export const LEAN_PITCH = 0.3
const TURN_EASE = 4

// Each corner in space, sized so that seen straight on it lands exactly
// where the flat logo has it.
const SOLID = CORNERS.map(([x, y, z]) => {
  const k = (CAMERA_DISTANCE - z) / CAMERA_DISTANCE
  return { x: (x - CENTRE.x) * k, y: (y - CENTRE.y) * k, z }
})

/** Where the six corners appear when the crystal is turned by these angles. */
export function project(yaw: number, pitch: number): Corner[] {
  const cosYaw = Math.cos(yaw)
  const sinYaw = Math.sin(yaw)
  const cosPitch = Math.cos(pitch)
  const sinPitch = Math.sin(pitch)
  return SOLID.map(({ x, y, z }) => {
    const turnedX = x * cosYaw + z * sinYaw
    const turnedZ = z * cosYaw - x * sinYaw
    const tiltedY = y * cosPitch - turnedZ * sinPitch
    const depth = turnedZ * cosPitch + y * sinPitch
    const k = CAMERA_DISTANCE / (CAMERA_DISTANCE - depth)
    return { x: turnedX * k, y: tiltedY * k, depth }
  })
}

const FLAT = project(0, 0)

/** 0 for the farthest a corner can be, 1 for the nearest. */
export function nearness(depth: number): number {
  return clamp(0.5 + depth / (2 * DEPTH_SPAN))
}

export function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return {
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount,
  }
}

/** What a line looks like right now: its own fade plus any passing flash. */
export function lookOf(line: Line): Look {
  return {
    color: mix(line.color, WHITE, line.flash * 0.6),
    strength: Math.min(1, line.glow + line.flash * 0.8),
  }
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** The share of the way to a target covered in `seconds`, at a given eagerness. */
function ease(seconds: number, eagerness: number): number {
  return 1 - Math.exp(-seconds * eagerness)
}

export class Crystal {
  /** True for visitors who asked for less motion: one colour change per click and nothing else moves. */
  readonly still: boolean
  readonly lines: Line[]
  ripples: Ripple[]
  corners: Corner[]
  colorIndex: number
  private readonly random: () => number
  private time: number
  private yaw: number
  private pitch: number

  constructor({
    still = false,
    random = Math.random,
  }: { still?: boolean; random?: () => number } = {}) {
    this.still = still
    this.random = random
    this.time = 0
    this.yaw = 0
    this.pitch = 0
    this.colorIndex = 0
    this.corners = FLAT
    this.ripples = []
    this.lines = EDGES.map(() => ({
      glow: still ? STILL_GLOW : 1,
      rate: 0,
      color: COLORS[0]!,
      target: COLORS[0]!,
      waiting: false,
      arrival: 0,
      flash: 0,
      drawn: still ? 1 : 0,
    }))
  }

  /**
   * Move everything forward by `seconds`. `facing` is where the mouse is
   * relative to the logo, -1 to 1 each way: the crystal turns towards it.
   * With null (no mouse yet, or a touch screen) it faces straight ahead.
   */
  step(seconds: number, facing: Point | null): void {
    if (this.still) return
    this.time += seconds

    const share = ease(seconds, TURN_EASE)
    this.yaw += ((facing?.x ?? 0) * LEAN_YAW - this.yaw) * share
    this.pitch += (-(facing?.y ?? 0) * LEAN_PITCH - this.pitch) * share
    this.corners = project(this.yaw, this.pitch)

    this.lines.forEach((line, index) => {
      line.drawn = clamp(
        (this.time - INTRO_DELAY - index * INTRO_STAGGER) / INTRO_LINE
      )
      if (line.drawn === 1) this.breathe(line, seconds)
      if (line.waiting && this.time >= line.arrival) {
        line.waiting = false
        line.flash = 1
      }
      if (!line.waiting) {
        line.color = mix(line.color, line.target, ease(seconds, COLOR_EASE))
      }
      line.flash = Math.max(0, line.flash - seconds / FLASH_SECONDS)
    })

    for (const ripple of this.ripples) ripple.age += seconds
    this.ripples = this.ripples.filter(ripple => ripple.age < RIPPLE_SECONDS)
  }

  /** Change to the next colour, spreading outwards from `at`. */
  pulse(at: Point): void {
    this.colorIndex = (this.colorIndex + 1) % COLORS.length
    const target = COLORS[this.colorIndex]!
    this.lines.forEach((line, index) => {
      line.target = target
      if (this.still) {
        line.color = target
        return
      }
      const [from, to] = this.ends(index)
      const distance = Math.hypot(
        (from.x + to.x) / 2 - at.x,
        (from.y + to.y) / 2 - at.y
      )
      line.waiting = true
      line.arrival = this.time + distance / WAVE_SPEED
    })
    if (!this.still) {
      this.ripples.push({ x: at.x, y: at.y, age: 0, color: target })
    }
  }

  /** The two ends of a line as they appear now. */
  ends(edge: number): [Corner, Corner] {
    const [a, b] = EDGES[edge]!
    return [this.corners[a]!, this.corners[b]!]
  }

  /** Each line fades in and out at its own, ever-changing pace. */
  private breathe(line: Line, seconds: number): void {
    line.glow += line.rate * seconds
    if (line.glow >= 1) {
      line.glow = 1
      line.rate = -(0.08 + this.random() * 0.7)
    } else if (line.glow <= DIMMEST) {
      line.glow = DIMMEST
      line.rate = 0.12 + this.random() * 1.3
    }
  }
}
