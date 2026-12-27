import { coverFrame } from './paint.js'
import { playmate } from './player.js'
import { createArcade } from './arcade.js'
import { journalForGame } from './welcome.js?v=3'
import { drawPrize } from './round.js'

const root = document.documentElement
const room = document.querySelector('.vista')
const view = room.querySelector('.panorama')
const sunset = view.querySelector('img')
const box = room.querySelector('[data-play]')
const toggle = room.querySelector('[data-player-switch]')
const big = room.querySelector('[data-pet]')
const pad = room.querySelector('[data-pad]')
const canvas = document.querySelector('[data-companion]')
const dialog = document.querySelector('.pocket-game')
const portrait = matchMedia('(max-width:640px)')
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const stop = room.querySelector('.line-stop')
const ticket = document.querySelector('.ticket')

function ready() {
  const ctx = canvas.getContext('2d')
  if (!ctx || typeof Path2D !== 'function' || !root.dataset.light || !dialog.showModal) return
  const friend = playmate(canvas, toggle)
  const arcade = createArcade(dialog, journalForGame)
  const routes = []
  function reprint() {
    const destination = drawPrize(journalForGame(), routes)
    ticket.querySelector('h2').textContent = destination.title
    ticket.querySelector('time').textContent = destination.date
      ? '写于 ' + destination.date.replaceAll('-', '.')
      : '游戏游历'
    ticket.querySelector('a').href = destination.href
    if (!reduced.matches && root.dataset.motion !== 'off')
      ticket.querySelector('section').animate(
        [
          { transform: 'perspective(800px) rotateX(-28deg) translateY(-10px)', opacity: 0.28 },
          { transform: 'perspective(800px) rotateX(0) translateY(0)', opacity: 1 },
        ],
        { duration: 380, easing: 'cubic-bezier(.2,.75,.3,1)' }
      )
  }
  stop.onclick = () => {
    friend.suspend(true)
    ticket.showModal()
    room.inert = true
    reprint()
  }
  ticket.querySelector('header button').onclick = () => ticket.close()
  ticket.querySelector('footer button').onclick = reprint
  ticket.addEventListener('click', (e) => {
    if (e.target === ticket) ticket.close()
  })
  ticket.addEventListener('close', () => {
    if (ticket.open || dialog.open) return
    room.inert = false
    friend.suspend(false)
    stop.focus({ preventScroll: true })
  })
  function open() {
    if (dialog.open) return
    friend.suspend(true)
    room.dispatchEvent(new Event('playround'))
    try {
      arcade.open()
      room.inert = true
    } catch (error) {
      if (dialog.open) dialog.close()
      friend.suspend(false)
      console.warn('小游戏暂时无法打开', error)
    }
  }
  dialog.addEventListener('close', () => {
    if (dialog.open || ticket.open) return
    if (location.hash === '#arcade')
      history.replaceState(history.state, '', location.pathname + location.search)
    room.inert = false
    friend.suspend(false)
    box.focus({ preventScroll: true })
  })
  function position() {
    const narrow = portrait.matches
    const [cx, cy, width, height] = narrow ? [266, 1286, 188, 128] : [914, 712, 192, 106]
    const area = coverFrame(
      view.clientWidth,
      view.clientHeight,
      getComputedStyle(sunset).objectPosition,
      narrow
    )
    const [bridgeX, bridgeY] = narrow ? [385, 1037] : [1010, 481]
    const bw = (narrow ? 324 : 371) * area.scale
    const bh = Math.max(37, 68 * area.scale)
    const left = view.offsetLeft + area.x + bridgeX * area.scale - bw * 0.5
    const top = view.offsetTop + area.y + bridgeY * area.scale - bh * 0.5
    const doors = room.querySelector('.doors a:last-child').getBoundingClientRect()
    const title = room.querySelector('.welcome p').getBoundingClientRect()
    const edge = room.getBoundingClientRect().top
    const gap = top > doors.bottom - edge || top + bh < doors.top - edge ? 0 : doors.right - left + 9
    const inset = top > title.bottom - edge || top + bh < title.top - edge ? 0 : title.right - left + 8
    const crop = Math.max(0, gap, inset)
    Object.assign(stop.style, {
      left: left + crop + 'px',
      top: top + 'px',
      width: Math.max(0, bw - crop) + 'px',
      height: bh + 'px',
    })
    stop.hidden = bw - crop < 34 || !sunset.naturalWidth
    const w = Math.max(58, width * area.scale),
      h = Math.max(42, height * area.scale)
    const x = view.offsetLeft + area.x + cx * area.scale - w * 0.5
    const y = view.offsetTop + area.y + cy * area.scale - h * 0.5
    const cta = room.querySelector('.doors').getBoundingClientRect()
    const cut =
      y + h * 0.5 > room.clientHeight - 5 ||
      x < 16 ||
      x + w > room.clientWidth - 16 ||
      (x + room.getBoundingClientRect().left < cta.right + 4 &&
        room.getBoundingClientRect().top + y - 37 < cta.bottom + 3)
    box.toggleAttribute('data-corner', cut || !sunset.naturalWidth)
    Object.assign(box.style, {
      left: x + 'px',
      top: Math.min(y, room.clientHeight - h - 1) + 'px',
      width: w + 'px',
      height: h + 'px',
    })
    box.hidden = false
    box.title = big.hidden ? '玩一局接卡带' : '点开游戏，或把游戏盒拖给蛋白'
  }
  const geometry = new ResizeObserver(position)
  geometry.observe(view)
  geometry.observe(room)
  geometry.observe(room.querySelector('.doors'))
  sunset.addEventListener('load', position)
  sunset.addEventListener('error', position)
  let drag = null,
    block = false
  function cancel() {
    pad.classList.remove('waiting')
    big.classList.remove('waiting')
    box.removeAttribute('data-dragging')
    friend.carry(false)
    drag = null
  }
  box.addEventListener('pointerdown', (e) => {
    block = false
    if (big.hidden || reduced.matches || !e.isPrimary || e.button !== 0) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false }
    box.setPointerCapture(e.pointerId)
  })
  box.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.active && Math.hypot(dx, dy) < 8) return
    if (!drag.active) {
      box.setAttribute('data-dragging', '')
      drag.active = true
      friend.carry(true)
      const dest = pad.hidden ? big : pad
      dest.classList.add('waiting')
    }
    box.style.setProperty('--drag-x', dx + 'px')
    box.style.setProperty('--drag-y', dy + 'px')
  })
  box.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    if (!drag.active) {
      drag = null
      return
    }
    const over = [big, pad].some((el) => {
      if (el.hidden) return false
      const r = el.getBoundingClientRect()
      return (
        e.clientX >= r.left - 9 &&
        e.clientX <= r.right + 9 &&
        e.clientY >= r.top - 9 &&
        e.clientY <= r.bottom + 9
      )
    })
    block = true
    cancel()
    if (over) open()
  })
  for (const event of ['lostpointercapture', 'pointercancel'])
    box.addEventListener(event, () => {
      if (drag) cancel()
    })
  window.addEventListener('blur', () => {
    if (drag) cancel()
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drag) {
      block = true
      cancel()
    }
  })
  box.addEventListener('click', (e) => {
    if (e.detail > 0 && block) {
      block = false
      return
    }
    open()
  })
  position()
  const launch = () => {
    if (location.hash === '#arcade') open()
    else if (dialog.open) dialog.close()
  }
  window.addEventListener('hashchange', launch)
  launch()
}
ready()

// Keep picture frames, links and line boxes stable. Light moves across the
// print, while the clickable container stays where it was laid out.
let lifted = null,
  spotlight = 0,
  pending = null
function flatten() {
  if (lifted) lifted.removeAttribute('data-lift')
  lifted = null
  pending = null
  view.removeAttribute('data-depth')
  for (const name of ['near-x', 'near-y', 'light-x', 'light-y']) view.style.removeProperty('--' + name)
}
function illuminate() {
  spotlight = 0
  if (!pending) return
  const { target, clientX, clientY } = pending
  if (!target.isConnected) return flatten()
  const frame = target.closest('.now-game, .photo, .tearoff, .mod-photo, .pen')
  const surface = frame?.matches('.now-game') ? frame.querySelector('.now-art') : frame
  if (lifted && lifted !== surface) lifted.removeAttribute('data-lift')
  lifted = surface
  if (surface) {
    const rect = frame.getBoundingClientRect()
    const x = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1))
    const y = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1))
    const strength = frame.classList.contains('photo') ? 4 : 8
    lifted.style.setProperty('--tip-x', x * strength + 'deg')
    lifted.style.setProperty('--tip-y', -y * strength + 'deg')
    lifted.style.setProperty('--cast', -x * 10 + 'px')
    lifted.style.setProperty('--spot', 50 + x * 47 + y * 8 + '%')
    lifted.setAttribute('data-lift', '')
  }
  if (room.contains(target) && !room.inert && !big.hidden) {
    const rect = room.getBoundingClientRect()
    const x = (2 * (clientX - rect.left)) / rect.width - 1
    const y = (2 * (clientY - rect.top)) / rect.height - 1
    view.toggleAttribute('data-depth', true)
    view.style.setProperty('--far-x', x * 2.7 + 'px')
    view.style.setProperty('--far-y', y * 1.5 + 'px')
    view.style.setProperty('--near-x', -5 * x + 'px')
    view.style.setProperty('--near-y', -3 * y + 'px')
    view.style.setProperty('--light-x', -13 * x + 'px')
    view.style.setProperty('--light-y', -9 * y + 'px')
  } else if (view.hasAttribute('data-depth')) {
    view.removeAttribute('data-depth')
    for (const name of ['near-x', 'near-y', 'light-x', 'light-y']) view.style.removeProperty('--' + name)
  }
}
document.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType !== 'mouse' || reduced.matches || root.dataset.motion !== 'on') return
    pending = e
    if (!spotlight) spotlight = requestAnimationFrame(illuminate)
  },
  { passive: true }
)
new MutationObserver(flatten).observe(root, { attributes: true, attributeFilter: ['data-motion'] })
reduced.addEventListener('change', flatten)
document.documentElement.addEventListener('pointerleave', flatten)
window.addEventListener('blur', flatten)
window.addEventListener('resize', flatten)
window.addEventListener('scroll', flatten, { passive: true })
