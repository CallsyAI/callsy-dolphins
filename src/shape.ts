import {mix, some} from "./maths.js"

/** How many dolphins can show at once. */
export const DOLPHINS = 5

/** How many splashes can show at once. */
export const SPLASHES = 16

/** How many parts the spine has. */
export const SEGMENTS = 16

/** Length of a real dolphin in meters. */
export const METERS = 2.6

const SKIN = 10200, FINS = 3000, DROPS = 900

/** How many dots there are in total. */
export const DOTS = DOLPHINS * (SKIN + FINS) + SPLASHES * DROPS

/** How many numbers describe one dot. */
export const DOT_SIZE = 12

type Slice = [place: number, top: number, bottom: number, wide: number, middle: number]

// The outline holds the place, top, bottom, half width and middle line.
const OUTLINE: Slice[] = [
  [0, .007, .008, .009, -.016], [.02, .013, .014, .017, -.015], [.065, .017, .018, .022, -.012], [.082, .03, .022, .03, -.008],
  [.105, .053, .033, .045, -.003], [.15, .069, .053, .06, 0], [.22, .081, .072, .075, 0], [.32, .09, .088, .086, 0], [.42, .092, .094, .088, 0],
  [.52, .086, .088, .078, 0], [.62, .073, .073, .062, 0], [.72, .056, .054, .043, 0], [.82, .038, .036, .025, 0], [.9, .025, .024, .014, 0], [.95, .018, .017, .01, 0], [1, .007, .007, .006, 0],
]
/** Reads the top, bottom, half width and middle line at one place. */
const outlineAt = (u: number) => {
  let i = 0
  while (i < OUTLINE.length - 2 && OUTLINE[i + 1][0] < u) i++
  const b = OUTLINE[i], c = OUTLINE[i + 1], t = (u - b[0]) / (c[0] - b[0]), s = t * t * (3 - 2 * t)
  return [1, 2, 3, 4].map((k) => mix(mix(b[k], c[k], t), mix(b[k], c[k], s), .5))
}
/** Picks how pale the skin is at one place. The back is 0 and the belly is 1. */
const paintAt = (u: number, up: number) => {
  if (u < .125 && Math.abs(up + .12 - u * 1.1) < .13) return 0
  if (((u - .148) / .0085) ** 2 + ((up - .02) / .13) ** 2 < 1) return 0
  const cape = .36 - .15 * Math.exp(-(((u - .3) / .16) ** 2)) - Math.max(u - .6, 0) * 1.6
  const belly = -.36 - Math.max(u - .55, 0) * 2.2 + (u < .2 ? .12 : 0)
  return up > cape ? 0 : up > belly ? .36 : 1
}
/** Places one dot on a fin, the tail or a flipper. */
const finAt = (pick: number, w: number, h: number): [number, number, number, number] => {
  if (pick < .3) return [mix(.495 + .128 * h ** 1.4, .618 + .022 * h * h - .034 * Math.sin(Math.PI * h), w), .078 + h * .096, some(-.004, .004) * (1 - h), 1]
  if (pick < .64) {
    const z = Math.random() * 2 - 1, span = Math.abs(z)
    return [mix(.94 + .082 * span ** 1.5, .985 + .045 * span ** .8 - .022 * Math.max(1 - span * 5, 0), w), some(-.003, .003), z * .128, 1]
  }
  const side = Math.random() < .5 ? -1 : 1
  return [.262 + h * .1 + (w - .35) * (.056 * (1 - h) ** .6 + .006), -.05 - h * .074, side * (.062 + h * .062), 2]
}

const weights = Array.from({length: SEGMENTS}, (_, i) => {
  const [top, bottom, wide] = outlineAt((i + .5) / SEGMENTS)
  return (top + bottom) * wide
})
const total = weights.reduce((sum, weight) => sum + weight, 0)

/** Share of the body weight in every part of the spine. */
export const WEIGHTS = weights.map((weight) => weight / total)

/** Spreads dots evenly over the skin. */
const buildSkin = () => {
  const cuts = [0]
  for (let i = 1; i <= 500; i++) {
    const [top, bottom, wide] = outlineAt(i / 500)
    cuts.push(cuts[i - 1] + top + bottom + 2 * wide)
  }
  return Array.from({length: SKIN}, (_, i) => {
    // Even steps along the skin look cleaner than random ones.
    const goal = (i + Math.random()) / SKIN * cuts[500]
    let low = 0
    while (low < 499 && cuts[low + 1] < goal) low++
    const u = (low + (goal - cuts[low]) / (cuts[low + 1] - cuts[low])) / 500
    const v = i * 2.399963229728653, up = Math.cos(v), side = Math.sin(v)
    const [top, bottom, wide, middle] = outlineAt(u), tall = up > 0 ? top : bottom
    const steep = Math.hypot(up / tall, side / wide)
    return [u, middle + up * tall, side * wide, paintAt(u, up), 0, up / tall / steep, side / wide / steep]
  })
}

/** Spreads dots over the fins, the tail and the flippers. */
const buildFins = () => Array.from({length: FINS}, () => {
  const [along, up, side, part] = finAt(Math.random(), Math.random(), Math.random())
  return [along, up, side, .03, part, 0, 1]
})

/** Builds the dots of every dolphin and every splash. */
const buildDots = () => {
  const data = new Float32Array(DOTS * DOT_SIZE)
  let at = 0
  // The slot tells which dolphin or which splash the dot belongs to.
  const add = ([along, up, side, shade, part, skinUp, skinSide]: number[], slot: number) => {
    data.set([along, up, side, shade, part, slot, skinUp, skinSide, Math.random(), Math.random(), Math.random(), Math.random()], at)
    at += DOT_SIZE
  }
  const body = [...buildSkin(), ...buildFins()]
  for (let slot = 0; slot < DOLPHINS; slot++) body.forEach((dot) => add(dot, slot))
  for (let i = 0; i < SPLASHES * DROPS; i++) add([0, 0, 0, 0, 3, 0, 0], i % SPLASHES)
  return data
}

let dots: Float32Array<ArrayBuffer> | undefined

/**
 * Gives the dots of every dolphin and every splash.
 * They are built once, on the first call.
 */
export const getDots = () => dots ??= buildDots()
