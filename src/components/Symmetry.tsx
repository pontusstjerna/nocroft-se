import { useEffect, useRef } from 'react'
import {
  Crystal,
  EDGES,
  RIPPLE_SECONDS,
  VIEW,
  WAVE_SPEED,
  WHITE,
  lookOf,
  mix,
  nearness,
  type Point,
  type Rgb,
} from './crystal'
import { LightField } from './lightField'

// Each line is drawn several times, wide and faint first, to make it glow:
// [width, share of the line's strength].
const GLOW: readonly (readonly [number, number])[] = [
  [26, 0.03],
  [14, 0.07],
  [7, 0.16],
  [3, 1],
]
const RIPPLE_GLOW: readonly (readonly [number, number])[] = [
  [14, 0.08],
  [2, 0.5],
]

// The light the crystal throws on the dark page behind it. It is all soft,
// so it is worked out at an eighth of the page's size and stretched.
const AURA_DETAIL = 0.125
/** Points along each line that light their surroundings. */
const AURA_POINTS = [0.1, 0.5, 0.9]
/** How far each of those points reaches. */
const AURA_REACH = 430
const AURA_STRENGTH = 0.03
/** A fainter light from the whole crystal that reaches across the page. */
const AURA_WIDE_REACH = 1500
const AURA_WIDE_STRENGTH = 0.13
/** Light on a surface looks more coloured than its source: 1 would leave the colours as they are. */
const AURA_VIVIDNESS = 1.7
/** The ring from a click, as it shows on the page. */
const AURA_RING_THICKNESS = 45
const AURA_RING_STRENGTH = 0.12

// The surface the light falls on: a fine random grain, which also keeps the
// soft light from showing bands. One small square of it is repeated.
const GRAIN_SIZE = 128
/** How much darker the darkest grain is. */
const GRAIN_DEPTH = 0.25

// What is nearer the viewer is brighter and thicker.
const light = (near: number) => 0.45 + 0.75 * near
const girth = (near: number) => 0.55 + 0.9 * near

function ink({ r, g, b }: Rgb, strength: number): string {
  const alpha = Math.max(0, Math.min(1, strength))
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha.toFixed(4)})`
}

/** The same colour, further from grey. */
function vivid({ r, g, b }: Rgb): Rgb {
  const grey = (r + g + b) / 3
  const push = (value: number) =>
    Math.max(0, Math.min(255, grey + (value - grey) * AURA_VIVIDNESS))
  return { r: push(r), g: push(g), b: push(b) }
}

/** A square of random grain as an image address, or nothing if it cannot be made. */
function grainImage(): string | null {
  const square = document.createElement('canvas')
  square.width = square.height = GRAIN_SIZE
  const context = square.getContext('2d')
  if (!context) return null
  const image = context.createImageData(GRAIN_SIZE, GRAIN_SIZE)
  for (let index = 0; index < image.data.length; index += 4) {
    const shade = 255 * (1 - GRAIN_DEPTH * Math.random())
    image.data[index] = image.data[index + 1] = image.data[index + 2] = shade
    image.data[index + 3] = 255
  }
  context.putImageData(image, 0, 0)
  return square.toDataURL()
}

/** A soft point of light, brightest in the middle. */
function glint(
  context: CanvasRenderingContext2D,
  at: Point,
  radius: number,
  color: Rgb,
  strength: number,
  core: Rgb = color
): void {
  const glow = context.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius)
  glow.addColorStop(0, ink(core, strength))
  glow.addColorStop(0.2, ink(color, strength * 0.5))
  glow.addColorStop(1, ink(color, 0))
  context.fillStyle = glow
  context.fillRect(at.x - radius, at.y - radius, radius * 2, radius * 2)
}

/** The crystal itself. */
function paint(context: CanvasRenderingContext2D, crystal: Crystal): void {
  const { width, height } = context.canvas
  const unit = Math.min(width / VIEW.width, height / VIEW.height)
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, width, height)
  context.setTransform(unit, 0, 0, unit, width / 2, height / 2)
  // Overlapping light adds up, so crossings and corners shine brighter.
  context.globalCompositeOperation = 'lighter'
  context.lineCap = 'round'

  for (const ripple of crystal.ripples) {
    const fade = (1 - ripple.age / RIPPLE_SECONDS) ** 2
    context.beginPath()
    context.arc(ripple.x, ripple.y, ripple.age * WAVE_SPEED, 0, Math.PI * 2)
    for (const [lineWidth, share] of RIPPLE_GLOW) {
      context.lineWidth = lineWidth
      context.strokeStyle = ink(ripple.color, fade * share)
      context.stroke()
    }
  }

  const looks = crystal.lines.map(lookOf)

  crystal.lines.forEach((line, index) => {
    if (line.drawn === 0) return
    const [from, to] = crystal.ends(index)
    const { color, strength } = looks[index]!
    const nearFrom = nearness(from.depth)
    const nearTo = nearness(to.depth)
    const shade = context.createLinearGradient(from.x, from.y, to.x, to.y)
    shade.addColorStop(0, ink(color, strength * light(nearFrom)))
    shade.addColorStop(1, ink(color, strength * light(nearTo)))
    context.strokeStyle = shade
    context.beginPath()
    context.moveTo(from.x, from.y)
    context.lineTo(
      from.x + (to.x - from.x) * line.drawn,
      from.y + (to.y - from.y) * line.drawn
    )
    const thickness = girth((nearFrom + nearTo) / 2)
    for (const [lineWidth, share] of GLOW) {
      context.globalAlpha = share
      context.lineWidth = lineWidth * thickness
      context.stroke()
    }
    context.globalAlpha = 1
  })

  // A point of light at each corner, as bright as its brightest line.
  crystal.corners.forEach((corner, cornerIndex) => {
    let brightest = 0
    let color = WHITE
    EDGES.forEach((edge, index) => {
      if (!edge.includes(cornerIndex)) return
      const strength = looks[index]!.strength * crystal.lines[index]!.drawn
      if (strength > brightest) {
        brightest = strength
        color = looks[index]!.color
      }
    })
    const near = nearness(corner.depth)
    glint(
      context,
      corner,
      14 * girth(near),
      color,
      brightest * light(near),
      mix(color, WHITE, 0.5)
    )
  })
}

/**
 * The light the crystal throws on the page: every line lights its
 * surroundings in its own colour, as strongly as it shines right now.
 * `unit` is the size of one of the crystal's units in the field's pixels
 * and `centre` is where the crystal's middle is.
 */
function lightPage(
  field: LightField,
  crystal: Crystal,
  unit: number,
  centre: Point
): void {
  field.clear()

  let total = 0
  let blend: Rgb = { r: 0, g: 0, b: 0 }
  crystal.lines.forEach((line, index) => {
    const look = lookOf(line)
    const color = vivid(look.color)
    const power = look.strength * line.drawn
    if (power === 0) return
    const [from, to] = crystal.ends(index)
    for (const share of AURA_POINTS) {
      const near = nearness(from.depth + (to.depth - from.depth) * share)
      field.glow(
        centre.x + (from.x + (to.x - from.x) * share) * unit,
        centre.y + (from.y + (to.y - from.y) * share) * unit,
        AURA_REACH * unit,
        color,
        power * light(near) * AURA_STRENGTH
      )
    }
    total += power
    blend = {
      r: blend.r + color.r * power,
      g: blend.g + color.g * power,
      b: blend.b + color.b * power,
    }
  })
  if (total > 0) {
    field.glow(
      centre.x,
      centre.y,
      AURA_WIDE_REACH * unit,
      { r: blend.r / total, g: blend.g / total, b: blend.b / total },
      (total / crystal.lines.length) * AURA_WIDE_STRENGTH
    )
  }

  // The ring from a click carries on across the page as a wave of light.
  for (const ripple of crystal.ripples) {
    const fade = (1 - ripple.age / RIPPLE_SECONDS) ** 2
    field.ring(
      centre.x + ripple.x * unit,
      centre.y + ripple.y * unit,
      ripple.age * WAVE_SPEED * unit,
      AURA_RING_THICKNESS * unit,
      vivid(ripple.color),
      fade * AURA_RING_STRENGTH
    )
  }
}

/**
 * The logo: a glowing wireframe crystal, the only light on a dark page.
 * It turns to face the mouse, and a click or tap changes its colour.
 */
export default function Symmetry() {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const aura = useRef<HTMLCanvasElement>(null)
  const grain = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const button = frame.current
    const surface = canvas.current
    const backdrop = aura.current
    const context = surface?.getContext('2d')
    const backdropContext = backdrop?.getContext('2d')
    if (!button || !surface || !backdrop || !context || !backdropContext) return

    const texture = grainImage()
    if (grain.current && texture) {
      // One grain per screen pixel, however dense the screen is.
      const size = GRAIN_SIZE / (window.devicePixelRatio || 1)
      grain.current.style.backgroundImage = `url(${texture})`
      grain.current.style.backgroundSize = `${size}px ${size}px`
    }

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const crystal = new Crystal({ still })
    const field = new LightField()
    let picture: ImageData | null = null

    const render = () => {
      paint(context, crystal)
      // Where the crystal is on the page, which the backdrop covers entirely.
      const page = backdrop.getBoundingClientRect()
      const box = surface.getBoundingClientRect()
      const unit = Math.min(box.width / VIEW.width, box.height / VIEW.height)
      if (!picture) return
      lightPage(field, crystal, unit * AURA_DETAIL, {
        x: (box.left + box.width / 2 - page.left) * AURA_DETAIL,
        y: (box.top + box.height / 2 - page.top) * AURA_DETAIL,
      })
      field.writeTo(picture.data)
      backdropContext.putImageData(picture, 0, 0)
    }

    const fit = () => {
      const ratio = window.devicePixelRatio || 1
      surface.width = Math.round(surface.clientWidth * ratio)
      surface.height = Math.round(surface.clientHeight * ratio)
      const width = Math.round(backdrop.clientWidth * AURA_DETAIL)
      const height = Math.round(backdrop.clientHeight * AURA_DETAIL)
      backdrop.width = width
      backdrop.height = height
      field.resize(width, height)
      picture =
        width > 0 && height > 0
          ? backdropContext.createImageData(width, height)
          : null
      render()
    }
    const resizes = new ResizeObserver(fit)
    resizes.observe(surface)
    resizes.observe(backdrop)

    // Where the mouse last was, relative to the logo. The crystal faces it,
    // and stays put while the mouse does.
    let facing: Point | null = null
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const box = surface.getBoundingClientRect()
      const within = (value: number) => Math.max(-1, Math.min(1, value))
      facing = {
        x: within(
          (event.clientX - box.left - box.width / 2) / (window.innerWidth / 2)
        ),
        y: within(
          (event.clientY - box.top - box.height / 2) / (window.innerHeight / 2)
        ),
      }
    }

    const pulse = (at: Point) => {
      crystal.pulse(at)
      if (still) render()
    }
    const click = (event: MouseEvent) => {
      const box = surface.getBoundingClientRect()
      const unit = Math.min(box.width / VIEW.width, box.height / VIEW.height)
      pulse({
        x: (event.clientX - box.left - box.width / 2) / unit,
        y: (event.clientY - box.top - box.height / 2) / unit,
      })
    }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      pulse({ x: 0, y: 0 })
    }

    surface.addEventListener('click', click)
    button.addEventListener('keydown', key)
    window.addEventListener('pointermove', follow)

    let request = 0
    let before = performance.now()
    const tick = (now: number) => {
      // After a pause (a hidden tab), carry on instead of jumping ahead.
      const seconds = Math.min((now - before) / 1000, 0.1)
      before = now
      if (seconds > 0) {
        crystal.step(seconds, facing)
        render()
      }
      request = requestAnimationFrame(tick)
    }
    if (!still) request = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(request)
      resizes.disconnect()
      surface.removeEventListener('click', click)
      button.removeEventListener('keydown', key)
      window.removeEventListener('pointermove', follow)
    }
  }, [])

  return (
    <>
      <canvas ref={aura} className="m-symmetry__aura" />
      <div ref={grain} className="m-symmetry__grain" />
      <div
        ref={frame}
        className="m-symmetry"
        role="button"
        tabIndex={0}
        aria-label="Change the colour of the logo"
      >
        <canvas ref={canvas} className="m-symmetry__canvas" />
      </div>
    </>
  )
}
