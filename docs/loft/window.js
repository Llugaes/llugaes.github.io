import { ease } from './paint.js'
import { geometry as dimensions, hitBounds } from './compositions.js?v=25'
import { projector } from './projector.js?v=35'
import { replay } from './replay.js?v=35'
import { television } from './television.js?v=35'
import { clearTelevision, liveTelevision, televisionBeat } from './trailer.js?v=35'
import { recliner } from './lounge.js?v=33'
import { habits } from './habits.js?v=30'
import { tide } from './tide.js?v=31'
import { sailing } from './postage.js?v=35'
import { fitsBay, outdoors } from './outdoors.js?v=24'
import { cue, roomSounds } from './sound.js?v=33'
import { windowPlay } from './weather.js?v=33'

const root = document.documentElement
const room = document.querySelector('.vista')
const view = room.querySelector('.panorama')
const [sunset, moon] = view.querySelectorAll('img')
const sky = moon.closest('.still')
const day = sunset.closest('.still')
const touch = room.querySelector('[data-pet]')
const tv = room.querySelector('.stereo')
const pad = room.querySelector('[data-pad]')
const toes = [...room.querySelectorAll('[data-poke]')]
const pads = { far: [93, 1007, 203, 184], near: [442, 1165, 204, 194], tail: [773, 1152, 255, 171] }
const lamp = room.querySelector('[data-lamp]')
const cloud = room.querySelector('[data-weather]')
const boat = room.querySelector('.mail-boat')
const sail = sailing()
const cinema = projector(room, view, resume)
const remote = replay(room,view,resume,()=>alive() && !cinema.held && !held)
const outside = windowPlay(room, view, alive, (position) => {
  cat.scrub(position)
  until = performance.now() + 1200
})
const pause = room.querySelector('[data-pause-scene]')
const targeted = () => Number(root.dataset.light === 'off')
const alt = sunset.alt
const nightAlt = '月光照进阁楼，屏幕的光映在蛋白脸上，它还在通宵打游戏。'
const cat = habits(targeted())
room.addEventListener('loft:station', e => {
  cat.park(e.detail?.pos, e.detail?.direction)
  if (root.dataset.motion === 'on') until = performance.now() + 850
})
const character = view.querySelector('.lounger')
const pose = recliner(character)
// Read a tiny swatch at the video's own timeupdate cadence. Let the existing
// glasses mask and the hand animation carry the colours and rhythm of play.
const tint = character.querySelector('#reflection rect')
const sample = document.createElement('canvas')
sample.width = 4
sample.height = 2
const swatch = sample.getContext('2d', {willReadFrequently: true})
// Project the same colour onto the stand and floor. Move the light with the
// painted TV when the layout changes, without reading back the full video.
const spill = document.createElement('i')
spill.className = 'screen-light'
spill.setAttribute('aria-hidden', 'true')
view.append(spill)
function positionLight({ plan, scale, x, y }) {
  const [, , [right, bottom], [left, front]] = plan.tv
  const span = (right - left) * scale
  Object.assign(spill.style, {
    left: x + left * scale - span * .2 + 'px',
    top: y + (bottom + front) / 2 * scale - span * .095 + 'px',
    width: span * 1.4 + 'px', height: span * .55 + 'px',
    transform: 'rotate(' + Math.atan2(bottom - front, right - left) + 'rad)',
  })
}
let unreadable = false
function illuminate(source) {
  if (!swatch || unreadable) return
  try {
    swatch.drawImage(source, 0, 0, 4, 2)
    const values = swatch.getImageData(0, 0, 4, 2).data
    const rgb = [0, 1, 2].map((i) => {
      let v = 0
      for (let j = i; j < values.length; j += 4) v += values[j]
      return Math.min(255, Math.round(v * .19 + 25))
    })
    tint.style.fill = 'rgb(' + rgb.join(' ') + ')'
    spill.style.color = tint.style.fill
    if (view.hasAttribute('data-beaming') || room.dataset.slide) view.style.setProperty('--screen-light', tint.style.fill)
  } catch {
    unreadable = true
    tint.style.removeProperty('fill')
  }
}
function clearLight() {
  if (unreadable) sample.width = 4
  unreadable = false
  tint.style.removeProperty('fill')
  spill.style.removeProperty('color')
  view.style.removeProperty('--screen-light')
}
document.addEventListener('timeupdate', (ev) => {
  const film = ev.target
  if (!room.dataset.slide && alive() && film.id === 'tv-video' && film.crossOrigin && !film.paused && film.readyState >= 2)
    illuminate(film)
}, true)
function lightPrint() {
  const print = view.querySelector('.slide-gate[data-ready] img')
  clearLight()
  if (print) illuminate(print)
}
view.addEventListener('loft:slide-light',lightPrint)
window.addEventListener('loft:change', () => {
  if (!room.dataset.slide) clearLight()
})
let modal = !!document.querySelector('dialog[open]')
let explicitPlay = false
let scene,
  visible = true,
  paused = false,
  frame = 0,
  prev = 0,
  until = 0,
  focus,
  controller
function drawing(frame) {
  const { plan, x, y, scale } = frame
  view.style.setProperty('--sun-x', x + plan.sun[0] * scale + 'px')
  view.style.setProperty('--sun-y', y + plan.sun[1] * scale + 'px')
  const content = document.createDocumentFragment()
  const painters = []
  function layer(name, box, draw, density = 1) {
    const [l, t, w, h] = box
    if (
      l * scale + x >= view.clientWidth ||
      (l + w) * scale + x <= 0 ||
      (t + h) * scale + y <= 0 ||
      t * scale + y >= view.clientHeight
    )
      return
    const canvas = document.createElement('canvas')
    const factor = density < 0.9 ? density : 1
    const ratio = Math.max(0.6, density, Math.min(devicePixelRatio * scale * factor, 1.35))
    canvas.width = Math.ceil(w * ratio)
    canvas.height = Math.ceil(h * ratio)
    canvas.dataset.detail = name
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, {
      left: x + l * scale + 'px',
      top: y + t * scale + 'px',
      width: w * scale + 'px',
      height: h * scale + 'px',
    })
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2D canvas unavailable')
    content.append(canvas)
    painters.push((m, background) => {
      if (!background) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.scale(canvas.width / w, canvas.height / h)
      ctx.translate(-l, -t)
      draw(ctx, m)
      ctx.restore()
    })
  }
  outdoors(layer, plan, [sunset, moon])
  const left = view.offsetLeft + x, top = view.offsetTop + y
  const width = view.clientWidth, height = view.clientHeight
  painters.push((m,background) => {
    if (!background) return
    const dock = boat.hasAttribute('data-dock')
    const point = m.ferry = sail(m.time,plan,boat.hasAttribute('data-calling'),dock)
    const cx = point.x*scale, cy = (plan.boat[1]+3*point.pos-7)*scale
    const show = point.visible && x+cx>=12 && x+cx<=width-12 && y+cy>=12 && y+cy<=height-12
    if (boat.hidden===show) boat.hidden=!show
    if (show) boat.style.transform = 'translate3d('+(left+cx).toFixed(1)+'px,'+(top+cy).toFixed(1)+'px,0)'
  })
  tide(layer, plan)
  outside.layout(frame)
  painters.push(outside.draw)
  cinema.beforeFit()
  painters.push(television(content, frame, () => scene?.render(cat.step(0), true)))
  cinema.fit(frame, content.querySelector('[data-detail=flight]'))
  let previous,
    lastBackground = -1
  return {
    content,
    render(m, refresh = false) {
      const fade = ease(0.01, 0.9, m.light)
      const background =
        refresh || previous !== fade || m.time - lastBackground >= 1 / 30 - 0.0018 || previous === undefined
      if (previous !== fade) {
        day.style.visibility = fade === 1 ? 'hidden' : ''
        // Wall light drains from the bulb first, the sky lingers over the
        // water. Both directions reuse the same progress, including on reversal.
        if (fade === 0 || fade === 1) {
          sky.style.opacity = String(fade)
          sky.style.maskImage = ''
        } else {
          const stop = fade * 166 - 66
          sky.style.opacity = '1'
          sky.style.maskImage = 'linear-gradient(232deg,#000 ' + stop + '%,transparent ' + (stop + 66) + '%)'
        }
        view.style.setProperty('--twilight', String(4 * fade * (1 - fade)))
        previous = fade
      }
      for (const paint of painters) paint(m, background)
      if (background) lastBackground = m.time
      return pose(m)
    },
  }
}

function hideLayers() {
  boat.hidden = true
  cinema.unmount()
  clearTelevision()
  for (const el of view.querySelectorAll('canvas')) el.remove()
  day.style.removeProperty('visibility')
  sky.style.removeProperty('opacity')
  sky.style.removeProperty('mask-image')
  view.style.removeProperty('--twilight')
  scene = null
  touch.hidden = true
  pad.hidden = true
  for (const el of toes) el.hidden = true
  cloud.hidden = true
  pause.hidden = true
}
function stop() {
  remote.cancel()
  if (frame) cancelAnimationFrame(frame)
  frame = prev = 0
  release()
  outside.reset()
}
function alive() {
  return scene && visible && !document.hidden && !paused && !room.inert &&
    (!modal || root.hasAttribute('data-passing'))
}
function animate(now) {
  frame = 0
  if (!alive()) return
  const elapsed = now - prev
  if (!prev || elapsed >= 1000 / (now < until || held || remote.active ? 60 : 30) - 1.8) {
    remote.step(now)
    cinema.spin()
    if (televisionBeat() && character.dataset.pose !== 'purr') {
      cat.play()
      until = now + 1080
    }
    const state = cat.step(prev ? Math.min(elapsed / 1000, 0.082)*remote.scale : 0)
    if (!held) remote.pose(state)
    const buttons = scene.render(state)
    roomSounds({ ...state, buttons })
    prev = now
  }
  frame = requestAnimationFrame(animate)
}
function resume() {
  // Let the cat and bay follow a borrowed object. Never advance the old
  // screening or consume the next queued film during a tentative handoff.
  liveTelevision(!modal && !cinema.held && !remote.held && (alive() || (explicitPlay && scene && visible && !room.inert)))
  remote.sync()
  if (!alive()) {
    stop()
    return
  }
  if (!frame) frame = requestAnimationFrame(animate)
}
function sync() {
  const dark = targeted()
  const still = root.dataset.motion !== 'on'
  const changed = still !== paused
  if (changed) explicitPlay = false
  paused = still
  const animateLight = alive() && !changed
  cat.switchTo(dark, !animateLight)
  if (animateLight) until = performance.now() + 1450
  else if (scene) scene.render(cat.step(0), true)
  view.setAttribute('role', 'img')
  view.setAttribute('aria-label', dark ? nightAlt : alt)
  touch.setAttribute('aria-label', dark ? '摸摸通宵打游戏的蛋白' : '摸摸蛋白')
  touch.hidden = paused || !scene || !focus?.visible
  pad.hidden = paused || !scene || !controller?.visible
  for (const el of toes) el.hidden = paused || !scene || !el.hasAttribute('data-reachable')
  cloud.hidden = paused || !scene
  pause.hidden = !scene
  resume()
}
function position(button, rect, area) {
  const { x, y, scale } = area
  const [cx, cy, width, height] = rect
  const w = Math.max(42, width * scale),
    h = Math.max(42, height * scale)
  const midX = x + cx * scale,
    midY = y + cy * scale
  button.hidden = midX < 2 || midX > view.clientWidth - 2 || midY < 2 || midY > view.clientHeight - 2
  const left = Math.max(1, Math.min(midX - w * 0.5, view.clientWidth - w - 1))
  const top = Math.max(1, Math.min(midY - h * 0.5, view.clientHeight - h - 1))
  Object.assign(button.style, {
    left: view.offsetLeft + left + 'px',
    top: view.offsetTop + top + 'px',
    width: w + 'px',
    height: h + 'px',
  })
  return {
    cx: view.offsetLeft + left + w * 0.5,
    cy: view.offsetTop + top + h * 0.5,
    w,
    h,
    visible: !button.hidden,
  }
}
function layout() {
  const { clientWidth: w, clientHeight: h } = view
  const area = dimensions(view)
  const { plan, x, y, scale } = area
  // Day and night sharpen independently. A late load or a failed request
  // must never release a held paw, reset a drawing or interrupt the TV.
  view.style.setProperty('--bay-focus', getComputedStyle(sunset).objectPosition)
  day.toggleAttribute('data-preview', !fitsBay(sunset, plan))
  sky.toggleAttribute('data-preview', !fitsBay(moon, plan))
  const key = [plan.w, w, h, x, y, view.offsetLeft, view.offsetTop, devicePixelRatio].join('/')
  if (scene?.key === key) {
    scene.render(cat.step(0), true)
    return
  }
  stop()
  if (!w || !h || !root.dataset.light) {
    hideLayers()
    lamp.hidden = true
    view.removeAttribute('role')
    view.removeAttribute('aria-label')
    return
  }
  positionLight(area)
  const [l, t, k] = plan.cat
  Object.assign(character.style, {
    left: x + l * scale + 'px',
    top: y + t * scale + 'px',
    width: 1199 * scale * k + 'px',
    height: 1312 * scale * k + 'px',
  })
  const hit = hitBounds(plan)
  position(lamp, hit.lamp, area)
  position(cloud, plan.cloud, area)
  focus = position(touch, hit.face, area)
  controller = position(pad, hit.controller, area)
  // Keep the middle pad over its toes. At phone scale the 42px minimum
  // would overlap its neighbours. Extend their hit areas outwards instead.
  const gap = 42 / (k * scale)
  for (const el of toes) {
    const [fx, fy, fw, fh] = pads[el.dataset.poke]
    const dx = fx - pads.near[0]
    const cx = pads.near[0] + Math.sign(dx) * Math.max(Math.abs(dx), gap)
    const areaOnScreen = position(el, [l + cx*k, t + fy*k, fw*k, fh*k], area)
    el.toggleAttribute('data-reachable', areaOnScreen.visible)
  }
  if (typeof Path2D !== 'function') {
    hideLayers()
    sync()
    return
  }
  try {
    const next = drawing(area)
    next.key = key
    for (const el of view.querySelectorAll('canvas')) el.remove()
    scene = next
    view.append(scene.content)
    scene.render(cat.step(0))
  } catch (error) {
    hideLayers()
    console.warn('阁楼使用静态插画', error)
  }
  sync()
}
let scheduled = 0
function resize() {
  if (!scheduled)
    scheduled = requestAnimationFrame(() => {
      scheduled = 0
      layout()
    })
}
function wake() {
  visible = room.getBoundingClientRect().bottom > 0
  if (!visible || document.hidden) cat.switchTo(targeted(), true)
  resume()
}
function follow(ev) {
  if (!alive() || !focus || ev.pointerType === 'touch') return
  const r = room.getBoundingClientRect()
  const relativeX = (ev.clientX - r.left - focus.cx) / focus.w
  const relativeY = (ev.clientY - r.top - focus.cy) / focus.h
  cat.move(relativeX * 2.45, relativeY * 2.8)
  // Pointer feedback stays on the input clock. The head follows the room clock.
}
new MutationObserver(() => {
  modal = !!document.querySelector('dialog[open]')
  resume()
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] })
new MutationObserver(resume).observe(room, { attributes: true, attributeFilter: ['inert'] })
new MutationObserver(resume).observe(root, { attributeFilter: ['data-passing'] })
room.addEventListener('loft:follow', e => follow(e.detail))
function pat(e) {
  if (!alive()) return
  const rect = touch.getBoundingClientRect()
  cat.pet(e.detail ? e.clientX - rect.x - rect.width / 2 : 1)
  until = performance.now() + 1660
}
let held
let replied = -Infinity
function answer(part) {
  const now = performance.now()
  if (part !== 'tail') cue(part === 'far' ? 'left' : 'right', .185, part === 'far' ? .29 : .46, 0, .95)
  if (now - replied > 1850) {
    replied = now
    cue(part === 'tail' ? 'mew' : 'chirp', .19, .4, .125, part === 'far' ? 1.09 : .94)
  }
}
function release() {
  if (!held) return
  const { el, id } = held
  held = null
  cat.hold()
  if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
}
for (const el of [touch, pad, ...toes]) {
  el.addEventListener('pointerdown', (e) => {
    if (held || !alive() || e.button !== 0 || !e.isPrimary) return
    const rect = el.getBoundingClientRect()
    held = { el, id: e.pointerId, rect, x: e.clientX }
    el.setPointerCapture(e.pointerId)
    const part = el.dataset.poke
    cat.hold(part || (el === touch ? 'pet' : 'play'), e.clientX - rect.left - rect.width / 2)
    if (part) answer(part)
    until = performance.now() + 1650
  })
  el.addEventListener('pointermove', e => {
    if (held?.id !== e.pointerId || held.el !== el) return
    const { left, top, width, height } = held.rect
    if (el === touch) cat.guide((e.clientX-left)*2/width-1, (e.clientY-top)*2/height-1)
    if (el === pad) cat.guide((e.clientX-held.x)*2/width, 0)
  })
  if (el.dataset.poke) el.addEventListener('click', e => {
    if (e.detail || !alive()) return
    cat.tickle(el.dataset.poke)
    answer(el.dataset.poke)
    until = performance.now() + 1650
  })
  for (const name of ['lostpointercapture', 'pointerup', 'pointercancel']) el.addEventListener(name, (e) => {
    if (held?.id === e.pointerId) release()
  })
}
window.addEventListener('blur', release)
touch.addEventListener('click', (e) => { if (!e.detail) pat(e) })
pad.addEventListener('click', () => {
  if (!alive()) return
  cat.play()
  until = performance.now() + 1320
})
room.addEventListener('pointermove', follow, { passive: true })
tv.addEventListener(
  'pointermove',
  (e) => {
    if (!alive() || e.pointerType === 'touch') return
    const r = tv.getBoundingClientRect()
    cat.steer((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  },
  { passive: true }
)
tv.addEventListener('pointerleave', () => cat.steer())
document.addEventListener('visibilitychange', wake)
window.addEventListener('pageshow', wake)
for (const image of [sunset, moon]) {
  image.addEventListener('load', resize)
  image.addEventListener('error', resize)
}
window.addEventListener('resize', resize)
const geometry = new ResizeObserver(resize)
geometry.observe(view)
geometry.observe(room)
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-light'] })
view.addEventListener('loft:repaint', () => scene?.render(cat.step(0), true))
view.addEventListener('loft:hang',()=>{
  if (paused || held || !room.querySelector('.framed[data-reel=playing]')) return
  cat.move(-1,-1)
  cat.tickle('tail')
  until=performance.now()+1420
  resume()
})
view.addEventListener('loft:cartridge', (ev) => {
  // In a still room, an explicit insert plays just the requested film once.
  explicitPlay = paused && !!ev.detail?.insert
  cat.play()
  until = performance.now() + 1250
  resume()
})
window.addEventListener('loft:ended', () => {
  if (!explicitPlay) return
  explicitPlay = false
  resume()
})
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  if (!visible) cat.switchTo(targeted(), true)
  resume()
}).observe(room)
layout()
