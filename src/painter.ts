import type {Scene} from "./scene.js"
import {buildDots, DOT_SIZE} from "./shape.js"
import {FRAGMENT_SHADER, VERTEX_SHADER} from "./shaders.js"

/** Draws the scene on a canvas with the graphics card. */
export class Painter {
  readonly #gl: WebGL2RenderingContext
  #places: Record<string, WebGLUniformLocation | null> = {}
  #amount = 0
  #count = 0

  constructor(gl: WebGL2RenderingContext) {
    this.#gl = gl
    this.setup()
  }

  /**
   * Sends the shaders to the graphics card.
   * Call it again after the browser took the graphics card away and gave it back. The dots have to be set again too.
   */
  setup() {
    const gl = this.#gl, program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`The dolphins could not be drawn. ${gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)).join(" ")}`)
    }
    gl.useProgram(program)
    this.#places = {}
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < count; i++) {
      const {name} = gl.getActiveUniform(program, i)!
      this.#places[name.replace("[0]", "")] = gl.getUniformLocation(program, name)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    this.#amount = 0
    for (let i = 0; i < DOT_SIZE / 4; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, DOT_SIZE * 4, i * 16)
    }
    gl.enable(gl.BLEND)
  }

  /** Fits the picture to the size of the canvas in CSS pixels. */
  resize(width: number, height: number) {
    const gl = this.#gl, {canvas} = gl, sharp = Math.min(devicePixelRatio, 2)
    const wide = Math.round(width * sharp), tall = Math.round(height * sharp)
    // A new size clears the canvas, even when the numbers are the same.
    if (canvas.width !== wide) canvas.width = wide
    if (canvas.height !== tall) canvas.height = tall
    gl.viewport(0, 0, wide, tall)
    gl.uniform2f(this.#places.uRes, width, height)
    gl.uniform1f(this.#places.uDpr, sharp)
  }

  /** Sets how many dots there are. Fewer dots are bigger, so the dolphins stay whole. */
  setDots(amount: number) {
    if (amount === this.#amount) return
    const gl = this.#gl, dots = buildDots(amount)
    this.#amount = amount
    this.#count = dots.length / DOT_SIZE
    gl.bufferData(gl.ARRAY_BUFFER, dots, gl.STATIC_DRAW)
    gl.uniform1f(this.#places.uDotSize, amount ** -.4)
  }

  /** Sets the color of the dots. Every part is between 0 and 1. */
  setInk([red, green, blue]: number[]) {
    const gl = this.#gl, isLight = red * .21 + green * .72 + blue * .07 > .5
    gl.uniform3f(this.#places.uInk, red, green, blue)
    gl.uniform1f(this.#places.uDark, isLight ? 1 : 0)
    // Light dots add up on a dark page, and dark dots cover a light page.
    gl.blendFunc(gl.ONE, isLight ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
  }

  /**
   * Draws one picture.
   * Gone is the seconds since the dolphins started to dissolve, or 0.
   * Film is the seconds of the film in one real second.
   * The pointer is its place and its strength from 0 to 1.
   */
  draw(scene: Scene, {gone, film, pointer}: {gone: number, film: number, pointer: number[]}) {
    const gl = this.#gl, places = this.#places, {area} = scene
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(places.uTime, scene.time)
    gl.uniform1f(places.uGone, gone)
    gl.uniform1f(places.uFilm, film)
    gl.uniform1f(places.uWater, scene.splash)
    gl.uniform3fv(places.uPointer, pointer)
    gl.uniform4f(places.uArea, area.x, area.y, area.half, area.high)
    gl.uniform4fv(places.uMass, scene.mass)
    gl.uniform1fv(places.uRoll, scene.roll)
    gl.uniform2fv(places.uSpine, scene.spine)
    gl.uniform4fv(places.uPlane, scene.plane)
    gl.uniform4fv(places.uMove, scene.move)
    gl.uniform4fv(places.uSplash, scene.splashes)
    gl.uniform4fv(places.uThrow, scene.throws)
    gl.uniform4fv(places.uFlow, scene.flows)
    gl.drawArrays(gl.POINTS, 0, this.#count)
  }

  /** Clears the picture. */
  clear() {
    this.#gl.clear(this.#gl.COLOR_BUFFER_BIT)
  }

  /** Gives the graphics card back to the browser. */
  destroy() {
    this.#gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}
