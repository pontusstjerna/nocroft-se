/** A spot on the stage, in pixels from its top left corner. */
export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

/**
 * How the picture is drawn: enlarged `scale` times about the stage's top
 * left corner, then moved `x` and `y` pixels.
 */
export interface View {
  scale: number
  x: number
  y: number
}

/** The whole picture, as it is before any zooming. */
export const FULL_VIEW: View = { scale: 1, x: 0, y: 0 }

export const MAX_SCALE = 5

/** The middle of the fingers on the screen. */
export function centreOf(points: Point[]): Point {
  if (points.length === 0) return { x: 0, y: 0 }
  let x = 0
  let y = 0
  for (const point of points) {
    x += point.x
    y += point.y
  }
  return { x: x / points.length, y: y / points.length }
}

/** How far apart the fingers are: their average distance from their middle. One finger has no spread. */
export function spreadOf(points: Point[]): number {
  if (points.length < 2) return 0
  const centre = centreOf(points)
  let total = 0
  for (const point of points)
    total += Math.hypot(point.x - centre.x, point.y - centre.y)
  return total / points.length
}

/**
 * The view after a gesture: the spot of the picture that was under `from` is
 * now under `to`, and the picture is `factor` times larger. A drag has factor
 * 1, and a zoom on the spot has `from` equal to `to`.
 */
export function moveView(
  view: View,
  from: Point,
  to: Point,
  factor: number,
  stage: Size,
  picture: Size | null
): View {
  const wanted = Number.isFinite(factor) && factor > 0 ? factor : 1
  const scale = Math.min(MAX_SCALE, Math.max(1, view.scale * wanted))
  const moved = fitView(
    {
      scale,
      x: to.x - ((from.x - view.x) / view.scale) * scale,
      y: to.y - ((from.y - view.y) / view.scale) * scale,
    },
    stage,
    picture
  )
  return sameView(moved, view) ? view : moved
}

/**
 * The nearest view that wastes no room: the scale is kept within its limits,
 * and the picture cannot be dragged away from an edge of the stage it reaches.
 * `picture` is the camera's pixel size, shown whole in the stage at scale 1.
 */
export function fitView(view: View, stage: Size, picture: Size | null): View {
  if (!(stage.width > 0 && stage.height > 0)) return FULL_VIEW
  const scale = Math.min(MAX_SCALE, Math.max(1, view.scale))
  const shown = shownSize(stage, picture)
  const x = fitAxis(view.x, scale, stage.width, shown.width)
  const y = fitAxis(view.y, scale, stage.height, shown.height)
  const fitted = { scale, x, y }
  return sameView(fitted, view) ? view : fitted
}

/** Lets a gesture that changed nothing hand back the view it was given, so that it does not count as news. */
function sameView(a: View, b: View): boolean {
  return a.scale === b.scale && a.x === b.x && a.y === b.y
}

/** The size the picture has on the stage at scale 1, with bars on two sides if the shapes differ. */
function shownSize(stage: Size, picture: Size | null): Size {
  if (!picture || !(picture.width > 0 && picture.height > 0)) return stage
  const fit = Math.min(
    stage.width / picture.width,
    stage.height / picture.height
  )
  return { width: picture.width * fit, height: picture.height * fit }
}

/** One direction of `fitView`. `shown` is the picture's length at scale 1, centred in the stage. */
function fitAxis(
  offset: number,
  scale: number,
  stage: number,
  shown: number
): number {
  // Smaller than the stage: it stays in the middle.
  if (shown * scale <= stage) return (stage * (1 - scale)) / 2 || 0
  const bar = (stage - shown) / 2
  const max = -bar * scale // the picture's near edge at the stage's near edge
  const min = stage - (bar + shown) * scale // and the same for the far edges
  return Math.min(max, Math.max(min, offset))
}
