import {Dolphins, JUMP_NAMES, type DolphinsSettings} from "../src/index.js"

const $ = <Type extends HTMLElement>(id: string) => document.getElementById(id) as Type
const form = $<HTMLFormElement>("form"), text = $<HTMLTextAreaElement>("text")
const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches

// A mock of a dashboard.
const MENU = [
  ["Dashboard", "M3 11l9-8 9 8v10H3z"],
  ["Channels", "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"],
  ["Contacts", "M16 21v-2a4 4 0 0 0-8 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8"],
  ["Agents", "M5 9h14v10H5zM12 9V5M9 14h.01M15 14h.01"],
  ["Workflows", "M4 4h6v6H4zM14 14h6v6h-6zM10 7h7v7"],
  ["Settings", "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"],
]
const IDEAS = ["How did my calls go today?", "Who should I call back?", "Draft a follow-up message"]
const REPLY = "This is a playground, so there is no real answer here.\n\nThe dolphins are gone, the animation has stopped, and only a clean chat is left. Press New chat to bring them back."
const hour = new Date().getHours()
document.querySelector("aside")!.insertAdjacentHTML("beforeend", MENU.map(([name, path]) => `<span><svg viewBox="0 0 24 24"><path d="${path}"/></svg>${name}</span>`).join(""))
$("ideas").innerHTML = IDEAS.map((idea) => `<button type="button">${idea}</button>`).join("")
$("title").textContent = hour < 5 || hour >= 18 ? "Good evening" : hour < 12 ? "Good morning" : "Good afternoon"

// Every slider has a key, a name, a lowest, a highest and a first value.
type SliderKey = "maxWidth" | "maxHeight" | "size" | "height" | "distance" | "splash" | "speed" | "fade" | "dots"
const SLIDERS: [SliderKey, string, number, number, number][] = [
  ["maxWidth", "Max width", 200, 768, 768], ["maxHeight", "Max height", 60, 500, 500],
  ["size", "Size", .6, 1.5, 1.3], ["height", "Height", .3, 1.4, .6], ["distance", "Distance", .4, 1.4, 1], ["splash", "Splash", 0, 1, .1], ["speed", "Speed", .2, 2, .35], ["fade", "Fade", 0, .9, .8], ["dots", "Dots", .1, 4, 1],
]
const getFirst = () => ({jump: "skips", align: "center", ...Object.fromEntries(SLIDERS.map(([key, , , , value]) => [key, value]))}) as Omit<DolphinsSettings, "color" | "onJump">
let settings = getFirst()

const getLabel = (name: string) => (name[0].toUpperCase() + name.slice(1)).replaceAll("-", " ")
$("scenes").innerHTML = ["mix", ...JUMP_NAMES].map((name) => `<label id="chip-${name}"><input type="radio" name="jump" value="${name}"${name === settings.jump ? " checked" : ""}><span>${getLabel(name)}</span></label>`).join("")
$("sliders").innerHTML = SLIDERS.map(([key, name, low, high]) => `<label for="${key}">${name}<output id="${key}-value"></output><input type="range" id="${key}" min="${low}" max="${high}" step="${high > 9 ? 4 : .05}"></label>`).join("")
$("tune").hidden = innerWidth < 1240

const markJump = (name?: string) => JUMP_NAMES.forEach((other) => $(`chip-${other}`).classList.toggle("on", settings.jump === "mix" && other === name))
const dolphins = new Dolphins({...settings, container: $("main"), anchor: form, onJump: markJump})

const showSettings = () => {
  SLIDERS.forEach(([key, , , high]) => {
    $<HTMLInputElement>(key).value = String(settings[key])
    $(`${key}-value`).textContent = high > 9 ? `${settings[key]}px` : `${Math.round(settings[key] * 100)}%`
  })
  $<HTMLSelectElement>("align").value = settings.align
}
const change = (changes: Partial<typeof settings>) => {
  settings = {...settings, ...changes}
  dolphins.set(changes)
  showSettings()
}
showSettings()

$("toggle").addEventListener("click", () => { $("tune").hidden = !$("tune").hidden })
$("sliders").addEventListener("input", ({target}) => {
  const {id, value} = target as HTMLInputElement
  change({[id]: Number(value)})
})
$("align").addEventListener("change", ({target}) => change({align: (target as HTMLSelectElement).value as DolphinsSettings["align"]}))
$("defaults").addEventListener("click", () => change({...getFirst(), jump: settings.jump}))
$("scenes").addEventListener("change", ({target}) => {
  const input = target as HTMLInputElement
  input.parentElement!.scrollIntoView({block: "nearest", inline: "center"})
  if (isChat()) openHome()
  change({jump: input.value as DolphinsSettings["jump"]})
  markJump()
})
$("copy").addEventListener("click", async () => {
  const code = `new Dolphins(${JSON.stringify(settings, null, 2).replace("{", "{\n  container: container,\n  anchor: anchor,").replace(/"(\w+)":/g, "$1:")})`
  const isCopied = await navigator.clipboard.writeText(code).then(() => true, () => false)
  $("copy").textContent = isCopied ? "Copied" : "Could not copy"
  setTimeout(() => { $("copy").textContent = "Copy code" }, 1400)
})

// Chat.
let timers: number[] = []
const later = (run: () => void, ms: number) => timers.push(window.setTimeout(run, ms))
const isChat = () => document.body.classList.contains("chat")

const addLine = (words: string, name: string) => {
  const line = document.createElement("p")
  line.className = name
  line.textContent = words
  $("talk").append(line)
  if (!isCalm) line.animate([{opacity: 0, transform: "translateY(14px)"}, {opacity: 1, transform: "none"}], {duration: 450, easing: "ease-out"})
  line.scrollIntoView({block: "nearest"})
  return line
}

const say = (words: string) => {
  addLine(words, "mine")
  later(() => {
    const line = addLine("Thinking...", "wait")
    later(() => {
      line.className = ""
      line.textContent = ""
      REPLY.split(/(?<= )/).forEach((word, i) => later(() => { line.textContent += word }, i * 32))
    }, 900)
  }, 500)
}

// Slides the message bar from where it was to where it is now.
const moveBar = (update: () => void) => {
  const before = form.getBoundingClientRect().top
  update()
  const shift = before - form.getBoundingClientRect().top
  if (!isCalm) form.animate([{transform: `translateY(${shift}px)`}, {transform: "none"}], {duration: 850, easing: "cubic-bezier(.2,.8,.2,1)"})
}

const send = (words: string) => {
  if (!words.trim()) return
  text.value = ""
  $<HTMLButtonElement>("send").disabled = true
  if (isChat()) return say(words)
  document.body.classList.add("leaving")
  dolphins.dissolve(() => {
    moveBar(() => document.body.classList.replace("leaving", "chat"))
    say(words)
  })
}

const openHome = () => {
  timers.forEach(clearTimeout)
  timers = []
  $("talk").textContent = ""
  // The dolphins find the bar before it starts to slide.
  moveBar(() => {
    document.body.classList.remove("chat", "leaving")
    dolphins.reset()
  })
  if (matchMedia("(hover: hover)").matches) text.focus({preventScroll: true})
}

form.addEventListener("submit", (event) => {
  event.preventDefault()
  send(text.value)
})
text.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey || event.isComposing) return
  event.preventDefault()
  send(text.value)
})
const pen = document.createElement("canvas").getContext("2d")!
text.addEventListener("input", () => {
  $<HTMLButtonElement>("send").disabled = !text.value.trim()
  // A drop jumps off the bar over the typed letter.
  pen.font = "16px Inter, system-ui, sans-serif"
  dolphins.drip(Math.min(pen.measureText(text.value.split("\n").pop()!).width + 19, form.clientWidth - 24))
})
$("ideas").addEventListener("click", ({target}) => {
  if (target instanceof HTMLButtonElement) send(target.textContent!)
})
$("fresh").addEventListener("click", openHome)
