{
  const $ = (id) => document.getElementById(id)
  const IDEAS = ["How did my calls go today?", "Who should I call back?", "Draft a follow-up message"]
  const REPLY = "This is a prototype, so there is no real answer here.\n\nThe dolphins are gone, the animation has stopped, and only a clean chat is left. Press New chat to bring them back."
  // Every setting has a key, a name, a lowest, a highest and a chosen value.
  const SLIDERS = [["size", "Size", .6, 1.5, 1.3], ["height", "Height", .3, 1.4, .6], ["distance", "Distance", .4, 1.4, 1], ["splash", "Splash", 0, 1, .1], ["speed", "Speed", .2, 2, .35], ["fade", "Fade", 0, .9, .8]]
  // The jump that plays when the page opens. "Mix" plays all of them in random order.
  const FIRST_JUMP = "Skips"
  const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches
  const MENU = [
    ["Dashboard", "M3 11l9-8 9 8v10H3z"],
    ["Channels", "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"],
    ["Contacts", "M16 21v-2a4 4 0 0 0-8 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8"],
    ["Agents", "M5 9h14v10H5zM12 9V5M9 14h.01M15 14h.01"],
    ["Workflows", "M4 4h6v6H4zM14 14h6v6h-6zM10 7h7v7"],
    ["Settings", "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"],
  ]
  document.querySelector("aside").insertAdjacentHTML("beforeend", MENU.map(([name, path]) => `<span><svg viewBox="0 0 24 24"><path d="${path}"/></svg>${name}</span>`).join(""))

  // Film speed. Half of real time looks like slow motion.
  const SLOW = .5
  const GRAVITY = 9.81
  // Where the center of mass sits between the nose at 0 and the tail at 1.
  const MASS = .42
  const SEGMENTS = 16
  const DOLPHINS = 5, SKIN = 10200, FINS = 3000, SPLASHES = 16, DROPS = 900

  const clamp = (x, low = 0, high = 1) => Math.min(Math.max(x, low), high)
  const mix = (a, b, t) => a + (b - a) * t
  const smooth = (from, to, x) => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t) }
  const some = (low, high) => mix(low, high, Math.random())

  const set = Object.fromEntries(SLIDERS.map(([key, , , , value]) => [key, value]))
  const place = {w: 1200, h: 800, x: 0, y: 0, half: 380, rise: 220, high: 340, left: -380}

  // One jump under real gravity. Height and distance set the launch speed and angle.
  // The whole body swims along one curve, so the tail goes where the head went.
  const jump = ({length, height, distance, x = 0, z = 0, way, yaw = .2, delay = 0, splash = 1, alpha = 1, roll = [-.6, .5]}) => {
    const scale = length / DOLPHIN.meters, gravity = GRAVITY * scale
    const up = Math.sqrt(2 * gravity * height), air = 2 * up / gravity, ahead = distance / air
    const speed = Math.hypot(up, ahead), count = 160
    const path = Array.from({length: count + 1}, (_, i) => {
      const t = i / count * air
      return [ahead * t - distance / 2, up * t - gravity * t * t / 2]
    })
    const lengths = [0]
    for (let i = 1; i <= count; i++) lengths.push(lengths[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))

    // Under the water the curve goes on in a straight line.
    const lengthAt = (t) => {
      const i = clamp(Math.floor(t / air * count), 0, count - 1)
      return mix(lengths[i], lengths[i + 1], t / air * count - i)
    }
    const pointAt = (value) => {
      let low = 0, high = count - 1
      while (low < high) {
        const middle = (low + high + 1) >> 1
        if (lengths[middle] <= value) low = middle
        else high = middle - 1
      }
      const f = (value - lengths[low]) / (lengths[low + 1] - lengths[low])
      return [mix(path[low][0], path[low + 1][0], f), mix(path[low][1], path[low + 1][1], f)]
    }

    const phase = some(0, 6.28)
    return {
      length: length, way: way, yaw: yaw, splash: splash, alpha: alpha, scale: scale, speed: speed,
      t: -(MASS * length + 24) / speed - delay, end: air + ((1 - MASS) * length + 40) / speed,
      at: (t) => {
        const middle = lengthAt(t), [ahead0, up0] = pointAt(middle), held = clamp(t / air)
        const angles = followCurve((along) => pointAt(middle + (MASS - along) * length))
        return {
          x: x + ahead0 * Math.cos(yaw) * way, y: place.y + up0, z: z + ahead0 * Math.sin(yaw),
          spine: layBody(angles, length, t * 8 + phase, mix(.05, .026, smooth(0, .15, held) * smooth(1, .9, held))),
          roll: mix(roll[0], roll[1], held) * way,
          vx: ahead, vy: up - gravity * clamp(t, 0, air), wet: t < 0 ? 1 : 1 - .75 * held,
        }
      },
    }
  }

  // The tail goes where the head went. A tight curve bends the spine less, because it is stiff.
  const followCurve = (pointOn) => {
    const points = Array.from({length: SEGMENTS + 1}, (_, j) => pointOn(j / SEGMENTS)), angles = []
    for (let i = 0; i < SEGMENTS; i++) {
      let angle = Math.atan2(points[i][1] - points[i + 1][1], points[i][0] - points[i + 1][0])
      if (i && angle - angles[i - 1] > Math.PI) angle -= 2 * Math.PI
      if (i && angle - angles[i - 1] < -Math.PI) angle += 2 * Math.PI
      angles.push(angle)
    }
    // Neighbours share a bend, so the back never folds at one point.
    for (let pass = 0; pass < 10; pass++) {
      const old = [...angles]
      for (let i = 1; i < SEGMENTS - 1; i++) angles[i] = (old[i - 1] + 2 * old[i] + old[i + 1]) / 4
    }
    const average = angles.reduce((sum, angle, i) => sum + angle * DOLPHIN.heft[i], 0)
    const give = 1 / (1.05 + Math.abs(angles[0] - angles[SEGMENTS - 1]) * .2)
    return angles.map((angle) => average + (angle - average) * give)
  }

  // Lays out the spine. The center of mass stays on the curve, and the tail beats gently up and down.
  const layBody = (angles, length, beat, stroke) => {
    const step = length / SEGMENTS
    const {heft} = DOLPHIN
    const points = [[0, 0]], middle = [0, 0]
    let x = 0, y = 0
    angles.forEach((angle, i) => {
      const dx = -Math.cos(angle) * step, dy = -Math.sin(angle) * step
      middle[0] += (x + dx / 2) * heft[i]
      middle[1] += (y + dy / 2) * heft[i]
      points.push([x += dx, y += dy])
    })
    return points.map(([px, py], j) => {
      const s = j / SEGMENTS, a = angles[Math.min(j, SEGMENTS - 1)]
      const lift = Math.sin(beat - s * 5) * stroke * s * s * length
      return [px - middle[0] - Math.sin(a) * lift, py - middle[1] + Math.cos(a) * lift]
    })
  }

  const bodySize = (share = 1) => clamp(place.half * .8, 125, 300) * DOLPHIN.size * set.size * share
  // A flat, natural leap. The height never gets too steep for its distance.
  const leap = ({share = 1, tall = 1, far = 1, ...options}) => {
    const distance = place.half * 1.3 * far * set.distance
    return {length: bodySize(share), height: Math.min(place.rise * tall * set.height, distance / 2, place.high), distance: distance, ...options}
  }

  // Random place along the bar where a leap of this length still fits.
  const spot = (far) => place.x + some(-1, 1) * Math.max(place.half - place.half * .65 * far * set.distance, 0)

  // Every group is a set of leaps. The random numbers make each one a little different.
  const JUMPS = {
    "Leap": (way) => {
      const far = some(.8, 1.2)
      return [leap({share: some(.82, 1.08), tall: some(.8, 1.3), far: far, x: spot(far), way: way, yaw: some(-.3, .3), roll: [some(-.75, -.4), some(.3, .65)]})]
    },
    // Two cross in the air.
    "Duet": (way) => {
      const high = some(1.15, 1.35), low = some(.75, .9)
      return [-1, 1].map((other) => leap({
        share: some(.76, .86), tall: other > 0 ? high : low, far: some(1, 1.15), x: place.x, z: other * 30, way: way * other, yaw: .1, delay: some(0, .14), splash: 1.05,
      }))
    },
    // Two fly next to each other, almost as one.
    "Side by side": (way) => {
      const far = some(.95, 1.15), x = spot(far), tall = some(.95, 1.2)
      return [-1, 1].map((other) => leap({
        share: .84, tall: tall * (other > 0 ? 1 : 1.12), far: far, x: x - other * way * 34, z: other * 70, way: way, yaw: .12, alpha: other > 0 ? 1 : .7, delay: other > 0 ? 0 : some(.03, .09), roll: [-.5, some(.3, .5)],
      }))
    },
    // One follows the other out of the same hole.
    "Chase": (way) => {
      const far = some(.9, 1.1), x = spot(far), tall = some(.95, 1.2)
      return [0, 1].map((turn) => leap({
        share: turn ? .76 : .88, tall: tall * (turn ? .88 : 1), far: far * (turn ? .94 : 1), x: x, way: way, yaw: .08, delay: turn * some(.42, .58), roll: [some(-.65, -.45), some(.35, .55)],
      }))
    },
    // The calf stays close and jumps a little lower.
    "Mother and calf": (way) => {
      const far = some(.95, 1.1), x = spot(far)
      return [
        leap({share: 1, tall: some(1.05, 1.2), far: far, x: x, z: -50, way: way, yaw: .1}),
        leap({share: .56, tall: some(.68, .8), far: far * .8, x: x - way * 14, z: 60, way: way, yaw: .1, delay: some(.1, .2), splash: .75}),
      ]
    },
    // Three in a loose wave.
    "Pod": (way) => {
      const far = some(.8, .92)
      return [0, 1, 2].map((turn) => leap({
        share: [.72, .8, .68][turn] * some(.95, 1.05), tall: some(.8, 1.2), far: far * some(.94, 1.06), x: place.x + (turn - 1) * way * place.half * -.3, z: [-90, 0, 80][turn], way: way, yaw: some(0, .15), alpha: [.62, .82, 1][turn], delay: turn * some(.18, .32), roll: [some(-.7, -.4), some(.3, .6)],
      }))
    },
    // One dolphin skips over the water, again and again.
    "Skips": (way) => {
      const far = .62, share = some(.66, .76), step = place.half * 1.3 * far * set.distance * 1.22
      const skip = leap({share: share, tall: some(.58, .7), far: far, way: way, yaw: .05, splash: .85, roll: [-.4, .35]})
      // The next skip starts when the last one is fully under the water.
      const air = 2 * Math.sqrt(2 * skip.height / (GRAVITY * skip.length / DOLPHIN.meters))
      return [0, 1, 2].map((turn) => ({...skip, x: place.x + (turn - 1) * step * way, delay: turn * (air + .34)}))
    },
  }
  const NAMES = Object.keys(JUMPS)

  // Static parts of the interface.
  $("scenes").innerHTML = ["Mix", ...NAMES].map((name, i) => `<label id="chip-${i}"><input type="radio" name="scene" id="scene-${i}" value="${name}"${name === FIRST_JUMP ? " checked" : ""}><span>${name}</span></label>`).join("")
  $("sliders").innerHTML = SLIDERS.map(([key, name, low, high, value]) => `<label for="${key}">${name}<output id="${key}-value"></output><input type="range" id="${key}" min="${low}" max="${high}" step=".05" value="${value}"></label>`).join("")
  $("ideas").innerHTML = IDEAS.map((idea) => `<button type="button">${idea}</button>`).join("")
  $("tune").hidden = innerWidth < 1240
  const hour = new Date().getHours()
  $("title").textContent = hour < 5 || hour >= 18 ? "Good evening" : hour < 12 ? "Good morning" : "Good afternoon"

  // Dolphin. The outline holds the place, top, bottom, half width and middle line.
  const OUTLINE = [
    [0, .007, .008, .009, -.016], [.02, .013, .014, .017, -.015], [.065, .017, .018, .022, -.012], [.082, .03, .022, .03, -.008],
    [.105, .053, .033, .045, -.003], [.15, .069, .053, .06, 0], [.22, .081, .072, .075, 0], [.32, .09, .088, .086, 0], [.42, .092, .094, .088, 0],
    [.52, .086, .088, .078, 0], [.62, .073, .073, .062, 0], [.72, .056, .054, .043, 0], [.82, .038, .036, .025, 0], [.9, .025, .024, .014, 0], [.95, .018, .017, .01, 0], [1, .007, .007, .006, 0],
  ]
  const outlineDolphin = (u) => {
    let i = 0
    while (i < OUTLINE.length - 2 && OUTLINE[i + 1][0] < u) i++
    const b = OUTLINE[i], c = OUTLINE[i + 1], t = (u - b[0]) / (c[0] - b[0]), s = t * t * (3 - 2 * t)
    return [1, 2, 3, 4].map((k) => mix(mix(b[k], c[k], t), mix(b[k], c[k], s), .5))
  }
  const paintDolphin = (u, up) => {
    if (u < .125 && Math.abs(up + .12 - u * 1.1) < .13) return 0
    if (((u - .148) / .0085) ** 2 + ((up - .02) / .13) ** 2 < 1) return 0
    const cape = .36 - .15 * Math.exp(-(((u - .3) / .16) ** 2)) - Math.max(u - .6, 0) * 1.6
    const belly = -.36 - Math.max(u - .55, 0) * 2.2 + (u < .2 ? .12 : 0)
    return up > cape ? 0 : up > belly ? .36 : 1
  }
  const finDolphin = (pick, w, h) => {
    if (pick < .3) return [mix(.495 + .128 * h ** 1.4, .618 + .022 * h * h - .034 * Math.sin(Math.PI * h), w), .078 + h * .096, some(-.004, .004) * (1 - h), 1]
    if (pick < .64) {
      const z = Math.random() * 2 - 1, span = Math.abs(z)
      return [mix(.94 + .082 * span ** 1.5, .985 + .045 * span ** .8 - .022 * Math.max(1 - span * 5, 0), w), some(-.003, .003), z * .128, 1]
    }
    const side = Math.random() < .5 ? -1 : 1
    return [.262 + h * .1 + (w - .35) * (.056 * (1 - h) ** .6 + .006), -.05 - h * .074, side * (.062 + h * .062), 2]
  }

  // Spreads the dots of the dolphin over its skin and fins.
  const buildDolphin = ({outline, paint, fin, ...traits}) => {
    const cuts = [0]
    for (let i = 1; i <= 500; i++) {
      const [top, bottom, wide] = outline(i / 500)
      cuts.push(cuts[i - 1] + top + bottom + 2 * wide)
    }
    const skin = Array.from({length: SKIN}, (_, i) => {
      // Even steps along the skin look cleaner than random ones.
      const goal = (i + Math.random()) / SKIN * cuts[500]
      let low = 0
      while (low < 499 && cuts[low + 1] < goal) low++
      const u = (low + (goal - cuts[low]) / (cuts[low + 1] - cuts[low])) / 500
      const v = i * 2.399963229728653, up = Math.cos(v), side = Math.sin(v)
      const [top, bottom, wide, middle] = outline(u), tall = up > 0 ? top : bottom
      const steep = Math.hypot(up / tall, side / wide)
      return [u, middle + up * tall, side * wide, paint(u, up), 0, 0, up / tall / steep, side / wide / steep]
    })
    const fins = Array.from({length: FINS}, () => {
      const [along, up, side, part] = fin(Math.random(), Math.random(), Math.random())
      return [along, up, side, .03, part, 0, 0, 1]
    })
    const shape = [...skin, ...fins]
    const rows = [
      ...Array.from({length: DOLPHINS}, (_, slot) => shape.map((row) => row.with(5, slot))).flat(),
      ...Array.from({length: SPLASHES * DROPS}, (_, i) => [0, 0, 0, 0, 3, i % SPLASHES, 0, 0]),
    ]
    const data = new Float32Array(rows.length * 12)
    rows.forEach((row, i) => data.set([...row, Math.random(), Math.random(), Math.random(), Math.random()], i * 12))

    // Share of the weight in every part of the spine.
    const weights = Array.from({length: SEGMENTS}, (_, i) => {
      const [top, bottom, wide] = outline((i + .5) / SEGMENTS)
      return (top + bottom) * wide
    })
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    return {...traits, data: data, heft: weights.map((weight) => weight / total)}
  }

  const DOLPHIN = buildDolphin({outline: outlineDolphin, paint: paintDolphin, fin: finDolphin, meters: 2.6, size: .84, light: .6})
  const COUNT = DOLPHINS * (SKIN + FINS) + SPLASHES * DROPS

  const canvas = $("sky")
  const gl = canvas.getContext("webgl2", {alpha: true, antialias: false, premultipliedAlpha: true})
  const page = document.createElement("canvas").getContext("2d")
  const uniform = {}
  const state = {
    burst: 0, time: 20, pointer: [0, 0, 0], isOver: false, isRunning: false, last: 0,
    choice: FIRST_JUMP, name: null, wait: .5, way: -1, queue: [], splashSlot: 0, jumpers: Array(DOLPHINS).fill(null),
    mass: new Float32Array(DOLPHINS * 4), roll: new Float32Array(DOLPHINS), spine: new Float32Array(DOLPHINS * 34), plane: new Float32Array(DOLPHINS * 4), move: new Float32Array(DOLPHINS * 4),
    splash: new Float32Array(SPLASHES * 4).fill(-1), throws: new Float32Array(SPLASHES * 4), flows: new Float32Array(SPLASHES * 4),
  }

  const setup = () => {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < count; i++) {
      const {name} = gl.getActiveUniform(program, i)
      uniform[name.replace("[0]", "")] = gl.getUniformLocation(program, name)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, DOLPHIN.data, gl.STATIC_DRAW)
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16)
    }
    gl.enable(gl.BLEND)
  }

  const readColor = (element) => getComputedStyle(element).color.match(/[\d.]+/g).slice(0, 3).map((part) => part / 255)

  const paint = () => {
    const ink = readColor(canvas), isDark = ink[0] > .5
    gl.uniform3fv(uniform.uInk, ink)
    gl.uniform1f(uniform.uDark, isDark ? 1 : 0)
    // Light adds up on black, and ink covers on white.
    gl.blendFunc(gl.ONE, isDark ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
  }

  const measure = () => {
    const box = $("main").getBoundingClientRect(), bar = $("form").getBoundingClientRect(), title = $("title").getBoundingClientRect()
    const w = box.width, h = box.height, dpr = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(uniform.uRes, w, h)
    gl.uniform1f(uniform.uDpr, dpr)
    if (document.body.classList.contains("chat")) return
    const high = Math.max(bar.top - box.top - 84, 120)
    Object.assign(place, {
      w: w, h: h, x: bar.left + bar.width / 2 - box.left - w / 2, y: h / 2 - (bar.top - box.top), half: bar.width / 2,
      high: high, rise: Math.min(bar.top - title.top + 100, high), left: bar.left - box.left - w / 2,
    })
    gl.uniform3f(uniform.uBar, place.x, place.y, place.half)
  }

  const KINDS = {out: 0, crown: 1, column: 2}

  // Throws water up. Speed is in meters a second and scale is the pixels in one meter.
  const addSplash = (kind, {x, y, z = 0, speed, scale, lean = 0, count = 1, passing = .1, radius = .05}) => {
    const throwSpeed = speed * Math.sqrt(set.splash * 5)
    if (throwSpeed < .3 || isCalm) return
    for (let i = 0; i < count; i++) {
      state.splash.set([x, y, z, 0], state.splashSlot * 4)
      state.throws.set([scale, throwSpeed, KINDS[kind], lean], state.splashSlot * 4)
      state.flows.set([passing, radius, some(0, 50), 0], state.splashSlot * 4)
      state.splashSlot = (state.splashSlot + 1) % SPLASHES
    }
  }

  // Sends dolphins up. A jump in progress is never cut short.
  const play = (name) => {
    const jumps = JUMPS[name](state.way *= -1)
    const free = state.jumpers.flatMap((jumper, slot) => jumper ? [] : [slot])
    if (free.length < jumps.length) return
    jumps.forEach((options, i) => {
      state.jumpers[free[i]] = jump(options)
    })
    state.name = name
    NAMES.forEach((other, i) => $(`chip-${i + 1}`).classList.toggle("on", state.choice === "Mix" && other === name))
  }

  const pickNext = () => {
    if (state.choice !== "Mix") return state.choice
    if (!state.queue.length) state.queue = NAMES.filter((name) => name !== state.name).sort(() => Math.random() - .5)
    return state.queue.pop()
  }

  // Place of a spine point on the screen.
  const pointOf = (jumper, now, [ahead, up]) => ({
    x: now.x + ahead * Math.cos(jumper.yaw) * jumper.way, y: now.y + up, z: now.z + ahead * Math.sin(jumper.yaw),
  })

  // The explosion shows at full strength.
  const showCanvas = () => { canvas.style.opacity = state.burst ? 1 : 1 - set.fade }

  const swim = (slow) => {
    state.jumpers.forEach((jumper, slot) => {
      if (!jumper) return state.move.set([0, 0, 0, 0], slot * 4)
      jumper.t += slow
      const now = jumper.at(jumper.t), {spine} = now
      state.mass.set([now.x, now.y, now.z, jumper.length], slot * 4)
      state.roll[slot] = now.roll
      state.spine.set(spine.flat(), slot * 34)
      state.plane.set([Math.cos(jumper.yaw) * jumper.way, Math.sin(jumper.yaw), jumper.alpha, place.y], slot * 4)
      state.move.set([now.vx, now.vy, now.wet, 1], slot * 4)

      // The nose and the tail make water where they cross the surface.
      const nose = pointOf(jumper, now, spine[0]), tail = pointOf(jumper, now, spine[SEGMENTS]), {last, scale} = jumper, line = place.y
      if (last) {
        const speed = jumper.speed / scale * jumper.splash
        const at = (point) => ({
          x: point.x, y: line, z: point.z, scale: scale, lean: now.vx / scale * jumper.way,
          passing: jumper.length / jumper.speed, radius: jumper.length * .088 / scale,
        })
        if (last.nose < line && nose.y >= line) addSplash("out", {...at(nose), speed: speed * .46, count: 2})
        if (last.nose > line && nose.y <= line) addSplash("crown", {...at(nose), speed: speed * .7, count: 3})
        if (last.tail > line && tail.y <= line) addSplash("column", {...at(tail), speed: speed * .62})
      }
      jumper.last = {nose: nose.y, tail: tail.y}
      if (jumper.t > jumper.end) state.jumpers[slot] = null
    })
  }

  const draw = () => {
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(uniform.uTime, state.time)
    gl.uniform3fv(uniform.uPointer, state.pointer)
    gl.uniform4fv(uniform.uMass, state.mass)
    gl.uniform1fv(uniform.uRoll, state.roll)
    gl.uniform1f(uniform.uLight, DOLPHIN.light)
    gl.uniform2fv(uniform.uSpine, state.spine)
    gl.uniform4fv(uniform.uPlane, state.plane)
    gl.uniform4fv(uniform.uMove, state.move)
    gl.uniform4fv(uniform.uSplash, state.splash)
    gl.uniform4fv(uniform.uThrow, state.throws)
    gl.uniform4fv(uniform.uFlow, state.flows)
    // Older copies of the same frame give each particle a tail in the explosion.
    const tails = state.burst > .28 ? 7 : 1
    for (let i = 0; i < tails; i++) {
      gl.uniform1f(uniform.uBurst, state.burst ? Math.max(state.burst - i * .013, .001) : 0)
      gl.uniform1f(uniform.uOpacity, (1 - i / tails) ** 1.5)
      gl.drawArrays(gl.POINTS, 0, COUNT)
    }
  }

  const frame = (now) => {
    const dt = Math.min((now - state.last) / 1000, .05)
    state.last = now
    state.pointer[2] += ((state.isOver ? 1 : 0) - state.pointer[2]) * Math.min(dt * 6, 1)
    if (state.burst) {
      // The dolphins freeze in the air when everything pulls in.
      state.burst += dt
    } else {
      const slow = dt * SLOW * set.speed
      state.time += slow
      for (let i = 3; i < SPLASHES * 4; i += 4) if (state.splash[i] >= 0) state.splash[i] = state.splash[i] > 3 ? -1 : state.splash[i] + slow
      swim(slow)
      if (state.jumpers.every((jumper) => !jumper)) state.wait -= dt
      if (state.wait < 0) {
        play(pickNext())
        state.wait = some(.35, .9)
      }
    }
    // Nothing runs behind an open chat.
    if (state.burst > 1.6) {
      state.isRunning = false
      gl.clear(gl.COLOR_BUFFER_BIT)
      return
    }
    draw()
    requestAnimationFrame(frame)
  }

  const start = () => {
    if (!gl) return
    if (isCalm) {
      state.jumpers.fill(null)
      play(state.choice === "Mix" ? "Leap" : state.choice)
      swim(state.jumpers[0].end * .62)
      return draw()
    }
    if (state.isRunning) return
    state.isRunning = true
    state.last = performance.now()
    requestAnimationFrame(frame)
  }

  // A small drop jumps off the bar above the typed letter.
  const drip = () => {
    page.font = "16px Inter, system-ui, sans-serif"
    const text = $("text").value.split("\n").pop()
    const x = Math.min(page.measureText(text).width + 19, place.half * 2 - 24)
    addSplash("column", {x: place.left + x, y: place.y, speed: 1.3, scale: 90})
  }

  // Chat.
  let timers = []
  const later = (run, ms) => timers.push(setTimeout(run, ms))
  const addLine = (text, name) => {
    const line = document.createElement("p")
    line.className = name
    line.textContent = text
    $("talk").append(line)
    if (!isCalm) line.animate([{opacity: 0, transform: "translateY(14px)"}, {opacity: 1, transform: "none"}], {duration: 450, easing: "ease-out"})
    line.scrollIntoView({block: "nearest"})
    return line
  }

  // Slides the message bar from where it was to where it is now.
  const moveBar = (change) => {
    const before = $("form").getBoundingClientRect().top
    change()
    const shift = before - $("form").getBoundingClientRect().top
    if (!isCalm) $("form").animate([{transform: `translateY(${shift}px)`}, {transform: "none"}], {duration: 850, easing: "cubic-bezier(.2,.8,.2,1)"})
  }

  const say = (text) => {
    addLine(text, "mine")
    later(() => {
      const line = addLine("Thinking...", "wait")
      later(() => {
        line.className = ""
        line.textContent = ""
        const words = REPLY.split(/(?<= )/)
        words.forEach((word, i) => later(() => { line.textContent += word }, i * 32))
      }, 900)
    }, 500)
  }

  const send = (text) => {
    if (!text.trim()) return
    $("text").value = ""
    $("send").disabled = true
    if (document.body.classList.contains("chat")) return say(text)
    if (gl) {
      state.burst = .001
      state.isOver = false
      if (isCalm) canvas.style.opacity = 0
      else showCanvas()
    }
    // The interface changes when the explosion starts.
    later(() => {
      moveBar(() => document.body.classList.add("chat"))
      say(text)
    }, isCalm ? 0 : 290)
  }

  const reset = () => {
    timers.forEach(clearTimeout)
    timers = []
    // The water is placed before the bar starts to slide.
    moveBar(() => {
      document.body.classList.remove("chat")
      if (gl) measure()
    })
    $("talk").textContent = ""
    state.jumpers.fill(null)
    state.splash.fill(-1)
    Object.assign(state, {burst: 0, wait: .5})
    showCanvas()
    start()
    if (matchMedia("(hover: hover)").matches) $("text").focus({preventScroll: true})
  }

  $("form").addEventListener("submit", (event) => {
    event.preventDefault()
    send($("text").value)
  })
  $("text").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return
    event.preventDefault()
    send($("text").value)
  })
  $("text").addEventListener("input", () => {
    $("send").disabled = !$("text").value.trim()
    drip()
  })
  $("ideas").addEventListener("click", (event) => {
    if (event.target.matches("button")) send(event.target.textContent)
  })
  $("fresh").addEventListener("click", reset)
  $("scenes").addEventListener("change", (event) => {
    state.choice = event.target.value
    event.target.parentElement.scrollIntoView({block: "nearest", inline: "center"})
    NAMES.forEach((_, i) => $(`chip-${i + 1}`).classList.remove("on"))
    if (document.body.classList.contains("chat") || state.burst) return reset()
    if (isCalm) return start()
    // The new jump starts next to the one that is still in the air.
    if (state.choice !== "Mix") play(state.choice)
  })

  // Settings. They shape the next jump.
  const showSettings = () => SLIDERS.forEach(([key]) => {
    $(key).value = set[key]
    $(`${key}-value`).textContent = `${Math.round(set[key] * 100)}%`
    showCanvas()
  })
  $("toggle").addEventListener("click", () => { $("tune").hidden = !$("tune").hidden })
  $("sliders").addEventListener("input", (event) => {
    set[event.target.id] = Number(event.target.value)
    showSettings()
  })
  $("sliders").addEventListener("change", () => {
    if (isCalm) start()
  })
  $("defaults").addEventListener("click", () => {
    SLIDERS.forEach(([key, , , , value]) => { set[key] = value })
    showSettings()
  })
  $("copy").addEventListener("click", async () => {
    const text = `${state.choice}: ${SLIDERS.map(([key, name]) => `${name} ${Math.round(set[key] * 100)}%`).join(", ")}`
    const isCopied = await navigator.clipboard.writeText(text).then(() => true, () => false)
    $("copy").textContent = isCopied ? "Copied" : "Could not copy"
    setTimeout(() => { $("copy").textContent = "Copy settings" }, 1400)
  })
  showSettings()

  $("main").addEventListener("pointermove", (event) => {
    const box = $("main").getBoundingClientRect()
    state.pointer[0] = event.clientX - box.left - box.width / 2
    state.pointer[1] = box.height / 2 - (event.clientY - box.top)
    state.isOver = !state.burst
  })
  $("main").addEventListener("pointerleave", () => { state.isOver = false })
  addEventListener("pointercancel", () => { state.isOver = false })

  if (gl) {
    setup()
    paint()
    measure()
    const watcher = new ResizeObserver(() => {
      measure()
      if (isCalm) start()
    })
    watcher.observe($("main"))
    const repaint = () => {
      paint()
      if (isCalm) draw()
    }
    const themeWatcher = new MutationObserver(repaint)
    themeWatcher.observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]})
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", repaint)
    document.fonts?.ready.then(measure)
    start()
  }


}
