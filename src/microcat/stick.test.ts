import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  arrowOf,
  CENTRE,
  fromKeys,
  fromOffset,
  NO_KEYS,
  toCommand,
} from './stick.ts'
import type { Vector } from './stick.ts'

const DIAGONAL = Math.SQRT1_2

function close(actual: Vector, expected: Vector) {
  assert.ok(
    Math.abs(actual.x - expected.x) < 1e-9 &&
      Math.abs(actual.y - expected.y) < 1e-9,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`
  )
}

test('dragging up on the screen is forward', () => {
  close(fromOffset(0, -50, 100), { x: 0, y: 0.5 })
  close(fromOffset(0, 50, 100), { x: 0, y: -0.5 })
  close(fromOffset(-25, 0, 100), { x: -0.25, y: 0 })
  close(fromOffset(0, 0, 100), CENTRE)
})

test('a finger outside the joystick holds the knob at the edge', () => {
  close(fromOffset(0, -400, 100), { x: 0, y: 1 })
  close(fromOffset(300, -300, 100), { x: DIAGONAL, y: DIAGONAL })
  const far = fromOffset(-937, 211, 60)
  assert.ok(Math.abs(Math.hypot(far.x, far.y) - 1) < 1e-9)
})

test('a joystick that has no size yet stays centred', () => {
  close(fromOffset(10, 10, 0), CENTRE)
  close(fromOffset(10, 10, NaN), CENTRE)
})

test('one arrow key is all the way in that direction', () => {
  close(fromKeys({ ...NO_KEYS, up: true }), { x: 0, y: 1 })
  close(fromKeys({ ...NO_KEYS, down: true }), { x: 0, y: -1 })
  close(fromKeys({ ...NO_KEYS, left: true }), { x: -1, y: 0 })
  close(fromKeys({ ...NO_KEYS, right: true }), { x: 1, y: 0 })
  close(fromKeys(NO_KEYS), CENTRE)
})

test('two neighbouring arrow keys are the diagonal at the edge', () => {
  close(fromKeys({ ...NO_KEYS, up: true, left: true }), {
    x: -DIAGONAL,
    y: DIAGONAL,
  })
  close(fromKeys({ ...NO_KEYS, down: true, right: true }), {
    x: DIAGONAL,
    y: -DIAGONAL,
  })
})

test('opposite arrow keys cancel out', () => {
  close(fromKeys({ ...NO_KEYS, up: true, down: true }), CENTRE)
  close(fromKeys({ up: true, down: true, left: true, right: false }), {
    x: -1,
    y: 0,
  })
})

test('only the arrow keys drive', () => {
  assert.equal(arrowOf('ArrowUp'), 'up')
  assert.equal(arrowOf('ArrowLeft'), 'left')
  assert.equal(arrowOf('w'), null)
  assert.equal(arrowOf(' '), null)
})

test('the command is nothing near the centre and full at the edge', () => {
  assert.deepEqual(toCommand(CENTRE), CENTRE)
  assert.deepEqual(toCommand({ x: 0.05, y: -0.05 }), CENTRE)
  assert.deepEqual(toCommand({ x: 0, y: 1 }), { x: 0, y: 1 })
  assert.deepEqual(toCommand({ x: -1, y: 0 }), { x: -1, y: 0 })
  assert.deepEqual(toCommand(fromKeys({ ...NO_KEYS, up: true, left: true })), {
    x: -0.71,
    y: 0.71,
  })
})

test('the command climbs smoothly from the dead zone', () => {
  assert.deepEqual(toCommand({ x: 0, y: 0.55 }), { x: 0, y: 0.5 })
  let last = 0
  for (let y = 0; y <= 1.0001; y += 0.01) {
    const command = toCommand({ x: 0, y })
    // Steps of 0.01 in, rounded to two decimals out: never a jump.
    assert.ok(command.y >= last && command.y - last < 0.021)
    last = command.y
  }
  assert.equal(last, 1)
})
