<div align="center">

# 🐬 @callsy/dolphins

**Particle dolphins that jump out of any element on your page, and turn into smoke when you press Enter.**

Real physics. No dependencies. 11 kB.

[![npm](https://img.shields.io/npm/v/@callsy/dolphins?color=black&label=npm)](https://www.npmjs.com/package/@callsy/dolphins)
[![CI](https://github.com/CallsyAI/callsy-dolphins/actions/workflows/ci.yml/badge.svg)](https://github.com/CallsyAI/callsy-dolphins/actions/workflows/ci.yml)
[![types](https://img.shields.io/npm/types/@callsy/dolphins?color=black)](https://www.npmjs.com/package/@callsy/dolphins)
[![license](https://img.shields.io/github/license/CallsyAI/callsy-dolphins?color=black)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/hero-dark.webp">
  <img src="media/hero-light.webp" alt="Three dolphins jump out of a chat box, two more cross in the air, and they turn into smoke when the message is sent" width="100%">
</picture>

[Install](#install) · [Quick start](#quick-start) · [Jumps](#jumps) · [Area](#area) · [Options](#options) · [Methods](#methods) · [Recipes](#recipes)

</div>

## Why it looks alive

- 🌊 **Real physics.** In the air only gravity moves a dolphin, so it never hovers. The body swims along one curve, so the tail goes where the head went.
- 💦 **Real splashes.** Every drop is thrown once. After that only gravity and air move it.
- 📐 **Stays where you put it.** Pick an element, a width and a height. The jumps fit inside, and no dot leaves the area.
- 💨 **Dissolves on command.** One call turns the dolphins into smoke while they swim on, and tells you when to show the next screen.
- 🌗 **Light and dark.** The dots take the text color of your page, in any CSS color format.
- ⚛️ **Works everywhere.** Plain JavaScript or a React component. Typed, and safe to render on a server.

## Install

```bash
npm install @callsy/dolphins
```

## Quick start

The dolphins need two elements. The `container` holds the animation, and the `anchor` is what they jump out of.

### JavaScript

```html
<main style="position: relative">
  <form id="composer">...</form>
</main>
```

```js
import {Dolphins} from "@callsy/dolphins"

const dolphins = new Dolphins({
  container: document.querySelector("main"),
  anchor: document.querySelector("#composer"),
})
```

### React

```tsx
import {useRef, useState} from "react"
import {Dolphins} from "@callsy/dolphins/react"

export const Home = () => {
  const composer = useRef<HTMLFormElement>(null)
  const [isSending, setIsSending] = useState(false)

  return (
    <main style={{position: "relative"}}>
      <Dolphins anchor={composer} jump="pod" maxWidth={640} isDissolving={isSending}/>
      <form ref={composer} onSubmit={(event) => { event.preventDefault(); setIsSending(true) }}>...</form>
    </main>
  )
}
```

The component covers the nearest parent that has a CSS position. It never catches a click.

> [!TIP]
> Give the anchor a solid background and a position, for example `position: relative`. The dolphins then rise from behind it.

## Jumps

Every jump is a little different each time. Use `mix` to play all of them in random order.

<p align="center">
  <img src="media/leap.webp" alt="leap: one dolphin" width="49%">
  <img src="media/duet.webp" alt="duet: two dolphins cross in the air" width="49%">
  <img src="media/side-by-side.webp" alt="side-by-side: two dolphins fly next to each other" width="49%">
  <img src="media/chase.webp" alt="chase: one dolphin follows the other" width="49%">
  <img src="media/mother-and-calf.webp" alt="mother-and-calf: a big and a small dolphin" width="49%">
  <img src="media/pod.webp" alt="pod: three dolphins in a wave" width="49%">
  <img src="media/skips.webp" alt="skips: one dolphin skips over the water" width="49%">
</p>

## Area

The area sits on the top edge of the anchor. It is as wide as the anchor, until you make it smaller. A group that does not fit gets smaller as a whole, so the jump keeps its shape.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/area-dark.webp">
  <img src="media/area-light.webp" alt="The same jump in a full area, in a narrow area, and in a low area on the right" width="100%">
</picture>

## Options

All options work in both versions. Only `anchor` is required, and `container` too in plain JavaScript.

**Place**

- `container` - The element that holds the animation. The smoke can drift over all of it. It needs a CSS position. _JavaScript only._
- `anchor` - The element the dolphins jump out of. Its top edge is the water. In React this is a ref.
- `maxWidth` - Widest area in pixels. Default: the width of the anchor.
- `maxHeight` - Highest place over the anchor in pixels. Default: the top of the container.
- `align` - Side of the anchor where a narrower area sits: `"left"`, `"center"` or `"right"`. Default: `"center"`.

**Motion**

- `jump` - `"leap"`, `"duet"`, `"side-by-side"`, `"chase"`, `"mother-and-calf"`, `"pod"`, `"skips"` or `"mix"`. Default: `"skips"`.
- `height` - Height of the jumps. Default: `0.6`.
- `distance` - Length of the jumps. Default: `1`.
- `speed` - Speed of the film. `1` is slow motion at half of the real speed. Default: `0.35`.

**Look**

- `size` - Size of the dolphins. Default: `1.3`.
- `splash` - Strength of the splashes, from `0` to `1`. `0` turns all water off. Default: `0.1`.
- `fade` - How much the dolphins fade into the page, from `0` to `1`. They get a little clearer while they dissolve. Default: `0.8`.
- `dots` - Amount of dots. `1` is about 20,000 dots, and `0.5` is half of them. Fewer dots are bigger, so the dolphins stay whole. Default: `1`.
- `color` - Any CSS color. Default: the text color of the container.

**Events**

- `onJump(name)` - Runs when a jump starts.
- `isDissolving` - Turns the dolphins into smoke when it turns true, and brings them back when it turns false. _React only._
- `onDissolve()` - Runs when the smoke starts to rise. This is the moment to change the page. _React only._

> [!NOTE]
> The defaults are calm, so the dolphins stay in the background. For the look in the pictures above, use `fade: 0`, `height: 0.95`, `speed: 0.95` and `splash: 0.35`.

## Methods

```js
dolphins.set({jump: "duet", maxWidth: 480}) // Changes any option except the container.
dolphins.drip(120)                          // Throws up one drop, 120 pixels from the left side of the anchor.
dolphins.dissolve(() => showChat())         // Turns into smoke. The callback is the moment to change the page.
dolphins.reset()                            // Brings the dolphins back.
dolphins.destroy()                          // Removes the canvas. Smoke that still drifts finishes first.
```

The names of all jumps are exported as `JUMP_NAMES`.

## Recipes

**Dissolve into the next page**

```js
form.addEventListener("submit", (event) => {
  event.preventDefault()
  dolphins.dissolve(() => document.body.classList.add("chat"))
})
```

In React, the smoke drifts on over the next page, even when `<Dolphins>` was on the page before it.

```tsx
<Dolphins anchor={composer} isDissolving={isSending} onDissolve={() => navigate(`/chats/${id}`)}/>
```

**A drop for every typed letter**

```js
input.addEventListener("input", () => dolphins.drip(12 + input.value.length * 8))
```

**Only dolphins, no water**

```js
new Dolphins({container, anchor, splash: 0})
```

**A small dolphin in the corner of a card**

```js
new Dolphins({container: card, anchor: card.querySelector("footer"), jump: "leap", maxWidth: 200, maxHeight: 120, align: "right"})
```

## Good to know

- **Less motion.** A still picture shows when the system asks for reduced motion, and it goes away without the smoke. The callback still runs.
- **Speed.** Everything is about 20,000 dots, drawn with one shader on the graphics card. Use a lower `dots` for slow computers. It pauses while it is scrolled away, and stops completely when the smoke is gone.
- **Browsers.** It works in every browser with WebGL2. Without it nothing shows, and the callback of `dissolve` still runs.
- **Screen readers.** The canvas is hidden from them.
- **Servers.** You can import and render it on a server. The dolphins start in the browser.

## Playground

Clone the repository and try every option on a mock dashboard. The **Copy code** button gives you the options you picked.

```bash
npm install
npm run dev
```

<img src="media/playground.webp" alt="The playground with sliders for every option" width="100%">

## Contributing

Ideas for new jumps are very welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[ISC](LICENSE), made with 🐬 at [Callsy](https://callsy.ai).
