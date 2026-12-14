import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LightField } from './lightField.ts'

const GREEN = { r: 0, g: 200, b: 100 }

function field(): LightField {
  const made = new LightField()
  made.resize(40, 30, () => 0.5) // no random nudge
  return made
}

test('a glow is brightest at its middle and gone at its reach', () => {
  const lit = field()
  lit.glow(20.5, 15.5, 10, GREEN, 0.5)
  assert.deepEqual(lit.at(20, 15), { r: 0, g: 100, b: 50 })
  const halfway = lit.at(25, 15).g
  assert.ok(halfway > 0 && halfway < 100)
  assert.ok(lit.at(23, 15).g > halfway, 'it fades steadily')
  assert.equal(lit.at(31, 15).g, 0)
  assert.equal(lit.at(0, 0).g, 0)
})

test('lights add up, and clearing makes it dark again', () => {
  const lit = field()
  lit.glow(20.5, 15.5, 10, GREEN, 0.5)
  lit.glow(20.5, 15.5, 10, GREEN, 0.25)
  assert.equal(lit.at(20, 15).g, 150)
  lit.clear()
  assert.equal(lit.at(20, 15).g, 0)
})

test('a light partly or wholly off the edge is fine', () => {
  const lit = field()
  lit.glow(-3, -3, 10, GREEN, 1)
  lit.glow(500, 500, 10, GREEN, 1)
  assert.ok(lit.at(0, 0).g > 0)
  assert.equal(lit.at(39, 29).g, 0)
})

test('a ring is brightest at its radius', () => {
  const lit = field()
  lit.ring(20.5, 15.5, 8, 2, GREEN, 1)
  const onRing = lit.at(28, 15).g
  assert.ok(onRing > 190)
  assert.ok(lit.at(20, 15).g < 1, 'dark in the middle')
  assert.ok(lit.at(34, 15).g < onRing / 2, 'and fading outside')
})

test('the picture is rounded once, limited to what a screen can show, and opaque', () => {
  const lit = field()
  lit.glow(20.5, 15.5, 10, { r: 255, g: 255, b: 255 }, 3)
  const pixels = new Uint8ClampedArray(40 * 30 * 4)
  lit.writeTo(pixels)
  const middle = (15 * 40 + 20) * 4
  assert.deepEqual([...pixels.slice(middle, middle + 4)], [255, 255, 255, 255])
  assert.deepEqual([...pixels.slice(0, 4)], [0, 0, 0, 255])
})
