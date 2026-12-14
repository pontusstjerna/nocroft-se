/**
 * Soft coloured light falling on a dark surface, worked out pixel by pixel.
 *
 * A canvas can draw this with gradients, but many faint layers on top of
 * each other are each rounded to whole brightness steps, and the errors
 * show up as a grid. Here the light is added up exactly and rounded once.
 */

import type { Rgb } from './crystal.ts'

export class LightField {
  width: number
  height: number
  /** Red, green and blue for each pixel: 0 is dark, 255 is full. */
  private light: Float32Array
  /** A fixed random nudge for each pixel, so that rounding does not leave bands. */
  private nudge: Float32Array

  constructor() {
    this.width = 0
    this.height = 0
    this.light = new Float32Array(0)
    this.nudge = new Float32Array(0)
  }

  resize(width: number, height: number, random: () => number = Math.random) {
    this.width = width
    this.height = height
    this.light = new Float32Array(width * height * 3)
    this.nudge = Float32Array.from(
      { length: width * height },
      () => random() - 0.5
    )
  }

  /** Back to darkness. */
  clear(): void {
    this.light.fill(0)
  }

  /** A light at (x, y), strongest there and fading smoothly to nothing at `reach`. */
  glow(x: number, y: number, reach: number, color: Rgb, strength: number) {
    this.spread(x, y, reach, color, strength, distanceSquared => {
      const left = 1 - distanceSquared / (reach * reach)
      return left > 0 ? left * left * left : 0
    })
  }

  /** A soft ring of light of this radius round (x, y). */
  ring(
    x: number,
    y: number,
    radius: number,
    thickness: number,
    color: Rgb,
    strength: number
  ) {
    this.spread(x, y, radius + thickness * 3, color, strength, squared => {
      const off = (Math.sqrt(squared) - radius) / thickness
      return Math.exp(-off * off)
    })
  }

  /** The light at one pixel. */
  at(x: number, y: number): Rgb {
    const index = (y * this.width + x) * 3
    return {
      r: this.light[index]!,
      g: this.light[index + 1]!,
      b: this.light[index + 2]!,
    }
  }

  /** Write the picture into a canvas's pixels (four bytes each: red, green, blue, opacity). */
  writeTo(pixels: Uint8ClampedArray): void {
    const light = this.light
    for (let pixel = 0; pixel < this.nudge.length; pixel++) {
      const nudge = this.nudge[pixel]!
      // The array rounds and limits each value to 0..255 as it is stored.
      pixels[pixel * 4] = light[pixel * 3]! + nudge
      pixels[pixel * 4 + 1] = light[pixel * 3 + 1]! + nudge
      pixels[pixel * 4 + 2] = light[pixel * 3 + 2]! + nudge
      pixels[pixel * 4 + 3] = 255
    }
  }

  /** Add light to every pixel within `reach` of (x, y), as much as `share` says for its distance squared. */
  private spread(
    x: number,
    y: number,
    reach: number,
    color: Rgb,
    strength: number,
    share: (distanceSquared: number) => number
  ): void {
    const red = color.r * strength
    const green = color.g * strength
    const blue = color.b * strength
    const left = Math.max(0, Math.floor(x - reach))
    const right = Math.min(this.width - 1, Math.ceil(x + reach))
    const top = Math.max(0, Math.floor(y - reach))
    const bottom = Math.min(this.height - 1, Math.ceil(y + reach))
    const light = this.light
    for (let row = top; row <= bottom; row++) {
      const down = row + 0.5 - y
      let index = (row * this.width + left) * 3
      for (let column = left; column <= right; column++, index += 3) {
        const across = column + 0.5 - x
        const amount = share(across * across + down * down)
        if (amount <= 0) continue
        light[index] = light[index]! + red * amount
        light[index + 1] = light[index + 1]! + green * amount
        light[index + 2] = light[index + 2]! + blue * amount
      }
    }
  }
}
