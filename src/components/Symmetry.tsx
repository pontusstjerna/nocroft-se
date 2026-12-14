import { useEffect, useRef } from 'react'

interface Color {
  r: number
  g: number
  b: number
}

const COLORS: Color[] = [
  { r: 177, g: 218, b: 249 }, // blue
  { r: 50, g: 250, b: 100 }, // green
  { r: 250, g: 90, b: 90 }, // red
  { r: 250, g: 250, b: 80 }, // yellow
  { r: 97, g: 218, b: 251 }, // cyan
  { r: 200, g: 80, b: 200 }, // purple
]

const LINES: [number, number, number, number][] = [
  [120, 0, 0, 180],
  [0, 180, 270, 600],
  [0, 180, 270, 390],
  [0, 180, 420, 0],
  [120, 0, 270, 390],
  [120, 0, 420, 0],
  [120, 0, 540, 180],
  [420, 0, 270, 390],
  [540, 180, 270, 390],
  [420, 0, 540, 180],
  [540, 180, 270, 600],
  [270, 390, 270, 600],
]

const FRAME_MS = 30

/** The logo: twelve lines that fade in and out on their own. Click to change colour. */
export default function Symmetry({
  strokeWidth = 2,
}: {
  strokeWidth?: number
}) {
  const svg = useRef<SVGSVGElement>(null)
  const color = useRef(0)

  useEffect(() => {
    const lines = [...(svg.current?.querySelectorAll('line') ?? [])]
    const fades = lines.map(() => ({ alpha: 1, speed: 6 }))

    const timer = setInterval(() => {
      const { r, g, b } = COLORS[color.current % COLORS.length]!
      lines.forEach((line, index) => {
        const fade = fades[index]!
        fade.alpha += fade.speed
        if (fade.alpha > 250) fade.speed = -Math.floor(Math.random() * 6)
        else if (fade.alpha < 10) fade.speed = Math.floor(Math.random() * 12)
        line.setAttribute('stroke', `rgba(${r},${g},${b},${fade.alpha / 255})`)
      })
    }, FRAME_MS)
    return () => clearInterval(timer)
  }, [])

  return (
    <svg
      ref={svg}
      className="m-symmetry"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 540 700"
      onClick={() => (color.current += 1)}
    >
      <g strokeWidth={strokeWidth}>
        {LINES.map(([x1, y1, x2, y2], index) => (
          <line
            key={index}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="transparent"
          />
        ))}
      </g>
    </svg>
  )
}
