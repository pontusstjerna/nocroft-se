import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  COLORS,
  Crystal,
  EDGES,
  LEAN_PITCH,
  LEAN_YAW,
  VIEW,
  nearness,
  project,
} from './crystal.ts'

/** A repeatable stand-in for Math.random. */
function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function run(
  crystal: Crystal,
  seconds: number,
  facing: { x: number; y: number } | null = null
): void {
  for (let elapsed = 0; elapsed < seconds; elapsed += 1 / 60) {
    crystal.step(1 / 60, facing)
  }
}

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`)

test('seen straight on, the crystal is the flat logo', () => {
  // The original drawing, moved so that its centre is at (0, 0).
  const logo = [
    [120, 0],
    [0, 180],
    [420, 0],
    [540, 180],
    [270, 390],
    [270, 600],
  ] as const
  project(0, 0).forEach((corner, index) => {
    close(corner.x, logo[index]![0] - 270)
    close(corner.y, logo[index]![1] - 300)
  })
  assert.equal(EDGES.length, 12)
})

test('turning it brings corners nearer and never leaves the drawing area', () => {
  const centre = 4
  const left = 1
  assert.ok(project(0.3, 0)[centre]!.x > 0)
  assert.ok(project(-0.3, 0)[centre]!.x < 0)
  assert.ok(
    nearness(project(LEAN_YAW, 0)[left]!.depth) >
      nearness(project(-LEAN_YAW, 0)[left]!.depth)
  )

  const margin = 40 // room for the glow
  for (let yaw = -LEAN_YAW; yaw <= LEAN_YAW; yaw += 0.05) {
    for (let pitch = -LEAN_PITCH; pitch <= LEAN_PITCH; pitch += 0.05) {
      for (const corner of project(yaw, pitch)) {
        assert.ok(Math.abs(corner.x) < VIEW.width / 2 - margin)
        assert.ok(Math.abs(corner.y) < VIEW.height / 2 - margin)
      }
    }
  }
})

test('it only turns for the mouse, and stays put when the mouse does', () => {
  const crystal = new Crystal({ random: seeded(4) })
  const centre = 4
  const flat = JSON.stringify(project(0, 0))

  run(crystal, 10)
  assert.equal(JSON.stringify(crystal.corners), flat, 'no mouse, no turning')

  // The mouse goes to the right: the near corner follows it.
  run(crystal, 3, { x: 1, y: 0 })
  const turned = crystal.corners[centre]!.x
  assert.ok(turned > 100)

  // It stays there for as long as the mouse does.
  run(crystal, 10, { x: 1, y: 0 })
  assert.ok(Math.abs(crystal.corners[centre]!.x - turned) < 0.01)
})

test('a click changes the colour, nearest lines first', () => {
  const crystal = new Crystal({ random: seeded(1) })
  run(crystal, 3)
  const top = { x: 0, y: -300 }
  crystal.pulse(top)
  assert.equal(crystal.ripples.length, 1)

  // 0.15 s in, the wave has passed the top line but not the bottom ones.
  run(crystal, 0.15)
  const topLine = crystal.lines[5]!
  const bottomLine = crystal.lines[11]!
  assert.equal(topLine.waiting, false)
  assert.ok(topLine.flash > 0)
  assert.equal(bottomLine.waiting, true)
  assert.deepEqual(bottomLine.color, COLORS[0])

  run(crystal, 2)
  for (const line of crystal.lines) {
    assert.ok(Math.abs(line.color.g - COLORS[1]!.g) < 1)
    assert.equal(line.flash, 0)
  }
  assert.equal(crystal.ripples.length, 0, 'the ring has faded away')
})

test('the colours come round again', () => {
  const crystal = new Crystal({ random: seeded(2) })
  for (let click = 0; click < COLORS.length; click++) {
    crystal.pulse({ x: 0, y: 0 })
  }
  assert.equal(crystal.colorIndex, 0)
})

test('the lines draw themselves in, then fade in and out within bounds', () => {
  const crystal = new Crystal({ random: seeded(3) })
  run(crystal, 1)
  assert.ok(crystal.lines[0]!.drawn > 0.5)
  assert.equal(crystal.lines[11]!.drawn, 0)

  run(crystal, 5)
  const seen = crystal.lines.map(() => ({ low: 1, high: 0 }))
  for (let frame = 0; frame < 60 * 120; frame++) {
    crystal.step(1 / 60, null)
    crystal.lines.forEach((line, index) => {
      assert.equal(line.drawn, 1)
      assert.ok(line.glow >= 0.05 && line.glow <= 1)
      seen[index]!.low = Math.min(seen[index]!.low, line.glow)
      seen[index]!.high = Math.max(seen[index]!.high, line.glow)
    })
  }
  for (const { low, high } of seen) {
    assert.ok(low < 0.2 && high > 0.9, 'every line both dims and brightens')
  }
})

test('with reduced motion only the colour changes', () => {
  const crystal = new Crystal({ still: true })
  const before = JSON.stringify(crystal.corners)
  crystal.step(5, { x: 1, y: 1 })
  crystal.pulse({ x: 0, y: 0 })
  assert.equal(JSON.stringify(crystal.corners), before)
  assert.equal(crystal.ripples.length, 0)
  for (const line of crystal.lines) {
    assert.deepEqual(line.color, COLORS[1])
    assert.equal(line.drawn, 1)
  }
})
