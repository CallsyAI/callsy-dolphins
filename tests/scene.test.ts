import {describe, expect, it} from "vitest"
import {Scene} from "../src/scene.js"

/** Starts one round of skips. The first dolphin leaves the water before the others. */
const getScene = () => {
  const scene = new Scene()
  scene.area = {x: 0, y: 0, half: 384, high: 400}
  scene.launch("skips", {size: 1.3, height: .6, distance: 1})
  return scene
}
// The last of the four numbers tells if a dolphin is jumping.
const countJumping = ({move}: Scene) => move.filter((value, i) => i % 4 === 3 && value > 0).length

describe("Scene", () => {
  it("lets only the dolphins in the air finish when they leave", () => {
    const scene = getScene()
    for (let i = 0; i < 40; i++) scene.step(.01)
    expect(countJumping(scene)).toBe(3)
    scene.leave()
    scene.step(.01)
    expect(countJumping(scene)).toBe(1)
    for (let i = 0; i < 300; i++) scene.step(.01)
    expect(countJumping(scene)).toBe(1)
  })

  it.each([[0, 0], [.1, 1]])("throws %s of the water up", (splash, count) => {
    const scene = getScene()
    scene.splash = splash
    scene.addSplash("column", {x: 0, speed: 1.3, scale: 90})
    // The last of the four numbers is the age of the splash.
    expect(scene.splashes.filter((value, i) => i % 4 === 3 && value >= 0)).toHaveLength(count)
  })

  it("starts fresh after it is cleared", () => {
    const scene = getScene()
    scene.leave()
    scene.clear()
    expect(scene.isEmpty).toBe(true)
    scene.launch("leap", {size: 1.3, height: .6, distance: 1})
    for (let i = 0; i < 300; i++) scene.step(.01)
    expect(scene.isEmpty).toBe(true)
  })
})
