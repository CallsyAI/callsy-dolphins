import {some} from "./maths.js"
import {Painter} from "./painter.js"
import {Scene} from "./scene.js"
import {PULL} from "./shaders.js"
import {JUMP_NAMES, type DolphinsOptions, type DolphinsSettings, type JumpName} from "./types.js"

// Real seconds go twice as slow on the film.
const SLOW = .5
// Seconds until the first jump. The page gets a moment to settle.
const FIRST_WAIT = .9
// Seconds until the last dot of the explosion is gone.
const BURST_END = 1.6

const DEFAULTS: DolphinsSettings = {
  jump: "skips", maxWidth: Infinity, maxHeight: Infinity, align: "center",
  size: 1.3, height: .6, distance: 1, splash: .1, speed: .35, fade: .8,
  color: "", onJump: () => {},
}

/** Fills every setting that is missing or undefined with its default. */
const fillSettings = (settings: Partial<DolphinsSettings>): DolphinsSettings => {
  const given = Object.entries(settings).filter(([, value]) => value !== undefined)
  return {...DEFAULTS, ...Object.fromEntries(given)}
}

/** Reads the text color of an element as red, green and blue between 0 and 1. */
const readColor = (element: Element) => {
  const pen = document.createElement("canvas").getContext("2d")!
  pen.fillStyle = getComputedStyle(element).color
  pen.fillRect(0, 0, 1, 1)
  return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((part) => part / 255)
}

/**
 * Dolphins made of dots that jump out of an element and dive back in.
 * They stay inside the area over that element until they explode.
 * A still picture shows when the system asks for less motion.
 * Nothing shows when the browser has no WebGL2.
 */
export class Dolphins {
  readonly #container: HTMLElement
  readonly #canvas = document.createElement("canvas")
  readonly #scene = new Scene()
  readonly #painter?: Painter
  readonly #isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches
  readonly #listeners = new AbortController()
  readonly #sizes = new ResizeObserver(() => this.#apply())
  // Most pages switch their theme with an attribute of the root element.
  readonly #theme = new MutationObserver(() => this.#apply())
  #anchor: HTMLElement
  #settings: DolphinsSettings
  // Seconds since the explosion started, or 0.
  #burst = 0
  // Seconds until the next jump.
  #wait = FIRST_WAIT
  // Jumps that are left in this round of the mix.
  #queue: JumpName[] = []
  #lastJump?: JumpName
  // Place of the pointer and its strength.
  #pointer = [0, 0, 0]
  #isOver = false
  // Pixels from the middle of the container to the left side of the anchor.
  #left = 0
  #frameId = 0
  #lastFrame = 0
  #timer?: ReturnType<typeof setTimeout>

  constructor({container, anchor, ...settings}: DolphinsOptions) {
    this.#container = container
    this.#anchor = anchor
    this.#settings = fillSettings(settings)
    this.#canvas.setAttribute("aria-hidden", "true")
    Object.assign(this.#canvas.style, {position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", transition: "opacity .4s"})
    container.prepend(this.#canvas)
    const gl = this.#canvas.getContext("webgl2", {antialias: false})
    if (!gl) return
    this.#painter = new Painter(gl)
    this.#watch()
    this.#apply()
    this.#start()
  }

  /**
   * Changes any setting or the anchor.
   * A new jump starts at once, and a new area starts empty.
   * The other settings shape the next jump.
   * A setting goes back to its default when you pass undefined.
   */
  set({anchor = this.#anchor, ...changes}: Partial<DolphinsSettings> & {anchor?: HTMLElement}) {
    const old = this.#settings, settings = fillSettings({...old, ...changes}), {jump} = settings
    if (anchor === this.#anchor && Object.entries(settings).every(([key, value]) => old[key as keyof DolphinsSettings] === value)) return
    this.#settings = settings
    if (!this.#painter) return
    this.#sizes.unobserve(this.#anchor)
    this.#sizes.observe(anchor)
    this.#anchor = anchor
    this.#apply()
    if (jump !== old.jump && jump !== "mix" && !this.#isCalm && !this.#burst) this.#launch(jump)
  }

  /** Throws up one small drop. The place is counted in pixels from the left side of the anchor. */
  drip(x: number) {
    if (this.#isCalm || this.#burst) return
    this.#scene.addSplash("column", {x: this.#left + x, speed: 1.3, scale: 90})
  }

  /**
   * Pulls everything together and explodes it over the whole container.
   * The callback runs when the dots start to fly out. This is the moment to change the page.
   * The animation stops when the last dot is gone.
   */
  explode(onBurst: () => void = () => {}) {
    const isSeen = this.#painter && !this.#isCalm
    this.#burst = .001
    this.#isOver = false
    this.#canvas.style.opacity = isSeen ? "1" : "0"
    clearTimeout(this.#timer)
    this.#timer = setTimeout(onBurst, isSeen ? PULL * 1000 : 0)
  }

  /** Brings the dolphins back after an explosion. */
  reset() {
    clearTimeout(this.#timer)
    this.#burst = 0
    this.#wait = FIRST_WAIT
    this.#scene.clear()
    if (!this.#painter) return
    this.#apply()
    this.#start()
  }

  /** Stops the animation and removes the canvas. */
  destroy() {
    clearTimeout(this.#timer)
    cancelAnimationFrame(this.#frameId)
    this.#listeners.abort()
    this.#sizes.disconnect()
    this.#theme.disconnect()
    this.#painter?.destroy()
    this.#canvas.remove()
  }

  /** Follows the size, the colors and the pointer. */
  #watch() {
    const {signal} = this.#listeners
    this.#sizes.observe(this.#container)
    this.#sizes.observe(this.#anchor)
    this.#theme.observe(document.documentElement, {attributes: true})
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => this.#apply(), {signal: signal})

    addEventListener("pointermove", ({clientX, clientY}) => {
      const box = this.#canvas.getBoundingClientRect(), x = clientX - box.left - box.width / 2, y = box.height / 2 - (clientY - box.top)
      this.#isOver = !this.#burst && Math.abs(x) < box.width / 2 && Math.abs(y) < box.height / 2
      if (this.#isOver) this.#pointer.splice(0, 2, x, y)
    }, {signal: signal, passive: true})
    // The pointer left the page, or the finger went up.
    addEventListener("pointerout", ({relatedTarget}) => { if (!relatedTarget) this.#isOver = false }, {signal: signal})

    // The browser can take the graphics card away, for example when the computer sleeps.
    this.#canvas.addEventListener("webglcontextlost", (event) => event.preventDefault(), {signal: signal})
    this.#canvas.addEventListener("webglcontextrestored", () => {
      this.#painter!.setup()
      this.#apply()
    }, {signal: signal})
  }

  /** Puts the settings, the size and the color of the page to use. */
  #apply() {
    const {splash, fade, color, jump} = this.#settings
    this.#scene.splash = splash
    this.#canvas.style.color = color
    if (!this.#burst) this.#canvas.style.opacity = String(1 - fade)
    this.#painter!.setInk(readColor(this.#canvas))
    this.#measure()
    if (this.#isCalm && !this.#burst) this.#scene.freeze(jump === "mix" ? "leap" : jump, this.#settings)
    this.#draw()
  }

  /** Finds the area of the jumps on the page. It stays the same during the explosion. */
  #measure() {
    const {maxWidth, maxHeight, align} = this.#settings
    const box = this.#container.getBoundingClientRect(), edge = this.#anchor.getBoundingClientRect()
    this.#painter!.resize(box.width, box.height)
    if (this.#burst) return
    const half = Math.min(edge.width, maxWidth) / 2, top = edge.top - box.top
    const middle = {left: edge.left + half, center: edge.left + edge.width / 2, right: edge.right - half}[align]
    this.#left = edge.left - box.left - box.width / 2
    const old = this.#scene.area, area = {x: middle - box.left - box.width / 2, y: box.height / 2 - top, half: half, high: Math.min(top, maxHeight)}
    // Dolphins that started in another area would be cut off at the new sides.
    if (area.x !== old.x || area.half !== old.half || area.high === maxHeight && area.high !== old.high) this.#scene.clear()
    this.#scene.area = area
  }

  /** Sends the next dolphins up. */
  #launch(name: JumpName) {
    if (!this.#scene.launch(name, this.#settings)) return
    this.#lastJump = name
    this.#settings.onJump(name)
  }

  /** Picks the next jump. The mix never plays the same jump twice in a row. */
  #pickNext() {
    const {jump} = this.#settings
    if (jump !== "mix") return jump
    if (!this.#queue.length) this.#queue = JUMP_NAMES.filter((name) => name !== this.#lastJump).sort(() => Math.random() - .5)
    return this.#queue.pop()!
  }

  /** Draws one picture. */
  #draw() {
    this.#painter!.draw(this.#scene, this.#burst, this.#pointer)
  }

  /** Starts the animation, if it is not running yet. */
  #start() {
    if (this.#isCalm || this.#frameId) return
    this.#lastFrame = performance.now()
    this.#frameId = requestAnimationFrame(this.#frame)
  }

  /** Moves everything ahead by one frame and draws it. */
  #frame = (now: number) => {
    const seconds = Math.min((now - this.#lastFrame) / 1000, .05), scene = this.#scene
    this.#lastFrame = now
    this.#pointer[2] += (Number(this.#isOver) - this.#pointer[2]) * Math.min(seconds * 6, 1)
    if (this.#burst) {
      // The dolphins freeze in the air when everything pulls in.
      this.#burst += seconds
    } else {
      scene.step(seconds * SLOW * this.#settings.speed)
      if (scene.isEmpty) this.#wait -= seconds
      if (this.#wait < 0) {
        // The anchor may have moved since the last jump.
        this.#measure()
        this.#launch(this.#pickNext())
        this.#wait = some(.35, .9)
      }
    }
    if (this.#burst > BURST_END) {
      this.#frameId = 0
      return this.#painter!.clear()
    }
    this.#draw()
    this.#frameId = requestAnimationFrame(this.#frame)
  }
}
