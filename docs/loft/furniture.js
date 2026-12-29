import { byId, channels } from './programs.js?v=14'
import { art, books, boxLink, number, original, validId } from './collection.js?v=14'
import { tuneTelevision } from './trailer.js?v=14'
import { journalForGame } from './welcome.js?v=14'

const scene = document.querySelector('.vista')
const view = scene.querySelector('.panorama')
const frame = scene.querySelector('.framed img')
const box = scene.querySelector('.floor-case')
const originalPrint = frame.getAttribute('src')
const tv = scene.querySelector('.stereo')
const key = 'loft-now-showing-v1'
const motion = () => document.documentElement.dataset.motion === 'on'
const settings = (() => {
  try { return JSON.parse(sessionStorage.getItem(key)) || {} } catch { return {} }
})()
const url = new URL(location.href)
const requested = byId.get(url.searchParams.get('play'))
if (requested) {
  url.searchParams.delete('play')
  try { history.replaceState(history.state, '', url.href) } catch {}
}
const prints = [...document.querySelectorAll('.reel figure')].map((row) => ({
  id: row.querySelector('img').getAttribute('src').split('/').pop().split('.')[0],
  gameId: row.querySelector('h3 a').hash.slice(6),
  title: row.querySelector('h3').textContent,
  url: row.querySelector('img').getAttribute('src'),
  date: row.querySelector('figcaption span').textContent,
  caption: row.querySelector('p')?.textContent || '',
}))
let catalog = books(journalForGame(), prints)
let current = original, photo = '', program = 0
let rotation = settings.rotation !== false
let lastShot = 0
const next = (n, total) => (n % total + total) % total
export const library = () => catalog
export const lookup = (id) => catalog.find((g) => g.id === id)
export const presented = () => lookup(current) || lookup(original) || catalog[0]
export const station = () => program
export const cycling = () => rotation
export const onWall = () => presented().shots.find((s) => s.id === photo)
export const print = () => onWall()?.url || (current === original ? originalPrint : art(current))
function save() {
  try { sessionStorage.setItem(key, JSON.stringify({ current, program, photo, rotation })) } catch {}
}
export function cycle(value) {
  rotation = value
  save()
}

const tuning = document.createElement('div')
tuning.className = 'tuning'
tuning.innerHTML = '<button type="button" aria-label="上一个频道" data-channel-step="-1">‹</button>' +
  '<a href="#tv"><b></b><span></span></a>' +
  '<button type="button" aria-label="下一个频道" data-channel-step="1">›</button>'
scene.append(tuning)
const rack = document.createElement('div')
rack.className = 'painted-rack'
const spines = [4115450, 1030300, 4225980, 3681010, 2638890, 3357650].map((id) => {
  const film = byId.get('steam-' + id)
  const a = document.createElement('a')
  a.href = '#shelf=' + film.gameId
  a.setAttribute('aria-label', '从书架抽出《' + film.title + '》')
  a.dataset.tag = film.title
  a.style.setProperty('--spine', 'url("' + art(film.gameId) + '")')
  rack.append(a)
  return a
})
scene.append(rack)
const display = document.createElement('div')
display.className = 'room-sign'
display.setAttribute('aria-hidden', 'true')
scene.append(display)
const stack = document.createElement('a')
stack.className = 'piece stack'
stack.href = '#playing'
stack.setAttribute('aria-label', '地毯上的游戏堆，看看最近在玩')
scene.append(stack)
const album = document.createElement('a')
album.className = 'piece camera-roll'
album.href = '#frames'
album.setAttribute('aria-label', '翻看游戏相册')
scene.append(album)
const consoleSlot = document.createElement('a')
consoleSlot.className = 'piece console-slot'
consoleSlot.href = '#shelf'
consoleSlot.setAttribute('aria-label', '从主机选一款游戏放进客厅')
scene.append(consoleSlot)

function label() {
  const g = presented()
  if (!g) return
  const film = channels[program]
  const mark = film ? (film.src ? '实录' : 'PV') + ' ' + number(program + 1) : '收藏'
  tuning.querySelector('b').textContent = mark
  tuning.querySelector('span').textContent = g.title
  tv.dataset.tag = (film?.src ? '我的实录' : film ? '游戏预告' : '游戏画面') + ' · ' + g.title
  tv.setAttribute('aria-label', '放大电视，' + tv.dataset.tag)
  box.href = boxLink(g.id)
  box.setAttribute('aria-label', '打开地上的《' + g.title + '》游戏盒')
  box.dataset.tag = '开盒 · ' + g.title
  box.style.setProperty('--jacket', 'url("' + g.jacket + '")')
  const jacket = view.querySelector('.rug-model')
  if (jacket) {
    jacket.toggleAttribute('data-title', g.id !== original)
    jacket.style.setProperty('--jacket', 'url("' + g.jacket + '")')
  }
  const printSrc = print()
  const isShot = !!onWall()
  const link = frame.closest('a')
  link.classList.toggle('landscape-print', isShot)
  if (frame.getAttribute('src') !== printSrc) frame.src = printSrc
  frame.alt = g.title + (isShot ? ' 游戏截图' : ' 游戏挂画')
  link.setAttribute('aria-label', '看墙上的《' + g.title + '》' + (isShot ? '截图' : '挂画'))
  link.dataset.tag = isShot ? '墙上的相片' : '墙上的画 · ' + g.title
  spines.forEach((s) => s.toggleAttribute('data-on', s.hash === '#shelf=' + g.id))
  const favorite = g.shots.find((s) => s.id === photo) || g.shots[0]
  box.dataset.photo = g.id === original && !photo ? './loft/frames/steam-3814504880.webp' : favorite?.url || film?.poster || g.cover
  const photos = [favorite, ...g.shots.filter((s) => s !== favorite)].filter(Boolean)
  const pictures = photos.length ? photos.map((s) => s.url) : [g.cover]
  if (!film) {
    view.dataset.stills = JSON.stringify(pictures)
    view.dataset.jacket = g.jacket
  } else {
    view.dataset.stills = JSON.stringify([film.poster])
    delete view.dataset.jacket
  }
  view.dataset.showing = g.id
  view.dataset.channel = String(program)
  view.dispatchEvent(new Event('loft:repaint'))
  window.dispatchEvent(new Event('loft:change'))
}
frame.addEventListener('error', () => {
  const g = presented()
  if (frame.getAttribute('src') !== g.jacket && frame.getAttribute('src') !== originalPrint) frame.src = g.jacket
})
function air(id, index, still, play) {
  const g = lookup(id)
  if (!g) return false
  restored = true
  const changed = current !== id || photo !== still || program !== index
  current = id
  photo = still
  program = index
  tuneTelevision(channels[program] || null, { play })
  label()
  save()
  if (changed && motion()) {
    for (const el of [frame.closest('a'), view.querySelector('.rug-model')]) {
      if (!el) continue
      el.getAnimations().filter((a) => a.id === 'swap').forEach((a) => a.cancel())
      el.animate([{ translate: '0 -9px', rotate: '-5deg', opacity: 0.28 },
        { translate: '0 0', rotate: '2deg', opacity: 1, offset: 0.65 },
        { translate: '0 0', rotate: '0deg' }], { id: 'swap', duration: 560, easing: 'ease-out' })
    }
  }
  return true
}
export function exhibit(id, shot = '', play = false) {
  const g = lookup(id)
  if (!g) return false
  if (shot) rotation = false
  return air(g.id, channels.indexOf(g.film), shot, play)
}
export function switchTo(i, play = false) {
  const index = next(i, channels.length)
  return air(channels[index].gameId, index, '', play)
}
export function hop(step, play = false) {
  return switchTo(program < 0 ? (step > 0 ? 0 : channels.length - 1) : program + step, play)
}
function refresh() {
  const fresh = books(journalForGame(), prints)
  if (fresh.length) catalog = fresh
  if (!lookup(current) && lookup(original)) air(original, 0, '', false)
  const saved = lookup(settings.current)
  if (!restored && (saved || !validId(settings.current) || journalForGame())) {
    restored = true
    if (saved) {
      const index = channels[settings.program]?.gameId === saved.id ? settings.program : channels.indexOf(saved.film)
      air(saved.id, index, validId(settings.photo) ? settings.photo : '', false)
      return
    }
  }
  label()
}
let restored = false
if (requested) switchTo(channels.indexOf(requested))
refresh()
window.addEventListener('loft:library', refresh)
window.addEventListener('loft:no-signal', (ev) => {
  if (!rotation || ev.detail !== current || document.querySelector('dialog[open]')) return
  const backup = channels.findIndex((show) => show.src && lookup(show.gameId))
  if (backup >= 0) switchTo(backup)
})
window.addEventListener('loft:ended', (ev) => {
  if (rotation && ev.detail === current && !document.hidden) hop(1, !!document.querySelector('.loft-panel-video'))
})
tuning.addEventListener('click', (ev) => {
  const button = ev.target.closest('button')
  if (button) hop(Number(button.dataset.channelStep))
})
tv.addEventListener('wheel', (ev) => {
  if (ev.ctrlKey || ev.metaKey || !motion() || Math.abs(ev.deltaY) < 4) return
  ev.preventDefault()
  if (performance.now() - lastShot < 480) return
  lastShot = performance.now()
  hop(Math.sign(ev.deltaY))
}, { passive: false })
tv.addEventListener('keydown', (ev) => {
  if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
    ev.preventDefault()
    hop(ev.key === 'ArrowRight' ? 1 : -1)
  }
})
let startX, startY
tv.addEventListener('touchstart', (event) => {
  if (event.touches.length === 1) {
    startX = event.touches[0].clientX
    startY = event.touches[0].clientY
  } else startX = null
}, { passive: true })
tv.addEventListener('touchend', (event) => {
  if (startX == null || event.touches.length) return
  const dx = event.changedTouches[0].clientX - startX
  if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(event.changedTouches[0].clientY - startY) * 1.4) {
    if (event.cancelable) event.preventDefault()
    hop(dx < 0 ? 1 : -1)
  }
  startX = null
}, { passive: false })

// The projection uses positions measured in the three original room paintings.
// Each miniature jacket opens the matching physical slot in the full cabinet.
const shelves = {
  1672: { spines: [1495, 464, 89, 55, -4], stack: [624, 819, 120, 64], pictures: [510, 657, 68, 45], slot: [302, 682, 122, 39] },
  1254: { spines: [1111, 675, 79, 45, -4], stack: [425, 1044, 95, 54], pictures: [413, 841, 62, 45], slot: [234, 858, 116, 34] },
  941: { spines: [827, 938, 73, 58, -5], stack: [129, 1375, 107, 70], pictures: [409, 1140, 53, 52], slot: [231, 1155, 108, 33] },
}
export function placeFurniture({ plan, scale, x, y }, panorama) {
  const { spines: [sx, sy, sw, sh, slant], stack: pile, pictures } = shelves[plan.w]
  const left = (u) => panorama.offsetLeft + x + u * scale
  const top = (v) => panorama.offsetTop + y + v * scale
  const hot = (a, [cx, cy, w, h]) => {
    const width = Math.max(31, w * scale)
    const height = Math.max(32, h * scale)
    Object.assign(a.style, { left: left(cx) - width / 2 + 'px', top: top(cy) - height / 2 + 'px',
      width: width + 'px', height: height + 'px' })
  }
  hot(stack, pile)
  hot(album, pictures)
  hot(consoleSlot, shelves[plan.w].slot)
  Object.assign(rack.style, { left: left(sx) + 'px', top: top(sy) + 'px',
    width: sw * scale + 'px', height: sh * scale + 'px',
    transform: 'skewY(' + slant + 'deg)' })
  rack.inert = sw * scale < spines.length * 8 || matchMedia('(pointer:coarse)').matches
  const width = Math.max(166, Math.min(306, tv.offsetWidth * 0.88))
  const wide = tv.offsetWidth >= 215 && tv.offsetHeight >= 100 && scene.clientHeight >= 506
  const face = tv.getBoundingClientRect()
  const local = scene.getBoundingClientRect()
  Object.assign(tuning.style, {
    width: width + 'px',
    left: Math.max(6, face.left - local.left + (tv.offsetWidth - width) / 2) + 'px',
    top: face.bottom - local.top - 5 + 'px',
  })
  tuning.classList.toggle('slim', !wide)
  const a = view.querySelector('.rug-model')
  if (a) {
    a.toggleAttribute('data-title', current !== original)
    a.style.setProperty('--jacket', 'url("' + art(current) + '")')
  }
}
const signs = {
  '.collection': '挑一盒游戏', '.stack': '最近在玩', '.camera-roll': '游戏相册', '.console-slot': '主机 · 换游戏',
  '.tea': '翻游戏游历', '.today': '蛋白单机日历', '[data-lamp]': '切换昼夜',
  '[data-pet]': '摸摸蛋白', '[data-pad]': '帮蛋白连按',
}
for (const [selector, text] of Object.entries(signs)) scene.querySelector(selector).dataset.tag = text
function showTag(target) {
  if (!target || document.querySelector('dialog[open]')) return
  if (target === tv && tuning.offsetWidth) return
  display.textContent = target.dataset.tag
  const rect = target.getBoundingClientRect()
  const bounds = scene.getBoundingClientRect()
  const center = rect.left - bounds.left + rect.width / 2
  const half = display.offsetWidth / 2 + 10
  display.style.left = Math.min(bounds.width - half, Math.max(half, center)) + 'px'
  display.style.top = Math.max(36, rect.top - bounds.top - 10) + 'px'
  display.classList.add('show')
}
const hideTag = () => display.classList.remove('show')
for (const target of scene.querySelectorAll('[data-tag]')) {
  target.addEventListener('pointerenter', (ev) => {
    if (ev.pointerType !== 'touch') showTag(target)
  })
  target.addEventListener('pointerleave', hideTag)
  target.addEventListener('focus', () => {
    if (target.matches(':focus-visible')) showTag(target)
  })
  target.addEventListener('blur', hideTag)
}
window.addEventListener('blur', hideTag)
window.addEventListener('resize', hideTag)
scene.addEventListener('click', hideTag)
