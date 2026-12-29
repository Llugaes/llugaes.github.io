import { byId, byStation, channels, featured, filmLabel, stationId } from './programs.js?v=15'
import { art, books, boxLink, number, original, validId } from './collection.js?v=15'
import { tuneTelevision } from './trailer.js?v=15'
import { journalForGame, loadingLibrary } from './welcome.js?v=14'
import { cue } from './sound.js?v=16'

const scene = document.querySelector('.vista')
const view = scene.querySelector('.panorama')
const frame = scene.querySelector('.framed img')
const box = scene.querySelector('.floor-case')
const originalPrint = frame.getAttribute('src')
const tv = scene.querySelector('.stereo')
const key = 'loft-now-showing-v1'
const motion = () => document.documentElement.dataset.motion === 'on'
const settings = (() => {
  try { return { ...JSON.parse(sessionStorage.getItem(key)) } } catch { return {} }
})()
const url = new URL(location.href)
const selection = url.searchParams.get('play')
const requested = byStation.get(selection)
const gameLink = validId(selection) && /^(steam|psn|switch)-/.test(selection)
const visiting = /^(day|night)(-rain)?$/.test(url.searchParams.get('bay'))
if (visiting || gameLink) {
  // Only known catalog IDs may resolve to an image or movie. These fields
  // are never interpreted as external resource URLs or arbitrary selectors.
  const read = (name) => validId(url.searchParams.get(name)) ? url.searchParams.get(name) : ''
  Object.assign(settings, {
    current: requested?.gameId || (gameLink ? selection : original), inserted: true, rotation: true,
    program: channels.indexOf(requested), wall: visiting ? read('wall') : '', photo: visiting ? read('photo') : '',
  })
  if (visiting) for (const param of ['bay','wall','photo']) url.searchParams.delete(param)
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
const programs = books(null, prints)
let catalog = programs
let current = original, photo = '', wall = '', program = 0
let rotation = settings.rotation !== false
let inserted = false
let lastShot = 0
const next = (n, total) => (n % total + total) % total
export const library = () => catalog
export const lookup = (id) => catalog.find((g) => g.id === id)
export const presented = () => lookup(current) || lookup(original) || catalog[0]
export const station = () => program
export const cycling = () => rotation && !inserted
export const wallGame = () => lookup(wall) || presented()
export const pinned = () => Boolean(wall)
export const onWall = () => wallGame()?.shots.find((s) => s.id === photo)
export function roomLink() {
  const link = new URL(location.href)
  link.search = link.hash = ''
  const root = document.documentElement
  const bay = root.dataset.light === 'off' ? 'night' : 'day'
  link.searchParams.set('bay', bay + (motion() && root.hasAttribute('data-rain') ? '-rain' : ''))
  link.searchParams.set('play', channels[program] ? stationId(channels[program]) : presented().id)
  if (wall && lookup(wall)) {
    link.searchParams.set('wall', wall)
    if (onWall()) link.searchParams.set('photo', photo)
  }
  return link.href
}
export const print = () => onWall()?.url || (wallGame().id === original ? originalPrint : art(wallGame().id))
function save() {
  try { sessionStorage.setItem(key, JSON.stringify({ current, program, photo, wall, rotation, inserted })) } catch {}
}
export function cycle(value) {
  inserted = false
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
  a.draggable = false
  a.dataset.game = film.gameId
  a.setAttribute('aria-label', '从书架抽出《' + film.title + '》')
  a.dataset.tag = film.title + ' · 拖到主机或画框'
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

function paintWall() {
  const g = wallGame()
  const link = frame.closest('a')
  const isShot = !!onWall()
  link.classList.toggle('landscape-print', isShot)
  link.dataset.game = g.id
  const src = print()
  if (frame.getAttribute('src') !== src) frame.src = src
  frame.alt = g.title + (isShot ? ' 游戏截图' : ' 游戏挂画')
  link.setAttribute('aria-label', '看墙上的《' + g.title + '》' + (isShot ? '截图' : '挂画'))
  link.dataset.tag = g.shots.length ? (isShot ? '墙上的相片' : '游戏挂画') + ' · 滚轮换画' : '墙上的画 · ' + g.title
}
function swap(el) {
  if (!el || !motion()) return
  el.getAnimations().filter((a) => a.id === 'swap').forEach((a) => a.cancel())
  el.animate([{ translate: '0 -9px', rotate: '-5deg', opacity: 0.28 },
    { translate: '0 0', rotate: '2deg', opacity: 1, offset: 0.65 },
    { translate: '0 0', rotate: '0deg' }], { id: 'swap', duration: 560, easing: 'ease-out' })
}
// A deliberately hung print belongs to the wall. Neither its caption nor the
// TV playhead should drift when its neighbour changes. Empty id follows the TV.
export function hang(id = '', shot = '') {
  const g = id ? lookup(id) : presented()
  if (!g || (shot && !g.shots.some((s) => s.id === shot))) return false
  wall = id
  photo = shot
  paintWall()
  swap(frame.closest('a'))
  save()
  window.dispatchEvent(new Event('loft:print'))
  return true
}
function label() {
  const g = presented()
  if (!g) return
  box.inert = false
  view.removeAttribute('data-looking-up')
  const film = channels[program]
  const mark = film ? program >= featured.length ? '点播' : (film.src ? '实录' : 'PV') + ' ' + number(program + 1) : '收藏'
  tuning.querySelector('b').textContent = mark
  tuning.querySelector('span').textContent = g.title
  tv.dataset.tag = (film ? filmLabel(film) : '游戏画面') + ' · ' + g.title
  tv.setAttribute('aria-label', '放大电视，' + tv.dataset.tag)
  box.href = boxLink(g.id)
  box.setAttribute('aria-label', '打开地上的《' + g.title + '》游戏盒')
  box.dataset.tag = '开盒 · ' + g.title
  const jacket = view.querySelector('.rug-model')
  if (jacket) {
    jacket.toggleAttribute('data-title', g.id !== original)
    jacket.style.setProperty('--jacket', 'url("' + g.jacket + '")')
  }
  paintWall()
  spines.forEach((s) => s.toggleAttribute('data-on', s.hash === '#shelf=' + g.id))
  const favorite = g.shots[0]
  box.dataset.photo = g.id === original ? './loft/frames/steam-3814504880.webp' : favorite?.url || film?.poster || g.cover
  const pictures = g.shots.length ? g.shots.map((s) => s.url) : [g.cover]
  if (!film) {
    view.dataset.stills = JSON.stringify(pictures)
    view.dataset.jacket = g.jacket
  } else {
    view.dataset.stills = JSON.stringify(film.src ? [film.poster] : [favorite?.url || g.cover, ...pictures.slice(1)])
    delete view.dataset.jacket
  }
  view.dataset.showing = g.id
  view.dataset.channel = String(program)
  view.dispatchEvent(new Event('loft:repaint'))
  window.dispatchEvent(new Event('loft:change'))
}
frame.addEventListener('error', () => {
  const g = wallGame()
  if (frame.getAttribute('src') !== g.jacket && frame.getAttribute('src') !== originalPrint) frame.src = g.jacket
})
function air(id, index, play, pin = false, remember = true) {
  const g = lookup(id)
  if (!g) return false
  restored = true
  const changed = current !== id
  current = id
  inserted = pin
  program = index
  tuneTelevision(channels[program] || null, { play })
  label()
  if (remember) save()
  if (changed) {
    if (!wall) swap(frame.closest('a'))
    swap(view.querySelector('.rug-model'))
  }
  return true
}
export function exhibit(id, play = false) {
  const g = lookup(id)
  if (!g) return false
  return air(g.id, channels.indexOf(g.film), play, true)
}
export function switchTo(i, play = false, pin = false) {
  const index = next(i, channels.length)
  return air(channels[index].gameId, index, play, pin)
}
export function dialIndex(step) {
  // The requested game occupies the extra slot before the first preset.
  const outside = program < 0 || program >= featured.length
  return outside ? (step > 0 ? 0 : featured.length - 1) : next(program + step, featured.length)
}
const hop = (step, play = false) => switchTo(dialIndex(step), play)
function refresh() {
  const snapshot = journalForGame()
  const fresh = snapshot ? books(snapshot, prints) : programs
  const pending = loadingLibrary() && snapshot?.mode !== 'live'
  if (fresh.length) {
    // The site's recordings and dial work even when an older cached shelf
    // predates a game and the live journal fails. Live data is authoritative.
    if (snapshot && snapshot.mode !== 'live') {
      const seen = new Set(fresh.map((g) => g.id))
      for (const disc of programs) if (!seen.has(disc.id)) fresh.push(disc)
    }
    catalog = fresh
  }
  const saved = lookup(settings.current)
  if (!restored) {
    if (!saved && validId(settings.current) && pending) {
      // A still-only game has no station in the initial, video-only list.
      // Don't start a different film while its jacket is on the way.
      box.inert = true
      view.setAttribute('data-looking-up', '')
      tuneTelevision(null)
      return
    }
    restored = true
    if (saved) {
      const index = channels[settings.program]?.gameId === saved.id ? settings.program : channels.indexOf(saved.film)
      photo = validId(settings.photo) ? settings.photo : ''
      wall = validId(settings.wall) ? settings.wall : photo ? saved.id : ''
      air(saved.id, index, false, settings.inserted === true, !visiting)
      return
    }
    if (validId(settings.current)) {
      tuneTelevision(channels[program])
      if (gameLink) {
        showTag(tv, '柜里暂时找不到这一盒')
        setTimeout(() => hideTag(), 3200)
      }
    }
  }
  if (!lookup(current) && lookup(original)) return air(original, 0, false)
  label()
}
let restored = false
refresh()
window.addEventListener('loft:library', refresh)
window.addEventListener('loft:no-signal', (ev) => {
  if (!cycling() || ev.detail !== current || program >= featured.length || document.querySelector('dialog[open]')) return
  const backup = channels.findIndex((show) => show.src && lookup(show.gameId))
  if (backup >= 0) switchTo(backup)
})
window.addEventListener('loft:ended', (ev) => {
  if (cycling() && ev.detail === current && !document.hidden) hop(1, !!document.querySelector('.loft-panel-video'))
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
  if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return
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
  if (rack.inert) {
    const cabinet = scene.querySelector('.collection')
    const right = cabinet.offsetLeft + cabinet.offsetWidth
    const start = Math.max(0, left(sx) - 3)
    cabinet.style.left = start + 'px'
    cabinet.style.width = Math.max(36, right - start) + 'px'
  }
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
  '[data-pet]': '摸摸蛋白', '[data-pad]': '按住手柄 · 帮蛋白连按',
}
for (const [selector, text] of Object.entries(signs)) scene.querySelector(selector).dataset.tag = text
export function showTag(target, message) {
  if (!target || document.querySelector('dialog[open]')) return
  if (!message && target === tv && tuning.offsetWidth) return
  display.textContent = message || target.dataset.tag
  const rect = target.getBoundingClientRect()
  const bounds = scene.getBoundingClientRect()
  const center = rect.left - bounds.left + rect.width / 2
  const half = display.offsetWidth / 2 + 10
  display.style.left = Math.min(bounds.width - half, Math.max(half, center)) + 'px'
  const gap = document.documentElement.hasAttribute('data-player') ? (innerWidth < 800 ? 93 : 122) : 10
  const clearance = target === box ? Math.max(gap, rect.height * .78) : gap
  const top = rect.top - bounds.top - clearance
  const min = document.querySelector('.mast.over').offsetHeight + 42
  const below = Math.min(bounds.height - 9, rect.bottom - bounds.top + 48)
  display.style.top = (top < min ? below : top) + 'px'
  display.classList.add('show')
}
export const hideTag = () => display.classList.remove('show')
for (const target of scene.querySelectorAll('[data-tag]')) {
  target.addEventListener('pointerenter', (ev) => {
    if (ev.pointerType !== 'touch' && !scene.hasAttribute('data-lifting')) showTag(target)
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

// The print has a front cover and a stack of the owner's actual screenshots.
// Changing the print must leave the current video and playback time alone.
const picture = frame.closest('a')
function turnPrint(step) {
  const game = wallGame()
  if (!game?.shots.length) return false
  const stack = ['', ...game.shots.map((s) => s.id)]
  const index = Math.max(0, stack.indexOf(photo))
  hang(game.id, stack[next(index + step, stack.length)])
  cue('sheet', .23, -.32)
  showTag(picture)
  return true
}
let spun = -Infinity
picture.addEventListener('wheel', (ev) => {
  if (ev.ctrlKey || ev.metaKey || !ev.deltaY || !wallGame()?.shots.length) return
  ev.preventDefault()
  if (performance.now() - spun < 340) return
  spun = performance.now()
  turnPrint(Math.sign(ev.deltaY))
}, { passive: false })
picture.addEventListener('keydown', (ev) => {
  if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return
  if (['ArrowRight', 'ArrowLeft'].includes(ev.key) && turnPrint(ev.key === 'ArrowRight' ? 1 : -1))
    ev.preventDefault()
})
let start
picture.addEventListener('touchstart', (ev) => {
  start = ev.touches.length === 1 ? ev.touches[0] : null
}, { passive: true })
picture.addEventListener('touchend', (ev) => {
  if (!start || ev.touches.length) return
  const end = ev.changedTouches[0]
  const dx = start.clientX - end.clientX
  if (Math.abs(dx) > Math.max(23, Math.abs(start.clientY - end.clientY) * 1.35) && turnPrint(Math.sign(dx))) {
    if (ev.cancelable) ev.preventDefault()
    hideTag()
  }
  start = null
}, { passive: false })
