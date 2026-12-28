import {createRef} from "react"
import {renderToString} from "react-dom/server"
import {expect, it} from "vitest"
import {Dolphins} from "../src/react.js"

it("renders on a server", () => {
  expect(renderToString(<Dolphins anchor={createRef()}/>)).toContain("aria-hidden")
})
