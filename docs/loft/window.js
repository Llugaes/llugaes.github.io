import { ease } from './paint.js'
import { geometry as dimensions, hitBounds } from './compositions.js?v=7'
import { television } from './television.js?v=7'
import { seat } from './seat.js?v=7'
import { danbai } from './danbai.js?v=4'
import { habits } from './habits.js?v=7'
import { tide } from './tide.js?v=7'
import { outdoors } from './outdoors.js?v=7'

const root = document.documentElement
const room = document.querySelector('.vista')
const view = room.querySelector('.panorama')
const [sunset, moon] = view.querySelectorAll('img')
const sky = moon.closest('.still')
const day = sunset.closest('.still')
const touch = room.querySelector('[data-pet]')
const tv = room.querySelector('.stereo')
const pad = room.querySelector('[data-pad]')
const lamp = room.querySelector('[data-lamp]')
const pause = room.querySelector('[data-pause-scene]')
const targeted = () => Number(root.dataset.light === 'off')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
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
      if (name !== 'danbai' && !background) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.scale(canvas.width / w, canvas.height / h)
      ctx.translate(-l, -t)
      draw(ctx, m)
      ctx.restore()
    })
  }
  outdoors(layer, plan, [sunset, moon])
  tide(layer, plan)
  painters.push(television(content, frame, () => scene?.render(cat.step(0), true)))
  const [l, t, sx, sy] = plan.cat
  const backdrops = Array.from(view.querySelectorAll('.still'), (still, i) => {
    const canvas = seat(plan, i)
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
    1.32
  )
  let previous,
    lastBackground = -1
  return {
    content,
    backdrops,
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
    },
  }
}

function hideLayers() {
  for (const el of view.querySelectorAll('canvas')) el.remove()
  day.style.removeProperty('visibility')
  sky.style.removeProperty('opacity')
  sky.style.removeProperty('mask-image')
  view.style.removeProperty('--twilight')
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
  stop()
  const { clientWidth: w, clientHeight: h } = view
  const area = dimensions(view)
  const { plan } = area
  const ready = (img) =>
    img.complete &&
    img.naturalWidth &&
    Math.abs(img.naturalWidth / img.naturalHeight - plan.w / plan.h) < 0.01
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
  const hit = hitBounds(plan)
  position(lamp, hit.lamp, area)
  focus = position(touch, hit.face, area)
  controller = position(pad, hit.controller, area)
  if (!useSunset || !useMoon || typeof Path2D !== 'function') {
    hideLayers()
    if (!useSunset && useMoon) sky.style.opacity = '1'
    sync()
    return
  }
  const key = [plan.w, w, h, area.x, area.y, devicePixelRatio].join('/')
  if (scene?.key === key) {
    sync()
    return
  }
  try {
    const next = drawing(area)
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
  // Pointer feedback stays on the input clock. Eye tracking shares the room clock.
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
reduced.addEventListener('change', layout)
window.addEventListener('resize', resize)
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
