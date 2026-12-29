import { fitCase } from './carpet.js?v=15'
import { geometry as dimensions, hitBounds } from './compositions.js?v=15'
import { playmate } from './player.js?v=18'
import { journalForGame } from './welcome.js?v=14'
import { drawPrize } from './ticket.js'
import { placeFurniture } from './furniture.js?v=21'
import { carry } from './carry.js?v=22'
import { navigate, place, close as goHome } from './rooms-panel.js?v=22'
import { controller } from './controller.js?v=23'
import { explore } from './explore.js?v=23'
import { leafThrough } from './daybook.js?v=22'

const root = document.documentElement
const room = document.querySelector('.vista')
const view = room.querySelector('.panorama')
const sunset = view.querySelector('img')
const box = room.querySelector('.floor-case')
const toggle = room.querySelector('[data-player-switch]')
const big = room.querySelector('[data-pet]')
const canvas = document.querySelector('[data-companion]')
const stop = room.querySelector('.line-stop')
const ticket = document.querySelector('.ticket')

function ready() {
  const ctx = canvas.getContext('2d')
  if (!ctx || typeof Path2D !== 'function' || !root.dataset.light || !ticket.showModal) return
  const friend = playmate(canvas, toggle)
  big.dataset.tag = '按住来回摸摸头'
  room.querySelector('[data-pad]').dataset.tag = '按住连按 · 左右压手柄'
  const routes = []
  // Start fetching the next document only after someone reaches for the box.
  // The cabinet handles the hash and still works without prefetch support.
  let prepared = false
  function prepare() {
    if (prepared || navigator.connection?.saveData) return
    prepared = true
    const hint = document.createElement('link')
    hint.rel = 'prefetch'
    hint.href = new URL('./game-journal/?embed=loft', location.href).href
    hint.as = 'document'
    document.head.append(hint)
  }
  const moon = view.querySelector('.night img')
  const calendar = room.querySelector('.today')
  const date = calendar.querySelector('time')
  function updateDate() {
    const now = new Date(),
      month = String(now.getMonth() + 1).padStart(2, '0'),
      day = String(now.getDate()).padStart(2, '0')
    date.dateTime = now.getFullYear() + '-' + month + '-' + day
    date.querySelector('small').textContent = Number(month) + ' 月'
    date.querySelector('b').textContent = day
    calendar.title = '蛋白单机日历 · ' + Number(month) + ' 月 ' + Number(day) + ' 日'
  }
  updateDate()
  leafThrough(calendar, updateDate)
  window.addEventListener('pageshow', updateDate)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateDate()
  })
  for (const event of ['pointerenter', 'focus', 'pointerdown'])
    box.addEventListener(event, prepare, { once: true })
  function reprint() {
    const destination = drawPrize(journalForGame(), routes)
    ticket.querySelector('h2').textContent = destination.title
    ticket.querySelector('time').textContent = destination.date
      ? '写于 ' + destination.date.replaceAll('-', '.')
      : '游戏游历'
    ticket.querySelector('a').href = destination.id ? '#written=' + destination.id : '#written'
    ticket.querySelector('section').scrollTop = 0
    if (root.dataset.motion !== 'on') return
    for (const part of ticket.querySelectorAll('h2, .ticket-mark')) {
      part.getAnimations().forEach((a) => a.cancel())
      const stamp = part.matches('.ticket-mark')
      part.animate(stamp
        ? [{ opacity: 0, transform: 'scale(1.58) rotate(-12deg)' },
           { opacity: 1, transform: 'scale(.93)', offset: .76 }, { transform: 'none' }]
        : [{ opacity: .12, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }],
        { duration: stamp ? 200 : 275, delay: stamp ? 165 : 0, fill: 'backwards', easing: 'ease-out' })
    }
  }
  stop.onclick = () => {
    friend?.suspend(true)
    reprint()
    ticket.showModal()
    room.inert = true
  }
  ticket.querySelector('header button').onclick = () => ticket.close()
  ticket.querySelector('footer button').onclick = reprint
  ticket.querySelector('footer a').onclick = () => ticket.close()
  ticket.addEventListener('click', (e) => {
    if (e.target === ticket) ticket.close()
  })
  ticket.addEventListener('close', () => {
    if (ticket.open) return
    room.inert = false
    friend?.suspend(false)
    stop.focus({ preventScroll: true })
  })
  function position() {
    const area = dimensions(view)
    const { plan } = area
    const hit = hitBounds(plan)
    function fit(selector, cx, cy, ww, hh) {
      const a = room.querySelector(selector)
      const w = Math.max(36, ww * area.scale)
      let h = Math.max(36, hh * area.scale)
      let left = view.offsetLeft + area.x + cx * area.scale - w / 2
      let top = view.offsetTop + area.y + cy * area.scale - h / 2
      // The glass may begin under the last line of the title on short screens.
      // Trim only the obscured strip. Keep the whole rest of the TV clickable.
      if (selector === '.stereo') {
        const edge =
          room.querySelector('.welcome p').getBoundingClientRect().bottom - room.getBoundingClientRect().top
        const overlap = Math.max(0, edge - top)
        top += overlap
        h -= overlap
      }
      if (selector === '.today' && plan.w === plan.h && room.clientWidth < 465) top -= 14
      if (selector === '.collection') left = Math.min(left, room.clientWidth - w)
      a.hidden =
        !(sunset.naturalWidth || moon.naturalWidth) ||
        h < 28 ||
        top + h < 24 ||
        top > room.clientHeight - 23 ||
        left + w < 27 ||
        left > room.clientWidth - 29
      Object.assign(a.style, {
        left: left + 'px',
        top: top + 'px',
        width: w + 'px',
        height: h + 'px',
      })
    }
    fit('.line-stop', ...hit.bridge)
    fit('.floor-case', ...hit.box)
    if (typeof DOMMatrix !== 'undefined') fitCase(view, area, plan)
    fit('.tea', ...hit.tea)
    if (!room.querySelector('.speaker').hidden) fit('[data-headphones]', ...plan.headphones)
    fit('.collection', ...plan.shelf)
    fit('.today', ...plan.calendar)
    calendar.style.setProperty('--unit', Math.max(31, area.scale * plan.calendar[2]) + 'px')
    fit('.stereo', ...hit.screen)
    placeFurniture(area, view)
  }
  const geometry = new ResizeObserver(position)
  geometry.observe(view)
  geometry.observe(room)
  geometry.observe(room.querySelector('.welcome p'))
  window.addEventListener('resize', position)
  sunset.addEventListener('load', position)
  sunset.addEventListener('error', position)
  moon.addEventListener('load', position)
  document.fonts.ready.then(position)
  position()

  carry(room, friend, navigate, place, goHome)
  explore(room, view)
  controller()
  const slot = room.querySelector('.console-slot')
  view.addEventListener('loft:cartridge', (ev) => {
    if (!ev.detail?.insert || root.dataset.motion !== 'on') return
    slot.getAnimations().filter((a) => a.id === 'load-game').forEach((a) => a.cancel())
    slot.animate([
      { boxShadow: '0 0 0 0 #61dfff00', background: 'transparent' },
      { boxShadow: '0 0 20px 2px #6bc9f8a8', background: '#6bc9f838', offset: .3 },
      { boxShadow: '0 0 0 1px #def8ff00', background: 'transparent' },
    ], { id: 'load-game', duration: 910, delay: 300, easing: 'ease-out' })
  })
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
  for (const name of ['near-x', 'near-y', 'light-x', 'light-y', 'far-x', 'far-y'])
    view.style.removeProperty('--' + name)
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
    for (const name of ['near-x', 'near-y', 'light-x', 'light-y', 'far-x', 'far-y'])
      view.style.removeProperty('--' + name)
  }
}
document.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType !== 'mouse' || root.dataset.motion !== 'on') return
    pending = e
    if (!spotlight) spotlight = requestAnimationFrame(illuminate)
  },
  { passive: true }
)
new MutationObserver(flatten).observe(root, { attributes: true, attributeFilter: ['data-motion'] })
document.documentElement.addEventListener('pointerleave', flatten)
window.addEventListener('blur', flatten)
window.addEventListener('resize', flatten)
window.addEventListener('scroll', flatten, { passive: true })
