import {clamp, mix, smooth, some} from "./maths.js"
import {METERS, SEGMENTS, WEIGHTS} from "./shape.js"
import type {Area, DolphinsSettings, JumpName} from "./types.js"

const GRAVITY = 9.81
// Where the center of mass sits between the nose at 0 and the tail at 1.
const MASS = .42
// Free room at each side of a jump, as a share of the body. The splashes land there.
const ROOM = .2

type Point = [ahead: number, up: number]

/** One dolphin at one moment. */
interface Pose {
  // Center of mass. Up is counted from the water.
  x: number
  y: number
  z: number
  // Points from nose to tail, counted from the center of mass.
  spine: Point[]
  roll: number
  // Speed ahead and up in pixels a second.
  vx: number
  vy: number
  // How much water is still on the skin.
  wet: number
}

/** One planned jump of one dolphin. */
export interface Jump {
  length: number
  // 1 to the right and -1 to the left.
  way: number
  yaw: number
  splash: number
  alpha: number
  // Pixels in one meter.
  scale: number
  speed: number
  // Seconds when the jump starts and ends. The dolphin leaves the water at 0.
  start: number
  end: number
  // Seconds in the air.
  air: number
  at: (t: number) => Pose
}

/** One leap in pixels, before its curve is known. */
interface Leap {
  length: number
  height: number
  distance: number
  x: number
  z: number
  way: number
  yaw?: number
  delay?: number
  splash?: number
  alpha?: number
  roll?: [number, number]
}

/** One leap as shares of the usual size, height and distance. */
interface LeapPlan extends Omit<Leap, "length" | "height" | "distance" | "z"> {
  share?: number
  tall?: number
  far?: number
  z?: number
}

/** What a group needs to plan its leaps. */
interface Tools {
  area: Area
  leap: (plan: LeapPlan) => Leap
  // Pixels that a leap covers.
  reach: (far: number) => number
  // A random place where a leap still fits.
  spot: (far: number) => number
}

/**
 * Plans one jump under real gravity.
 * Height and distance set the launch speed and angle.
 * The whole body swims along one curve.
 */
const createJump = ({length, height, distance, x, z, way, yaw = .2, delay = 0, splash = 1, alpha = 1, roll = [-.6, .5]}: Leap): Jump => {
  const scale = length / METERS, gravity = GRAVITY * scale
  const up = Math.sqrt(2 * gravity * height), air = 2 * up / gravity, ahead = distance / air
  const speed = Math.hypot(up, ahead), count = 160
  const path: Point[] = Array.from({length: count + 1}, (_, i) => {
    const t = i / count * air
    return [ahead * t - distance / 2, up * t - gravity * t * t / 2]
  })
  const lengths = [0]
  for (let i = 1; i <= count; i++) lengths.push(lengths[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))

  // Under the water the curve goes on in a straight line.
  const lengthAt = (t: number) => {
    const i = clamp(Math.floor(t / air * count), 0, count - 1)
    return mix(lengths[i], lengths[i + 1], t / air * count - i)
  }
  const pointAt = (value: number): Point => {
    let low = 0, high = count - 1
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (lengths[middle] <= value) low = middle
      else high = middle - 1
    }
    const f = (value - lengths[low]) / (lengths[low + 1] - lengths[low])
    return [mix(path[low][0], path[low + 1][0], f), mix(path[low][1], path[low + 1][1], f)]
  }

  const phase = some(0, 6.28)
  return {
    length: length, way: way, yaw: yaw, splash: splash, alpha: alpha, scale: scale, speed: speed, air: air,
    start: -(MASS * length + 24) / speed - delay, end: air + ((1 - MASS) * length + 40) / speed,
    at: (t: number) => {
      const middle = lengthAt(t), [ahead0, up0] = pointAt(middle), held = clamp(t / air)
      const angles = followCurve((along) => pointAt(middle + (MASS - along) * length))
      return {
        x: x + ahead0 * Math.cos(yaw) * way, y: up0, z: z + ahead0 * Math.sin(yaw),
        spine: layBody(angles, length, t * 8 + phase, mix(.05, .026, smooth(0, .15, held) * smooth(1, .9, held))),
        roll: mix(roll[0], roll[1], held) * way,
        vx: ahead, vy: up - gravity * clamp(t, 0, air), wet: t < 0 ? 1 : 1 - .75 * held,
      }
    },
  }
}

/**
 * Reads the angle of every part of the spine from the curve.
 * The tail goes where the head went.
 * A tight curve bends the spine less, because it is stiff.
 */
const followCurve = (pointOn: (along: number) => Point) => {
  const points = Array.from({length: SEGMENTS + 1}, (_, j) => pointOn(j / SEGMENTS))
  const angles: number[] = []
  for (let i = 0; i < SEGMENTS; i++) {
    let angle = Math.atan2(points[i][1] - points[i + 1][1], points[i][0] - points[i + 1][0])
    if (i && angle - angles[i - 1] > Math.PI) angle -= 2 * Math.PI
    if (i && angle - angles[i - 1] < -Math.PI) angle += 2 * Math.PI
    angles.push(angle)
  }
  // Neighbours share a bend, so the back never folds at one point.
  for (let pass = 0; pass < 10; pass++) {
    const old = [...angles]
    for (let i = 1; i < SEGMENTS - 1; i++) angles[i] = (old[i - 1] + 2 * old[i] + old[i + 1]) / 4
  }
  const average = angles.reduce((sum, angle, i) => sum + angle * WEIGHTS[i], 0)
  const give = 1 / (1.05 + Math.abs(angles[0] - angles[SEGMENTS - 1]) * .2)
  return angles.map((angle) => average + (angle - average) * give)
}

/**
 * Lays out the points of the spine.
 * The center of mass stays on the curve.
 * The tail beats gently up and down.
 */
const layBody = (angles: number[], length: number, beat: number, stroke: number): Point[] => {
  const step = length / SEGMENTS
  const points: Point[] = [[0, 0]], middle = [0, 0]
  let x = 0, y = 0
  angles.forEach((angle, i) => {
    const dx = -Math.cos(angle) * step, dy = -Math.sin(angle) * step
    middle[0] += (x + dx / 2) * WEIGHTS[i]
    middle[1] += (y + dy / 2) * WEIGHTS[i]
    points.push([x += dx, y += dy])
  })
  return points.map(([px, py], j) => {
    const s = j / SEGMENTS, a = angles[Math.min(j, SEGMENTS - 1)]
    const lift = Math.sin(beat - s * 5) * stroke * s * s * length
    return [px - middle[0] - Math.sin(a) * lift, py - middle[1] + Math.cos(a) * lift]
  })
}

/**
 * Every group of leaps by name.
 * The random numbers make each one a little different.
 */
const GROUPS: Record<JumpName, (tools: Tools, way: number) => Leap[]> = {
  "leap": ({leap, spot}, way) => {
    const far = some(.8, 1.2)
    return [leap({share: some(.82, 1.08), tall: some(.8, 1.3), far: far, x: spot(far), way: way, yaw: some(-.3, .3), roll: [some(-.75, -.4), some(.3, .65)]})]
  },
  // Two cross in the air.
  "duet": ({area, leap}, way) => {
    const high = some(1.15, 1.35), low = some(.75, .9)
    return [-1, 1].map((other) => leap({
      share: some(.76, .86), tall: other > 0 ? high : low, far: some(1, 1.15), x: area.x, z: other * 30, way: way * other, yaw: .1, delay: some(0, .14), splash: 1.05,
    }))
  },
  // Two fly next to each other, almost as one.
  "side-by-side": ({leap, spot}, way) => {
    const far = some(.95, 1.15), x = spot(far), tall = some(.95, 1.2)
    return [-1, 1].map((other) => leap({
      share: .84, tall: tall * (other > 0 ? 1 : 1.12), far: far, x: x - other * way * 34, z: other * 70, way: way, yaw: .12, alpha: other > 0 ? 1 : .7, delay: other > 0 ? 0 : some(.03, .09), roll: [-.5, some(.3, .5)],
    }))
  },
  // One follows the other out of the same hole.
  "chase": ({leap, spot}, way) => {
    const far = some(.9, 1.1), x = spot(far), tall = some(.95, 1.2)
    return [0, 1].map((turn) => leap({
      share: turn ? .76 : .88, tall: tall * (turn ? .88 : 1), far: far * (turn ? .94 : 1), x: x, way: way, yaw: .08, delay: turn * some(.42, .58), roll: [some(-.65, -.45), some(.35, .55)],
    }))
  },
  // The calf stays close and jumps a little lower.
  "mother-and-calf": ({leap, spot}, way) => {
    const far = some(.95, 1.1), x = spot(far)
    return [
      leap({share: 1, tall: some(1.05, 1.2), far: far, x: x, z: -50, way: way, yaw: .1}),
      leap({share: .56, tall: some(.68, .8), far: far * .8, x: x - way * 14, z: 60, way: way, yaw: .1, delay: some(.1, .2), splash: .75}),
    ]
  },
  // Three in a loose wave.
  "pod": ({area, leap}, way) => {
    const far = some(.8, .92)
    return [0, 1, 2].map((turn) => leap({
      share: [.72, .8, .68][turn] * some(.95, 1.05), tall: some(.8, 1.2), far: far * some(.94, 1.06), x: area.x + (turn - 1) * way * area.half * -.3, z: [-90, 0, 80][turn], way: way, yaw: some(0, .15), alpha: [.62, .82, 1][turn], delay: turn * some(.18, .32), roll: [some(-.7, -.4), some(.3, .6)],
    }))
  },
  // One dolphin skips over the water, again and again.
  "skips": ({area, leap, reach}, way) => {
    const far = .62
    const skip = leap({share: some(.66, .76), tall: some(.58, .7), far: far, x: area.x, way: way, yaw: .05, splash: .85, roll: [-.4, .35]})
    // The next skip starts when the last one is fully under the water.
    const air = 2 * Math.sqrt(2 * skip.height / (GRAVITY * skip.length / METERS))
    return [0, 1, 2].map((turn) => ({...skip, x: area.x + (turn - 1) * reach(far) * 1.22 * way, delay: turn * (air + .34)}))
  },
}

/**
 * Fits a group of leaps into the area.
 * A group that is too wide gets smaller as a whole.
 * A group that sticks out at one side moves inside.
 */
const fitGroup = (leaps: Leap[], {x, half}: Area) => {
  const room = ({length, distance}: Leap) => Math.max(length, distance) / 2 + length * ROOM
  const left = Math.min(...leaps.map((leap) => leap.x - room(leap))) - x
  const right = Math.max(...leaps.map((leap) => leap.x + room(leap))) - x
  const share = Math.min(1, 2 * half / (right - left))
  const shift = Math.max(-half - left * share, 0) + Math.min(half - right * share, 0)
  return leaps.map((leap) => ({
    ...leap, x: x + (leap.x - x) * share + shift, z: leap.z * share, length: leap.length * share, height: leap.height * share, distance: leap.distance * share,
  }))
}

/**
 * Plans one group of jumps inside the area.
 * The way is 1 to the right and -1 to the left.
 */
export const planJumps = (name: JumpName, {area, size, height, distance, way}: Pick<DolphinsSettings, "size" | "height" | "distance"> & {area: Area, way: number}) => {
  const reach = (far: number) => area.half * 1.3 * far * distance
  const spot = (far: number) => area.x + some(-1, 1) * Math.max(area.half - reach(far) / 2, 0)
  const leap = ({share = 1, tall = 1, far = 1, z = 0, ...plan}: LeapPlan): Leap => {
    const length = Math.min(area.half * .67, 252) * size * share, wanted = Math.min(area.half * .57, 220) * tall * height
    // The height never gets too steep for the distance, and the back stays under the highest place.
    const highest = Math.max(Math.min(reach(far) / 2, area.high - length * .15), length * .05)
    return {...plan, length: length, height: Math.min(wanted, highest), distance: reach(far), z: z}
  }
  return fitGroup(GROUPS[name]({area: area, leap: leap, reach: reach, spot: spot}, way), area).map(createJump)
}
