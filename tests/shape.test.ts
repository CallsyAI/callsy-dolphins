import {expect, it} from "vitest"
import {buildDots, DOT_SIZE} from "../src/shape.js"

it.each([[0, 0], [.5, 10_000], [1, 20_000], [4, 80_000]])("builds the dots for an amount of %s", (amount, count) => {
  const dots = buildDots(amount)
  expect(Math.abs(dots.length / DOT_SIZE - count)).toBeLessThan(500)
  expect(dots.every(Number.isFinite)).toBe(true)
})
