/** Keeps a number between two others. */
export const clamp = (x: number, low = 0, high = 1) => Math.min(Math.max(x, low), high)

/** Goes from one number to another. The share is 0 at the first and 1 at the second. */
export const mix = (from: number, to: number, share: number) => from + (to - from) * share

/** Goes softly from 0 to 1 between two edges. */
export const smooth = (from: number, to: number, x: number) => {
  const share = clamp((x - from) / (to - from))
  return share * share * (3 - 2 * share)
}

/** Picks a random number between two others. */
export const some = (low: number, high: number) => mix(low, high, Math.random())
