import { brush, clamp, ease, shape } from './paint.js'
import { cue, wipe } from './sound.js?v=31'
import { rainLetter } from './letter.js?v=31'

const { sin, cos, PI } = Math
const root = document.documentElement
const wet = () => root.hasAttribute('data-rain')
const sky = (plan) => shape(plan.sky)
const sea = (plan) => shape(plan.sea)

// Each point lives in the coordinate space of the painting. Use the bay and
// roof silhouettes for both the hit test and the drawing, including on mobile.
function rings(ctx, m, item, age) {
  const { oval, tone, alpha, at } = brush(ctx, m.night)
  const light = tone('#fffdcc', '#bdefff')
  const dark = tone('#504491', '#0b2874')
  at(item.x, item.y, -.035, item.size, item.size, () => {
    for (let i = 0; i < 4; i++) {
      const f = (age - .16 * i) / 1.42
      if (f <= 0 || f >= 1) continue
      const r = 4 + 110 * (1 - (1 - f) ** 2)
      const depth = .22 * r
      alpha((1 - f) ** 1.36, () => {
        oval(0, 1.5, r, depth, null, dark, 1.6)
        oval(0, 0, r, depth, null, light, 2.2 - f)
        for (let j = 0; j < 6; j++) {
          const theta = j * 2.4 + i * .79 + f * .35
          oval(cos(theta) * r, sin(theta) * depth, 3 + f * 5, 1.35, light)
        }
      })
    }
    // Each spray bead falls back onto the water and casts a short reflection.
    for (let i = 0; i < 11; i++) {
      const v = 82 + (i * 53 % 110)
      const h = age * (v - 330 * age)
      if (h <= 0) continue
      const x = ((i % 2) * 2 - 1) * (15 + i * 9) * age
      const y = (i % 3 - 1) * (2 + age * 15)
      const r = 1.6 + i % 3 * .6
      oval(x, y - h, r, r * 1.4, light, '#67b5f5', .8, x * .013)
      alpha(.57, () => oval(x, y + h * .31, r * 2, .89, light))
    }
  })
}

function flight(ctx, m, item, age) {
  const { at, alpha, draw, oval } = brush(ctx, m.night)
  const { x, y, direction } = item
  for (let i = 0; i < 5; ++i) {
    const t = age - i * .065
    if (t < 0 || t > 2.5) continue
    const side = i === 3 ? -direction : direction
    const dx = side * (t * (136 + i * 9) + 17 * sin(t * 3.6 + i) + i * 4)
    const dy = (48 + 8 * i) * (1 - Math.exp(-t * 3)) + sin(t * 3.3 + i) * 12
    const wing = sin(t * 14 + i * 1.82) * (1 - ease(.64, 1.74, t) * .93) * 10
    const size = (1.1 + .16 * (i % 3)) * (1 - .22 * t)
    alpha(ease(0, .09, t) * (1 - ease(1.36, 2.47, t)), () =>
      at(x + dx, y - dy, side * (-.27 + .19 * sin(t * 3 + i)), size, size, () => {
        for (const side of [-1, 1]) {
          const p = new Path2D()
          p.moveTo(0, 1.7)
          p.quadraticCurveTo(4 * side, wing * .55 - 3, side * 15, wing - 4)
          p.quadraticCurveTo(6 * side, wing * .33 - 6, 0, -1.3)
          draw(p, '#443352')
        }
        oval(0, 0, 2.5, 1.8, '#443352')
        oval(0, -1.35, 2.4, .65, '#ffedbe')
      }))
  }
}

function meteor(ctx, m, item, age) {
  const { at, alpha, draw, glow, grad, oval } = brush(ctx, m.night)
  const { x, y, direction } = item
  for (let i = 0; i < 3; i++) {
    const t = age - i * .155
    if (t <= 0 || t >= 1.2) continue
    const u = 1 - (1 - t / 1.2) ** 1.4
    const len = Math.min(185, 355 * u)
    const d = direction * ((260 - i * 23) * u - 50)
    const tail = new Path2D()
    tail.moveTo(1, -1.7)
    tail.lineTo(-len, 0)
    tail.lineTo(1, 1.7)
    const size = 1 - i * .21
    alpha(ease(0, .12, t) * (1 - ease(.58, 1.17, t)), () =>
      at(x + d, y + d * direction * .48 - i * 17, direction * .447, direction * size, size, () => {
        draw(tail, grad(-len, 0, 0, 0, '#86baff00', '#9beeffb0', '#fffce2'))
        oval(0, 0, 18, 18, glow(0, 0, 18, '#fff', '#90c9ff70', '#85b8ff00'))
        draw('M0 -9Q1 0 10 0Q1 1 0 9Q-1 1 -10 0Q-1 -1 0 -9Z', '#fffce5')
        for (let j = 0; j < 12; j++) {
          const k = (t * 3 + .618 * j) % 1
          oval(-k * len * .67, k * sin(j * 74) * 11, 2.65 - k, .9 * (1 - k), '#fffad6')
        }
      }))
  }
}

// A tap clears just the pads in the mist. Let a bead collect on the lower
// edge, then slip down the pane under gravity as the glass fogs over again.
const pad = 'M-19 14C-20 9 -16 6 -12 2C-8 -3 -7 -9 0 -9C7 -9 9 -3 12 2C16 6 21 9 19 15C17 22 10 21 5 19Q0 17 -5 19C-11 21 -17 22 -19 14Z'
const toes = [[-22,-7,5.7,8.6,-.47],[-9,-21,6.8,9.7,-.18],[7,-22,6.8,9.8,.18],[21,-9,5.9,8.7,.48]]
function paw(ctx, b, print, time) {
  const age = time - print.at
  const clear = 1 - ease(1.8, 5.4, age)
  const size = print.size * (.87 + .13 * ease(0, .1, age))
  const { at, draw, oval, alpha, grad } = b
  at(print.x, print.y, print.side * .22, size * print.side, size, () => {
    const shapePads = (fill, line, width) => {
      draw(pad, fill, line, width)
      for (const [x,y,w,h,r] of toes) oval(x, y, w, h, fill, line, width, r)
    }
    ctx.globalCompositeOperation = 'destination-out'
    alpha(clear, () => shapePads('#000', '#0004', 3))
    ctx.globalCompositeOperation = 'source-over'
    alpha(clear, () => {
      shapePads(null, grad(0, -29, 0, 22, '#bfe9ff8c', '#d1eaff54', '#edffffce'), 1.15)
      oval(-11, 18.8, 3.5, 1.1, '#eeffffce')
      oval(20, -2, 1.7, .9, '#fff9')
    })
  })
  const drop = ease(.58, 2.6, age) ** 2
  const x = print.x + print.side * size * 6
  const y = print.y + size * (21 + 55 * drop)
  ctx.globalCompositeOperation = 'source-over'
  alpha(ease(.13, .53, age) * (1 - ease(1.9, 2.6, age)), () => {
    ctx.fillStyle = grad(x, y - 38 * size, x, y, '#aae4ff00', '#e5ffffaa')
    ctx.fillRect(x - size * .5, y - 36 * size * drop, size, 36 * size * drop)
    oval(x, y, 2.3 * size, (2.25 + drop) * size, '#23537980', '#c4efffa6', .75)
    oval(x - size * .54, y - size, size, size * .6, '#fff')
  })
}

// Streaks are beyond the glass. Slower beads and the clear trail left by
// a finger are on its near surface. No full-page filter / image readback.
function rain(ctx, m, box, marks) {
  const [l, t, w, h] = box
  const { time, night } = m
  const { oval, grad, tone } = brush(ctx, night)
  const wind = .22 + .067 * sin(time * .87)
  ctx.fillStyle = grad(0, t, 0, t + h, tone('#14254ab8', '#0a123184'), tone('#1834678a', '#101f5070'), '#25477152')
  ctx.fillRect(l, t, w, h)
  for (let k = 0; k < 3; k++) {
    ctx.lineWidth = .77 + .33 * k
    ctx.strokeStyle = ['#e3f3ff46', '#ecfaff5c', '#e9fbff89'][k]
    ctx.beginPath()
    for (let i = 0; i < 74 - k * 27; i++) {
      const u = (i * .81641 + k * .169 + time * (.89 + .41 * k + (i % 7) * .039)) % 1
      const y = t + u * (h + 60) - 30
      const x = l + ((i * .364317 + 5 + k * .383 - (y - t) * wind / w) % 1) * w
      const length = 8 + k * 7 + i % 9
      ctx.moveTo(x, y)
      ctx.lineTo(x - length * wind, y + length)
    }
    ctx.stroke()
  }
  // Haze catches the window light. Wiping it reveals the undimmed sky.
  ctx.fillStyle = tone('#b4e5ff26', '#a3c9ff23')
  ctx.fillRect(l, t, w, h)
  for (let i = 0; i < 160; i++) {
    const f = (i * .767 + time * (.066 + .041 * (i % 4))) % 1
    const slide = ease(.46, .93, f) ** 2
    const x = l + w * ((i * .618033) % 1) + 1.5 * sin(11 * f + i)
    const y = t + h * ((i * .34917) % 1) + slide * (37 + i % 7 * 12)
    const r = (1.1 + (i % 5) * .5) * sin(PI * f) ** .62
    if (r < .35) continue
    const ry = r * (1.03 + slide)
    if (slide > .03 && i % 3 === 1) {
      ctx.fillStyle = grad(x, y - 43, x, y, '#b4dfff00', '#c1eaff58')
      ctx.fillRect(x - .66, y - 43, 1.32, 43)
    }
    oval(x, y, r, ry, '#182b5d6b', '#a8c7f34d', .5)
    oval(x - r * .32, y - ry * .34, r * .39, ry * .26, '#ecfcffce')
    oval(x + r * .09, y + ry * .58, r * .62, r * .24, '#b6e5ffaf')
  }
  // Group the samples by age so overlapping points don't leave a row of
  // dark dots. A fingertip clears the centre and smears the edges.
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < marks.length;) {
    const start = marks[i]
    const fade = 1 - ease(1, 4.6, time - start.at)
    const path = new Path2D()
    path.moveTo(start.from.x, start.from.y)
    do {
      path.lineTo(marks[i].x, marks[i].y)
      i++
    } while (marks[i]?.from === marks[i - 1].end && marks[i].at - start.at < .38)
    for (const [width, amount] of [[41,.13], [34,.28], [28,.48], [21,.88]]) {
      ctx.strokeStyle = 'rgba(0,0,0,' + amount * fade + ')'
      ctx.lineWidth = width * (.62 + .38 * fade)
      ctx.stroke(path)
    }
  }
}

// A ridge of accumulated condensation catches the light around the cleared
// line. Draw the same glass in the editor, a shared room and its still view.
function inkOnGlass(ctx, b, ink) {
  const { lines, prints, age, width, tip } = ink
  const fade = 1 - ease(0, 3.6, age)
  if (lines.length) {
    const path = new Path2D()
    let start
    for (const line of lines) {
      if (start !== line.from) path.moveTo(line.from.x, line.from.y)
      path.lineTo(line.x, line.y)
      start = line.end
    }
    const weight = width / 28 * (.65 + fade * .35)
    b.alpha(fade, () => {
      ctx.globalCompositeOperation = 'source-over'
      ctx.strokeStyle = '#c1eaffab'
      ctx.lineWidth = weight + 3
      ctx.stroke(path)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.strokeStyle = '#000'
      ctx.lineWidth = weight
      ctx.stroke(path)
      ctx.globalCompositeOperation = 'source-over'
      ctx.strokeStyle = '#deffff19'
      ctx.stroke(path)
      if (tip) b.oval(tip.x, tip.y, 4, 4.8, '#fffde5', '#d5f7ff90', 3)
    })
  }
  for (const p of prints) paw(ctx, b, p, 0)
}

export function windowPlay(room, view, active, scrub) {
  const cloud = room.querySelector('[data-weather]')
  const probe = document.createElement('canvas').getContext('2d')
  let last = 0, storm = 0, turn = 0, light = 0, touch, hold, area, box, glass, ctx, mask
  let events = [], marks = [], prints = [], side = 1
  const note = rainLetter(room, view, active, () => {
    reset()
    marks = []
    prints = []
    if (!wet()) toggle()
  })
  function label() {
    cloud.setAttribute('aria-pressed', String(wet()))
    const text = wet() ? '让雨停下来' : '让海湾下雨'
    cloud.setAttribute('aria-label', text)
    cloud.dataset.tag = text
  }
  function toggle() {
    if (!active()) return
    root.toggleAttribute('data-rain')
    if (!wet()) note.interrupted()
    label()
    if (wet()) cue('splash', .11, .06, 0, .86)
  }
  label()
  // A tap just after a drag can be delivered without a synthetic click.
  let cloudStart
  cloud.addEventListener('touchstart', (ev) => {
    cloudStart = ev.touches.length === 1 ? ev.touches[0] : null
  }, { passive: true })
  cloud.addEventListener('touchend', (ev) => {
    const p = ev.changedTouches[0]
    if (cloudStart && ev.cancelable && Math.hypot(p.clientX - cloudStart.clientX, p.clientY - cloudStart.clientY) < 14) {
      ev.preventDefault()
      toggle()
    }
    cloudStart = null
  }, { passive: false })
  cloud.addEventListener('click', toggle)
  window.addEventListener('loft:post-weather',e=>{
    if (!['day','night','rain'].includes(e.detail)) return
    const rain = e.detail==='rain'
    if (rain===wet()) return
    root.toggleAttribute('data-rain',rain)
    if (!rain) note.interrupted()
    label()
    if (rain) cue('splash',.13,.08,0,.84)
  })
  function reset() {
    clearTimeout(hold)
    if (touch?.scrub !== undefined) scrub()
    if (touch && room.hasPointerCapture(touch.id)) room.releasePointerCapture(touch.id)
    touch = null
  }
  function layout(frame) {
    reset()
    events = []
    marks = []
    prints = []
    ctx = null
    area = frame
    note.layout(frame)
    const { plan } = frame
    box = [plan.bounds[0], plan.bounds[1], plan.bounds[2] + 82, plan.track[1] - plan.bounds[1] + 125]
    glass = shape(plan.glass)
    mask = null
  }
  function edge() {
    if (mask) return mask
    const [l, t, w, h] = box
    mask = document.createElement('canvas')
    mask.width = w
    mask.height = h
    const c = mask.getContext('2d')
    c.translate(-l, -t)
    const opacity = c.createLinearGradient(0, t, 0, t + h)
    opacity.addColorStop(0, '#000')
    opacity.addColorStop(.69, '#000')
    opacity.addColorStop(.95, '#0001')
    opacity.addColorStop(1, '#0000')
    c.fillStyle = opacity
    c.fill(glass)
    c.globalCompositeOperation = 'destination-out'
    c.lineJoin = 'round'
    for (let i = 0; i < 8; i++) {
      c.lineWidth = 1 + i * 2
      c.globalAlpha = .215
      c.stroke(glass)
    }
    return mask
  }
  function surface() {
    const [l, t, w, h] = box
    const canvas = document.createElement('canvas')
    canvas.dataset.detail = 'weather'
    canvas.setAttribute('aria-hidden', 'true')
    const ratio = Math.min(1.45, Math.max(1, devicePixelRatio * area.scale))
    canvas.width = Math.ceil(w * ratio)
    canvas.height = Math.ceil(h * ratio)
    Object.assign(canvas.style, {
      left: area.x + l * area.scale + 'px', top: area.y + t * area.scale + 'px',
      width: w * area.scale + 'px', height: h * area.scale + 'px',
    })
    const surface = canvas.getContext('2d')
    surface.scale(canvas.width / w, canvas.height / h)
    surface.translate(-l, -t)
    view.append(canvas)
    return surface
  }
  function point(ev) {
    const rect = view.getBoundingClientRect()
    return {
      x: ((ev.clientX - rect.left) * view.clientWidth / rect.width - area.x) / area.scale,
      y: ((ev.clientY - rect.top) * view.clientHeight / rect.height - area.y) / area.scale,
    }
  }
  function react(p, target) {
    const [x, , w] = box
    const direction = p.x > x + w * .54 ? -1 : 1
    const kind = target === 'water' ? 'water' : root.dataset.light === 'off' ? 'stars' : 'birds'
    const size = .8 + clamp((p.y - area.plan.horizon) / 110) * .72
    if (kind === 'water') cue('splash', .25, ((p.x - x) / w - .5) * .75, 0, .94 + (++turn % 4) * .054)
    else cue(kind === 'birds' ? 'flight' : 'meteor', kind === 'birds' ? .15 : .095, -direction * .33)
    events.push({ ...p, kind, direction, at: last, size })
    if (events.length > 6) events.shift()
  }
  room.addEventListener('pointerdown', (ev) => {
    if (ev.button || !ev.isPrimary || ev.target !== room || !active() || !area || note.editing()) return
    const p = point(ev)
    const hit = (path) => probe.isPointInPath(path, p.x, p.y)
    const target = hit(sea(area.plan)) ? 'water' : hit(sky(area.plan)) ? 'sky' : null
    if (!target && !(wet() && hit(glass))) return
    note.interrupted()
    touch = { ...p, target, id: ev.pointerId, previous: p, light }
    room.setPointerCapture(ev.pointerId)
    if (target === 'sky') hold = setTimeout(() => {
      if (!touch || !active()) return
      touch.held = true
      toggle()
    }, 650)
  })
  room.addEventListener('pointermove', (ev) => {
    if (!touch || ev.pointerId !== touch.id || !active()) return
    const p = point(ev)
    if (!touch.moved && Math.hypot(p.x - touch.x, p.y - touch.y) * area.scale < 6) return
    touch.moved = true
    clearTimeout(hold)
    if (wet()) {
      wipe(Math.hypot(p.x-touch.previous.x, p.y-touch.previous.y)/box[2], (p.x-box[0])/box[2])
      marks.push({ ...p, from: touch.previous, at: last, end: p })
      if (marks.length > 260) marks.shift()
    } else if (touch.target === 'sky' && !touch.held) {
      // Start in either direction. Retracing the same arc winds the room
      // back to the point where the finger first caught the sky.
      const arc = Math.max(0, Math.abs(p.x - touch.x) - 6 / area.scale)
      const distance = clamp(arc / (area.plan.bounds[2] * .39))
      touch.scrub = touch.light + (root.dataset.light === 'on' ? 1 : -1) * distance
      scrub(touch.scrub)
    } else if (touch.target === 'water' && probe.isPointInPath(sea(area.plan), p.x, p.y) &&
      Math.hypot(p.x - touch.previous.x, p.y - touch.previous.y) > 55) {
      react(p, 'water')
    } else return
    touch.previous = p
  }, { passive: true })
  room.addEventListener('pointerup', (ev) => {
    if (!touch || ev.pointerId !== touch.id) return
    if (active() && !touch.held && !touch.moved) {
      if (wet()) {
        side *= -1
        prints.push({ x: touch.x, y: touch.y, at: last, side, size: Math.min(1.62, .97 / area.scale) })
        if (prints.length > 12) prints.shift()
        if (ev.pointerType !== 'mouse' || root.dataset.player !== 'active')
          cue(side < 0 ? 'left' : 'right', .16, (ev.clientX / innerWidth - .5) * 1.32)
      } else if (touch.target) react(touch, touch.target)
    }
    if (active() && touch.scrub !== undefined && (touch.scrub >= .5) !== (root.dataset.light === 'off'))
      room.querySelector('[data-lamp]').click()
    reset()
  })
  for (const name of ['lostpointercapture', 'pointercancel']) room.addEventListener(name, (e) => {
    if (touch?.id === e.pointerId) reset()
  })
  window.addEventListener('blur', reset)
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') reset() })
  function draw(m, update) {
    light = m.light
    if (!update) return
    const dt = Math.min(.15, m.time - last)
    last = m.time
    if (root.dataset.motion !== 'on') {
      reset()
      events = []
      marks = []
      storm = wet() && note.still() ? 1 : 0
    } else storm = clamp(storm + (wet() ? 1 : -.87) * dt)
    if (!storm && !events.length && !ctx) return
    events = events.filter((e) => m.time - e.at < 2.88)
    marks = marks.filter((e) => storm && m.time - e.at < 4.6)
    prints = prints.filter((e) => storm && m.time - e.at < 5.4)
    if (!storm && !events.length) {
      ctx.canvas.remove()
      ctx = null
      return
    }
    ctx ??= surface()
    ctx.clearRect(...box)
    const b = brush(ctx, m.night)
    if (storm) {
      ctx.save()
      b.alpha(ease(0, 1, storm), () => {
        rain(ctx, m, box, marks)
        for (const print of prints) paw(ctx, b, print, m.time)
        const ink = note.sample(dt, storm)
        if (ink) inkOnGlass(ctx, b, ink)
      })
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(edge(), box[0], box[1])
      ctx.restore()
    }
    for (const item of events) {
      const water = item.kind === 'water'
      const painter = water ? rings : item.kind === 'stars' ? meteor : flight
      b.cut(water ? sea(area.plan) : sky(area.plan), () => painter(ctx, m, item, m.time - item.at))
    }
    const state = storm ? 'rain' : events.at(-1)?.kind || ''
    if (ctx.canvas.dataset.sky !== state) ctx.canvas.dataset.sky = state
  }
  return { layout, draw, reset }
}
