import {describe, expect, it} from "vitest"
import {planJumps} from "../src/jumps.js"
import {JUMP_NAMES, type Area, type JumpName} from "../src/types.js"

/** Finds the box around everything that is over the water during a group of jumps. */
const getSeen = (name: JumpName, area: Area, settings: {size: number, height: number, distance: number}, way: number) => {
  const seen = {left: Infinity, right: -Infinity, top: 0}
  for (const {length, way: ahead, yaw, start, end, at} of planJumps(name, {...settings, area: area, way: way})) {
    for (let i = 0; i <= 120; i++) {
      const now = at(start + (end - start) * i / 120)
      for (const [along, up] of now.spine) {
        if (now.y + up < 0) continue
        const x = now.x + along * Math.cos(yaw) * ahead
        seen.left = Math.min(seen.left, x)
        seen.right = Math.max(seen.right, x)
        // The back is a little over the spine.
        seen.top = Math.max(seen.top, now.y + up + length * .09)
      }
    }
  }
  return seen
}

describe("planJumps", () => {
  const usual = {size: 1.3, height: .6, distance: 1}
  const extreme = [usual, {size: 1.5, height: 1.4, distance: 1.4}, {size: .6, height: .3, distance: .4}, {size: 1.5, height: 1.4, distance: .4}]
  const areas: Area[] = [{x: 0, y: 0, half: 384, high: 400}, {x: -260, y: 40, half: 120, high: 90}, {x: 300, y: -80, half: 550, high: 1000}]

  it.each(JUMP_NAMES)("keeps %s inside the area", (name) => {
    for (const area of areas) for (const settings of extreme) for (let round = 0; round < 12; round++) {
      const {left, right, top} = getSeen(name, area, settings, round % 2 ? 1 : -1)
      expect(left).toBeGreaterThanOrEqual(area.x - area.half)
      expect(right).toBeLessThanOrEqual(area.x + area.half)
      expect(top).toBeLessThanOrEqual(area.high)
    }
  })

  it.each(JUMP_NAMES)("lets only gravity move %s in the air", (name) => {
    for (const {scale, length, speed, at} of planJumps(name, {...usual, area: areas[0], way: 1})) {
      const step = .05, air = [.1, .2, .3].map((t) => at(t + step).y - 2 * at(t).y + at(t - step).y)
      expect(length).toBeGreaterThan(0)
      expect(speed).toBeGreaterThan(0)
      air.forEach((bend) => expect(bend / step ** 2 / scale).toBeCloseTo(-9.81, 0))
    }
  })

  it("makes a narrow area smaller, not steeper", () => {
    const [wide] = planJumps("skips", {...usual, area: areas[0], way: 1}), [narrow] = planJumps("skips", {...usual, area: {...areas[0], half: 192}, way: 1})
    expect(narrow.length).toBeLessThan(wide.length)
  })
})
