/** Every jump by name. */
export const JUMP_NAMES = ["leap", "duet", "side-by-side", "chase", "mother-and-calf", "pod", "skips"] as const

/** One kind of jump. */
export type JumpName = typeof JUMP_NAMES[number]

/** Everything you can change at any time. */
export interface DolphinsSettings {
  /** The jump that plays again and again. "mix" plays all of them in random order. Default: "skips". */
  jump: JumpName | "mix"
  /** Widest area of the jumps in pixels. The area is never wider than the anchor. Default: no limit. */
  maxWidth: number
  /** Highest place over the anchor in pixels. Default: the top of the container. */
  maxHeight: number
  /** Side of the anchor where a narrower area sits. Default: "center". */
  align: "left" | "center" | "right"
  /** Size of the dolphins. Default: 1.3. */
  size: number
  /** Height of the jumps. Default: 0.6. */
  height: number
  /** Length of the jumps. Default: 1. */
  distance: number
  /** Strength of the splashes, from 0 to 1. 0 turns all water off. Default: 0.1. */
  splash: number
  /** Speed of the film. 1 is slow motion at half of the real speed. Default: 0.35. */
  speed: number
  /** How much the dolphins fade into the page, from 0 to 1. They get a little clearer while they dissolve. Default: 0.8. */
  fade: number
  /** Amount of dots. 1 is about 20,000 dots, and 0.5 is half of them. Fewer dots are bigger. Default: 1. */
  dots: number
  /** Any CSS color of the dots. Default: the text color of the container. */
  color: string
  /** Runs when a jump starts. */
  onJump: (jump: JumpName) => void
}

/** Everything you can pass when you create the dolphins. */
export interface DolphinsOptions extends Partial<DolphinsSettings> {
  /** The element that holds the animation. The smoke can drift over all of it. It needs a CSS position, for example `relative`. */
  container: HTMLElement
  /** The element the dolphins jump out of. Its top edge is the water. */
  anchor: HTMLElement
}

/** The place where the dolphins jump. It is counted in pixels from the middle of the container, and up is positive. */
export interface Area {
  // Middle of the water.
  x: number
  // Height of the water.
  y: number
  // Half of the width.
  half: number
  // Highest place over the water.
  high: number
}
