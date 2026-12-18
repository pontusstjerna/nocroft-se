import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  centreOf,
  fitView,
  FULL_VIEW,
  MAX_SCALE,
  moveView,
  spreadOf,
} from './zoom.ts'
import type { Point, View } from './zoom.ts'

const STAGE = { width: 400, height: 300 }
const SAME_SHAPE = { width: 800, height: 600 }
const WIDE = { width: 800, height: 300 } // 400 x 150 on the stage, bars above and below

function close(actual: View, expected: View) {
  assert.ok(
    Math.abs(actual.scale - expected.scale) < 1e-9 &&
      Math.abs(actual.x - expected.x) < 1e-9 &&
      Math.abs(actual.y - expected.y) < 1e-9,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`
  )
}

/** Where on the stage a spot of the unzoomed picture ends up. */
function onStage(view: View, spot: Point): Point {
  return {
    x: view.x + spot.x * view.scale,
    y: view.y + spot.y * view.scale,
  }
}

test('the middle and the spread of the fingers', () => {
  const fingers = [
    { x: 100, y: 100 },
    { x: 300, y: 100 },
  ]
  assert.deepEqual(centreOf(fingers), { x: 200, y: 100 })
  assert.equal(spreadOf(fingers), 100)
  assert.equal(spreadOf([{ x: 5, y: 5 }]), 0)
  assert.equal(spreadOf([]), 0)
})

test('zooming keeps the spot under the fingers in place', () => {
  const at = { x: 300, y: 100 }
  const view = moveView(FULL_VIEW, at, at, 2, STAGE, SAME_SHAPE)
  assert.equal(view.scale, 2)
  assert.deepEqual(onStage(view, at), at)
  // And once more from there, at another spot.
  const next = { x: 50, y: 250 }
  const spot = { x: (next.x - view.x) / 2, y: (next.y - view.y) / 2 }
  const closer = moveView(view, next, next, 1.5, STAGE, SAME_SHAPE)
  close(closer, { scale: 3, x: next.x - spot.x * 3, y: next.y - spot.y * 3 })
})

test('a pinch that also moves takes the picture along', () => {
  const start = { scale: 2, x: -200, y: -150 }
  const view = moveView(
    start,
    { x: 200, y: 150 },
    { x: 230, y: 130 },
    1.5,
    STAGE,
    SAME_SHAPE
  )
  // The middle of the picture was under the fingers, and still is.
  close(view, { scale: 3, x: 230 - 200 * 3, y: 130 - 150 * 3 })
})

test('the scale stays between 1 and the maximum', () => {
  const at = { x: 200, y: 150 }
  assert.equal(moveView(FULL_VIEW, at, at, 100, STAGE, SAME_SHAPE).scale, 5)
  assert.equal(MAX_SCALE, 5)
  const zoomed = { scale: 2, x: -200, y: -150 }
  close(moveView(zoomed, at, at, 0.01, STAGE, SAME_SHAPE), FULL_VIEW)
  // A pinch that makes no sense changes nothing.
  for (const factor of [0, -1, NaN, Infinity])
    assert.equal(moveView(zoomed, at, at, factor, STAGE, SAME_SHAPE).scale, 2)
})

test('an unzoomed picture cannot be dragged', () => {
  const view = moveView(
    FULL_VIEW,
    { x: 100, y: 100 },
    { x: 180, y: 40 },
    1,
    STAGE,
    SAME_SHAPE
  )
  assert.equal(view, FULL_VIEW)
})

test('a zoomed picture stops at the edges of the stage', () => {
  const zoomed = { scale: 2, x: -200, y: -150 }
  const from = { x: 200, y: 150 }
  const farRight = moveView(zoomed, from, { x: 2000, y: 150 }, 1, STAGE, null)
  close(farRight, { scale: 2, x: 0, y: -150 })
  const farUpLeft = moveView(
    zoomed,
    from,
    { x: -2000, y: -2000 },
    1,
    STAGE,
    null
  )
  close(farUpLeft, { scale: 2, x: -400, y: -300 })
})

test('bars around the picture are zoomed away before it can be dragged', () => {
  // At 1.5 times the picture is 600 x 225: wider than the stage, not yet as high.
  const at = { x: 200, y: 20 }
  const view = moveView(FULL_VIEW, at, at, 1.5, STAGE, WIDE)
  close(view, { scale: 1.5, x: -100, y: -75 }) // centred up and down
  const dragged = moveView(view, at, { x: 200, y: 200 }, 1, STAGE, WIDE)
  close(dragged, view)

  // At 4 times it is 1600 x 600, and stops with its own edge at the stage's.
  const top = fitView({ scale: 4, x: -600, y: 5000 }, STAGE, WIDE)
  close(top, { scale: 4, x: -600, y: -300 }) // the bar was 75 high, now 300
  const bottom = fitView({ scale: 4, x: -600, y: -5000 }, STAGE, WIDE)
  close(bottom, { scale: 4, x: -600, y: -600 })
})

test('a view that already fits is handed back as it is', () => {
  const view = { scale: 3, x: -400, y: -300 }
  assert.equal(fitView(view, STAGE, SAME_SHAPE), view)
  assert.equal(fitView(FULL_VIEW, STAGE, WIDE), FULL_VIEW)
})

test('a smaller stage pulls the view back inside', () => {
  const view = { scale: 2, x: -400, y: -300 }
  close(fitView(view, { width: 300, height: 200 }, null), {
    scale: 2,
    x: -300,
    y: -200,
  })
})

test('a stage that has no size yet shows the whole picture', () => {
  const view = { scale: 3, x: -10, y: -10 }
  assert.equal(fitView(view, { width: 0, height: 0 }, SAME_SHAPE), FULL_VIEW)
})
