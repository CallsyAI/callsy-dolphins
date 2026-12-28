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
    const onDissolve = vi.fn(), dolphins = new Dolphins(getOptions())
    dolphins.dissolve(onDissolve)
    expect(onDissolve).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(onDissolve).toHaveBeenCalledOnce()
  })

  it("forgets to change the page after a reset", () => {
    const onDissolve = vi.fn(), dolphins = new Dolphins(getOptions())
    dolphins.dissolve(onDissolve)
    dolphins.reset()
    vi.runAllTimers()
    expect(onDissolve).not.toHaveBeenCalled()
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
  it("dissolves, comes back and cleans up", () => {
    const root = createRoot(document.body), anchor = createRef<HTMLFormElement>(), onDissolve = vi.fn()
    const render = (isDissolving: boolean) => act(() => root.render(<main><DolphinsComponent anchor={anchor} maxWidth={400} isDissolving={isDissolving} onDissolve={onDissolve}/><form ref={anchor}/></main>))
    render(false)
    expect(document.querySelectorAll("canvas")).toHaveLength(1)
    render(true)
    vi.runAllTimers()
    expect(onDissolve).toHaveBeenCalledOnce()
    render(false)
    act(() => root.unmount())
    expect(document.querySelectorAll("canvas")).toHaveLength(0)
  })
})
