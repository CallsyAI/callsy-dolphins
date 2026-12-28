// @vitest-environment happy-dom
import {act, createRef} from "react"
import {createRoot} from "react-dom/client"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"
import {Dolphins} from "../src/index.js"
import {Dolphins as DolphinsComponent} from "../src/react.js"

// There is no graphics card here, so these tests cover a browser without WebGL2.
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  document.body.innerHTML = `<main><form></form></main>`
})
afterEach(() => { vi.useRealTimers() })

const getOptions = () => ({container: document.querySelector("main")!, anchor: document.querySelector("form")!})

describe("Dolphins", () => {
  it("still tells when to change the page", () => {
    const onBurst = vi.fn(), dolphins = new Dolphins(getOptions())
    dolphins.explode(onBurst)
    expect(onBurst).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(onBurst).toHaveBeenCalledOnce()
  })

  it("forgets the explosion after a reset", () => {
    const onBurst = vi.fn(), dolphins = new Dolphins(getOptions())
    dolphins.explode(onBurst)
    dolphins.reset()
    vi.runAllTimers()
    expect(onBurst).not.toHaveBeenCalled()
  })

  it("leaves nothing behind", () => {
    const dolphins = new Dolphins(getOptions())
    expect(document.querySelectorAll("canvas")).toHaveLength(1)
    dolphins.set({size: 1})
    dolphins.drip(20)
    dolphins.destroy()
    expect(document.querySelectorAll("canvas")).toHaveLength(0)
  })
})

describe("Dolphins for React", () => {
  it("explodes, comes back and cleans up", () => {
    const root = createRoot(document.body), anchor = createRef<HTMLFormElement>(), onBurst = vi.fn()
    const render = (isExploding: boolean) => act(() => root.render(<main><DolphinsComponent anchor={anchor} maxWidth={400} isExploding={isExploding} onBurst={onBurst}/><form ref={anchor}/></main>))
    render(false)
    expect(document.querySelectorAll("canvas")).toHaveLength(1)
    render(true)
    vi.runAllTimers()
    expect(onBurst).toHaveBeenCalledOnce()
    render(false)
    act(() => root.unmount())
    expect(document.querySelectorAll("canvas")).toHaveLength(0)
  })
})
