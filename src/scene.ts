import {planJumps, type Jump} from "./jumps.js"
import {some} from "./maths.js"
import {DOLPHINS, SEGMENTS, SPLASHES} from "./shape.js"
import type {Area, DolphinsSettings, JumpName} from "./types.js"

// Out pulls up a thin skirt of water, crown is pushed outwards, and column rises from the closing hole.
const KINDS = {out: 0, crown: 1, column: 2}
// Seconds until the last drop of a splash is gone.
const SPLASH_END = 3

/** A dolphin in the air or on its way. */
interface Jumper {
  jump: Jump
  t: number
  // Height of the nose and the tail over the water one step ago.
  last?: {nose: number, tail: number}
}

/** One throw of water. */
interface Splash {
  x: number
  z?: number
  // Meters a second.
  speed: number
  // Pixels in one meter.
  scale: number
  // Meters a second along the water.
  lean?: number
  // How many times the water is thrown.
  count?: number
  // Seconds the body needs to pass the water.
  passing?: number
  // Half width of the body in meters.
  radius?: number
}

/**
 * Holds the dolphins and the splashes, and moves them.
 * It knows nothing about the page or how things are drawn.
 */
export class Scene {
  // Seconds of the film.
  time = 20
  // The numbers below go to the graphics card. Every dolphin and every splash has its own slot in them.
  readonly mass = new Float32Array(DOLPHINS * 4)
  readonly roll = new Float32Array(DOLPHINS)
  readonly spine = new Float32Array(DOLPHINS * (SEGMENTS + 1) * 2)
  readonly plane = new Float32Array(DOLPHINS * 4)
  readonly move = new Float32Array(DOLPHINS * 4)
  readonly splashes = new Float32Array(SPLASHES * 4).fill(-1)
  readonly throws = new Float32Array(SPLASHES * 4)
  readonly flows = new Float32Array(SPLASHES * 4)
  // Strength of the splashes.
  splash = 0
  area: Area = {x: 0, y: 0, half: 0, high: 0}
  #jumpers: (Jumper | null)[] = Array(DOLPHINS).fill(null)
  #isLeaving = false
  #splashSlot = 0
  #way = -1

  /** Tells if no dolphin is jumping. */
  get isEmpty() {
    return this.#jumpers.every((jumper) => !jumper)
  }

  /**
   * Sends a group of dolphins up.
   * Dolphins that already jump are never cut short.
   * The answer is false when there is no room for them.
   */
  launch(name: JumpName, settings: Pick<DolphinsSettings, "size" | "height" | "distance">) {
    if (!this.area.half) return false
    this.#way *= -1
    const jumps = planJumps(name, {...settings, area: this.area, way: this.#way})
    const free = this.#jumpers.flatMap((jumper, slot) => jumper ? [] : [slot])
    if (free.length < jumps.length) return false
    jumps.forEach((jump, i) => { this.#jumpers[free[i]] = {jump: jump, t: jump.start} })
    return true
  }

  /** Keeps only the dolphins that are already out of the water. They stay after their jump, until the scene is cleared. */
  leave() {
    this.#isLeaving = true
    this.#jumpers = this.#jumpers.map((jumper) => jumper && (jumper.t > 0 || jumper.last && jumper.last.nose > 0) ? jumper : null)
  }

  /** Moves everything ahead. */
  step(seconds: number) {
    this.time += seconds
    for (let i = 3; i < SPLASHES * 4; i += 4) {
      if (this.splashes[i] >= 0) this.splashes[i] = this.splashes[i] > SPLASH_END ? -1 : this.splashes[i] + seconds
    }
    this.#jumpers.forEach((jumper, slot) => {
      if (!jumper) return this.move.set([0, 0, 0, 0], slot * 4)
      jumper.t += seconds
      this.#swim(jumper, slot)
      if (jumper.t > jumper.jump.end && !this.#isLeaving) this.#jumpers[slot] = null
    })
  }

  /** Shows a group of dolphins in the middle of the jump, without any splash. */
  freeze(name: JumpName, settings: Pick<DolphinsSettings, "size" | "height" | "distance">) {
    this.clear()
    if (this.launch(name, settings)) this.step(this.#jumpers[0]!.jump.end * .62)
  }

  /** Removes every dolphin and every splash. */
  clear() {
    this.#isLeaving = false
    this.#jumpers.fill(null)
    this.move.fill(0)
    this.splashes.fill(-1)
  }

  /** Throws water up from the surface. */
  addSplash(kind: keyof typeof KINDS, {x, z = 0, speed, scale, lean = 0, count = 1, passing = .1, radius = .05}: Splash) {
    const throwSpeed = speed * Math.sqrt(this.splash * 5)
    if (throwSpeed < .3) return
    for (let i = 0; i < count; i++) {
      this.splashes.set([x, this.area.y, z, 0], this.#splashSlot * 4)
      this.throws.set([scale, throwSpeed, KINDS[kind], lean], this.#splashSlot * 4)
      this.flows.set([passing, radius, some(0, 50), 0], this.#splashSlot * 4)
      this.#splashSlot = (this.#splashSlot + 1) % SPLASHES
    }
  }

  /** Puts one dolphin in its place, and makes water where it crosses the surface. */
  #swim(jumper: Jumper, slot: number) {
    const {jump, last} = jumper, {length, way, yaw, scale} = jump
    const now = jump.at(jumper.t), {spine} = now
    this.mass.set([now.x, this.area.y + now.y, now.z, length], slot * 4)
    this.roll[slot] = now.roll
    this.spine.set(spine.flat(), slot * (SEGMENTS + 1) * 2)
    this.plane.set([Math.cos(yaw) * way, Math.sin(yaw), jump.alpha, this.area.y], slot * 4)
    this.move.set([now.vx, now.vy, now.wet, 1 + Math.max(jumper.t - jump.air, 0)], slot * 4)

    const [noseAhead, noseUp] = spine[0], [tailAhead, tailUp] = spine[SEGMENTS]
    const nose = now.y + noseUp, tail = now.y + tailUp
    jumper.last = {nose: nose, tail: tail}
    if (!last) return
    const speed = jump.speed / scale * jump.splash
    const at = (ahead: number) => ({
      x: now.x + ahead * Math.cos(yaw) * way, z: now.z + ahead * Math.sin(yaw), scale: scale, lean: now.vx / scale * way, passing: length / jump.speed, radius: length * .088 / scale,
    })
    if (last.nose < 0 && nose >= 0) this.addSplash("out", {...at(noseAhead), speed: speed * .46, count: 2})
    if (last.nose > 0 && nose <= 0) this.addSplash("crown", {...at(noseAhead), speed: speed * .7, count: 3})
    if (last.tail > 0 && tail <= 0) this.addSplash("column", {...at(tailAhead), speed: speed * .62})
  }
}
