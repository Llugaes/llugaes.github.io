import { coverFrame, ease } from './paint.js'
import { seat } from './seat.js?v=4'
import { danbai } from './danbai.js?v=4'
import { habits } from './habits.js?v=4'
import { tide } from './tide.js'
import { outdoors } from './outdoors.js?v=4'

const root = document.documentElement
const room = document.querySelector('.vista')
const view = room.querySelector('.panorama')
const [sunset, moon] = view.querySelectorAll('img')
const sky = moon.closest('.still')
const touch = room.querySelector('[data-pet]')
const pad = room.querySelector('[data-pad]')
const lamp = room.querySelector('[data-lamp]')
const pause = room.querySelector('[data-pause-scene]')
const targeted = () => Number(root.dataset.light === 'off')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('(max-width:640px)')
const alt = sunset.alt
const nightAlt = '月光照进阁楼，屏幕的光映在蛋白脸上，它还在通宵打游戏。'
const cat = habits(targeted())
let modal = false
let scene,
  visible = true,
  paused = false,
  frame = 0,
  prev = 0,
  until = 0,
  focus,
  controller
function drawing(frame, portrait) {
  const { x, y, scale } = frame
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
    const ratio = Math.min(2, Math.max(0.75, devicePixelRatio * scale, density))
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
      if (name !== 'danbai' && !background) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.scale(canvas.width / w, canvas.height / h)
      ctx.translate(-l, -t)
      draw(ctx, m)
      ctx.restore()
    })
  }
  const prints = []
  function under(night, box, paint) {
    const [l, t, w, h] = box
    const canvas = document.createElement('canvas')
    canvas.width = w * 2
    canvas.height = h * 2
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, {
      left: x + l * scale + 'px',
      top: y + t * scale + 'px',
      width: w * scale + 'px',
      height: h * scale + 'px',
    })
    const ctx = canvas.getContext('2d')
    ctx.scale(2, 2)
    ctx.translate(-l, -t)
    paint(ctx)
    prints.push(() => [sunset, moon][night].closest('.still').append(canvas))
  }
  outdoors(layer, portrait, under)
  tide(layer, portrait)
  const [l, t, sx, sy] = portrait ? [606.6, 877.7, 0.413, 0.421] : [1265, 275, 0.5, 0.5]
  const backdrops = Array.from(view.querySelectorAll('.still'), (still, i) => {
    const canvas = seat(portrait, i)
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, {
      left: x + l * scale + 'px',
      top: y + t * scale + 'px',
      width: 980 * sx * scale + 'px',
      height: 880 * sy * scale + 'px',
    })
    return () => still.append(canvas)
  })
  layer(
    'danbai',
    [l - 36, t - 28, 980 * sx + 65, 880 * sy + 49],
    (ctx, m) => {
      ctx.translate(l, t)
      ctx.scale(sx, sy)
      danbai(ctx, m)
    },
    1.6
  )
  let previous,
    lastBackground = -1
  return {
    content,
    backdrops: [...backdrops, ...prints],
    render(m) {
      const fade = ease(0.045, 0.95, m.light)
      const background = previous !== fade || m.time - lastBackground >= 1 / 30 - 0.0018
      if (previous !== fade) {
        sky.style.opacity = String(fade)
        previous = fade
      }
      for (const paint of painters) paint(m, background)
      if (background) lastBackground = m.time
    },
  }
}

function hideLayers() {
  for (const el of view.querySelectorAll('canvas')) el.remove()
  sky.style.removeProperty('opacity')
  scene = null
  touch.hidden = true
  pad.hidden = true
  pause.hidden = true
}
function stop() {
  if (frame) cancelAnimationFrame(frame)
  frame = prev = 0
}
function alive() {
  return scene && visible && !document.hidden && !paused && !reduced.matches && !room.inert && !modal
}
function animate(now) {
  frame = 0
  if (!alive()) return
  const elapsed = now - prev
  if (!prev || elapsed >= 1000 / (now < until ? 60 : 30) - 1.8) {
    scene.render(cat.step(prev ? Math.min(elapsed / 1000, 0.082) : 0))
    prev = now
  }
  frame = requestAnimationFrame(animate)
}
function resume() {
  if (!alive()) {
    stop()
    return
  }
  if (!frame) frame = requestAnimationFrame(animate)
}
function sync() {
  const dark = targeted()
  const still = root.dataset.motion === 'off'
  const changed = still !== paused
  paused = still
  const animateLight = alive() && !changed
  cat.switchTo(dark, !animateLight)
  if (animateLight) until = performance.now() + 1450
  else if (scene) scene.render(cat.step(0))
  const onlyMoon = Boolean(!sunset.naturalWidth && moon.naturalWidth)
  view.setAttribute('role', 'img')
  view.setAttribute('aria-label', onlyMoon || (dark && moon.naturalWidth) ? nightAlt : alt)
  touch.setAttribute('aria-label', dark ? '摸摸通宵打游戏的蛋白' : '摸摸蛋白')
  touch.hidden = reduced.matches || paused || !scene || !focus?.visible
  pad.hidden = reduced.matches || paused || !scene || !controller?.visible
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
  button.hidden = midX < 16 || midX > view.clientWidth - 16 || midY < 16 || midY > view.clientHeight - 16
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
  stop()
  const portrait = narrow.matches
  const { clientWidth: w, clientHeight: h } = view
  const area = coverFrame(w, h, getComputedStyle(sunset).objectPosition, portrait)
  const ready = (img) => img.complete && img.naturalWidth && img.naturalHeight > img.naturalWidth === portrait
  sky.classList.toggle('broken', moon.complete && !moon.naturalWidth)
  const useMoon = ready(moon)
  const useSunset = ready(sunset)
  sunset.style.visibility = sunset.complete && !sunset.naturalWidth ? 'hidden' : ''
  if (!w || !h || !root.dataset.light || !(useMoon || useSunset)) {
    hideLayers()
    lamp.hidden = true
    view.removeAttribute('role')
    view.removeAttribute('aria-label')
    return
  }
  position(lamp, portrait ? [1062, 852, 102, 123] : [1906, 256, 115, 135], area)
  focus = position(touch, portrait ? [799, 1060, 345, 274] : [1480, 496, 381, 310], area)
  controller = position(pad, portrait ? [709, 1149, 102, 63] : [1397, 595, 123, 78], area)
  if (!useSunset || !useMoon || typeof Path2D !== 'function') {
    hideLayers()
    if (!useSunset && useMoon) sky.style.opacity = '1'
    sync()
    return
  }
  const key = [portrait, w, h, area.x, area.y, devicePixelRatio].join('/')
  if (scene?.key === key) {
    sync()
    return
  }
  try {
    const next = drawing(area, portrait)
    next.key = key
    for (const el of view.querySelectorAll('canvas')) el.remove()
    scene = next
    for (const mount of scene.backdrops) mount()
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
  if (ev.target === touch && ev.buttons === 1 && Math.abs(relativeX) < 0.5) cat.pet(relativeX)
  until = Math.max(until, performance.now() + 410)
}
new MutationObserver(() => {
  modal = !!document.querySelector('dialog[open]')
  resume()
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] })
new MutationObserver(resume).observe(room, { attributes: true, attributeFilter: ['inert'] })
function pat(e) {
  if (!alive()) return
  const rect = touch.getBoundingClientRect()
  cat.pet(e.detail ? e.clientX - rect.x - rect.width / 2 : 1)
  until = performance.now() + 1660
}
touch.addEventListener('click', pat)
pad.addEventListener('click', () => {
  if (!alive()) return
  cat.play()
  until = performance.now() + 1320
})
room.addEventListener('pointermove', follow, { passive: true })
document.addEventListener('visibilitychange', wake)
window.addEventListener('pageshow', wake)
for (const image of [sunset, moon]) {
  image.addEventListener('load', resize)
  image.addEventListener('error', resize)
}
reduced.addEventListener('change', layout)
narrow.addEventListener('change', resize)
const geometry = new ResizeObserver(resize)
geometry.observe(view)
geometry.observe(room)
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-light'] })
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  if (!visible) cat.switchTo(targeted(), true)
  resume()
}).observe(room)
layout()
