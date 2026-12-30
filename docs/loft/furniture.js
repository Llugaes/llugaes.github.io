import { byId, byStation, channels, featured, filmLabel, stationId } from './programs.js?v=15'
import { art, books, boxLink, medium, number, original, validId } from './collection.js?v=31'
import { tuneTelevision, continuousPlayback } from './trailer.js?v=35'
import { journalForGame, loadingLibrary } from './welcome.js?v=14'
import { cue } from './sound.js?v=33'
import { Lineup } from './lineup.js?v=19'
import { surfaceMatrix } from './compositions.js?v=25'
import { readStill, develop } from './stills.js?v=35'
import { wallPlayer } from './wall-reel.js?v=35'
import { cabinetBounds, readBeat } from './pace.js?v=33'

const scene = document.querySelector('.vista')
const view = scene.querySelector('.panorama')
const frame = scene.querySelector('.framed img')
const animateWall = wallPlayer(frame)
const box = scene.querySelector('.floor-case')
const originalPrint = frame.getAttribute('src')
const tv = scene.querySelector('.stereo')
tv.draggable = false
const key = 'loft-now-showing-v1'
const motion = () => document.documentElement.dataset.motion === 'on'
const settings = (() => {
  try { return { ...JSON.parse(sessionStorage.getItem(key)) } } catch { return {} }
})()
const url = new URL(location.href)
const selection = url.searchParams.get('play')
const requested = byStation.get(selection)
// Resolve the two fields together before removing this one-shot visit from
// the address bar. A beat never carries over to a stored or fallback film.
export const intro = !url.hash && !url.searchParams.has('slide') && !url.searchParams.has('ticket') ?
  { channel:requested, index:readBeat(requested,selection,url.searchParams.get('beat')) } : null
const gameLink = validId(selection) && /^(steam|psn|switch)-/.test(selection)
// A posted picture can recall the weather without replacing the receiver's
// ongoing film, queue, wall print or their pause choice.
if (url.hash.startsWith('#post=') && !gameLink && url.searchParams.has('bay')) {
  url.searchParams.delete('bay')
  try { history.replaceState(history.state, '', url.href) } catch {}
}
const visiting = /^(day|night)(-rain)?$/.test(url.searchParams.get('bay'))
if (visiting || gameLink) {
  // Only known catalog IDs may resolve to an image or movie. These fields
  // are never interpreted as external resource URLs or arbitrary selectors.
  const read = (name) => validId(url.searchParams.get(name)) ? url.searchParams.get(name) : ''
  Object.assign(settings, {
    current: requested?.gameId || (gameLink ? selection : original), inserted: true, rotation: true,
    program: channels.indexOf(requested), wall: visiting ? read('wall') : '', photo: visiting ? read('photo') : '',
    still: visiting ? read('still') : '', wallLoop: visiting && url.searchParams.get('loop')==='1',
    upcoming: (url.searchParams.get('next') || '').split('.'), hold: url.searchParams.get('hold') === '1', waiting: '',
  })
  url.searchParams.delete('next')
  url.searchParams.delete('hold')
  if (visiting) for (const param of ['bay','wall','photo','still','loop']) url.searchParams.delete(param)
  url.searchParams.delete('play')
  url.searchParams.delete('beat')
  try { history.replaceState(history.state, '', url.href) } catch {}
}
const prints = [...document.querySelectorAll('.reel figure')].map((row) => ({
  id: row.querySelector('img').getAttribute('src').split('/').pop().split('.')[0],
  gameId: row.querySelector('h3 a').hash.slice(6),
  title: row.querySelector('h3').textContent,
  url: row.querySelector('img').getAttribute('src'),
  date: row.querySelector('figcaption span').textContent.replaceAll('.','-'),
  caption: row.querySelector('p')?.textContent || '',
}))
const programs = books(null, prints)
export const lineup = new Lineup(settings.upcoming, settings.hold)
// A personal replay and a PV can share a box. Remember a deliberate choice
// in this tab. The dial, the physical slot and the rug use the same edition.
const paired = new Map(channels.filter(show => byId.get(show.gameId) !== show).map(show => [show.gameId,show]))
const flipped = new Set(Array.isArray(settings.flipped) ? settings.flipped.filter(id => paired.has(id)) : [])
export const otherSide = id => paired.get(id)
export const discFilm = game => flipped.has(game.id) ? paired.get(game.id) : game.film
function rememberSide(id, show) {
  if (!paired.has(id) || show?.gameId !== id) return false
  if (paired.get(id) === show) flipped.add(id)
  else flipped.delete(id)
  return true
}
export function setSide(id, side) {
  if (!rememberSide(id, byStation.get(side))) return false
  save()
  return true
}
let catalog = programs
let current = original, photo = '', wall = '', program = 0
let still, cancelDevelopment
let wallLoop=false
let rotation = settings.rotation !== false
let inserted = false
let waiting = ''
let lastShot = 0
const next = (n, total) => (n % total + total) % total
export const library = () => catalog
export const lookup = (id) => catalog.find((g) => g.id === id)
export const presented = () => lookup(current) || lookup(original) || catalog[0]
export const station = () => program
export const cycling = () => lineup.first ? !lineup.paused : rotation && !inserted
export const wallGame = () => lookup(wall) || presented()
export const pinned = () => Boolean(wall)
export const onWall = () => wallGame()?.shots.find((s) => s.id === photo)
export const wallStill = () => still
export const loopingWall = () => wallLoop
export function roomLink() {
  const link = new URL(location.href)
  link.search = link.hash = ''
  const root = document.documentElement
  const bay = root.dataset.light === 'off' ? 'night' : 'day'
  link.searchParams.set('bay', bay + (motion() && root.hasAttribute('data-rain') ? '-rain' : ''))
  link.searchParams.set('play', channels[program] ? stationId(channels[program]) : presented().id)
  if (lineup.first) {
    link.searchParams.set('next', lineup.ids.join('.'))
    if (lineup.paused) link.searchParams.set('hold', '1')
  }
  if (wall && lookup(wall)) {
    link.searchParams.set('wall', wall)
    if (still) {
      link.searchParams.set('still', still.token)
      if (wallLoop) link.searchParams.set('loop','1')
    }
    else if (onWall()) link.searchParams.set('photo', photo)
  }
  return link.href
}
export const print = () => still?.url || still?.film.poster || onWall()?.url ||
  (wallGame().id === original ? originalPrint : art(wallGame().id))
function save() {
  try {
    sessionStorage.setItem(key, JSON.stringify({
      current, program, photo, wall, still:still?.token, wallLoop, flipped:[...flipped],
      rotation, inserted, upcoming: lineup.ids, hold: lineup.paused, waiting,
    }))
  } catch {}
}
export function cycle(value) {
  if (lineup.first) return lineup.hold(!value)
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
consoleSlot.draggable = false
consoleSlot.setAttribute('aria-keyshortcuts','E')
scene.append(consoleSlot)

function paintWall(preview) {
  const g = wallGame()
  const link = frame.closest('a')
  const isShot = !!onWall() || !!still
  if (still) link.dataset.still = still.url ? 'ready' : still.state
  else delete link.dataset.still
  link.classList.toggle('landscape-print', isShot)
  link.dataset.game = g.id
  const src = print()
  if (frame.getAttribute('src') !== src) frame.src = src
  frame.alt = g.title + (isShot ? ' 游戏截图' : ' 游戏挂画')
  link.setAttribute('aria-label', '看墙上的《' + g.title + '》' + (isShot ? '截图' : '挂画'))
  link.dataset.tag = g.shots.length ? (isShot ? '墙上的相片' : '游戏挂画') + ' · 滚轮换画' : '墙上的画 · ' + g.title
  if (still) {
    frame.alt = g.title + ' 实录定格 ' + still.stamp
    link.dataset.tag = '从 ' + still.stamp + ' 回到实录'
    link.setAttribute('aria-label', '查看《' + g.title + '》的实录定格，' + still.stamp)
    if (wallLoop) {
      link.dataset.tag = '点开放大 · 拖到电视接着放'
      link.setAttribute('aria-label','查看《' + g.title + '》的动图画框，' + still.stamp)
    }
  }
  animateWall(wallLoop ? still : null,preview)
}
export function changeWallLoop() {
  if (!still?.url) return
  wallLoop=!wallLoop
  save()
  paintWall()
  cue(wallLoop?'rollers':'catch',.2,-.4)
}
export function developWall() {
  if (!still || (still.url && !still.verify) || cancelDevelopment) return
  const print = still
  print.state = 'loading'
  cancelDevelopment = develop(print, (url, match) => {
    cancelDevelopment = null
    if (still !== print) return
    if (print.verify) {
      if (match) Object.assign(print,match)
      print.verify = false
      save()
    } else print.url = url
    print.state = print.url ? 'ready' : 'failed'
    paintWall()
    window.dispatchEvent(new Event('loft:print'))
  })
  paintWall()
  window.dispatchEvent(new Event('loft:print'))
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
export function hang(id = '', shot = '', captured = null, preview = null) {
  const g = id ? lookup(id) : presented()
  if (!g || (shot && !g.shots.some((s) => s.id === shot))) return false
  if (captured && (captured.film.gameId !== id || !captured.url || shot)) return false
  cancelDevelopment?.()
  cancelDevelopment = null
  still = captured
  wallLoop=!!(captured && preview)
  wall = id
  photo = shot
  if (still?.verify && !navigator.connection?.saveData) developWall()
  paintWall(preview)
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
  tv.toggleAttribute('data-recording',!!film?.src)
  if (film?.src) tv.dataset.tag += ' · 往上拖到画框留一帧'
  tv.setAttribute('aria-label', '放大电视，' + tv.dataset.tag)
  box.href = boxLink(g.id)
  consoleSlot.dataset.medium = medium(g)
  const piece = medium(g) === 'card' ? '卡带' : '光盘'
  consoleSlot.setAttribute('aria-label','主机，点按换游戏，下拉或按 E 取出《'+g.title+'》的'+piece)
  consoleSlot.dataset.tag = '下拉取出'+piece+' · E　轻点换游戏'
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
function air(id, index, play, pin = false, remember = true, queued = '', seek) {
  const g = lookup(id)
  if (!g) return false
  if (restored || gameLink || !Array.isArray(settings.flipped)) rememberSide(id, channels[index])
  restored = true
  const changed = current !== id
  current = id
  inserted = pin
  program = index
  waiting = queued
  tuneTelevision(channels[program] || null, { play, seek })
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
  return air(g.id, channels.indexOf(discFilm(g)), play, true)
}
export function switchTo(i, play = false, pin = false, seek) {
  const index = next(i, channels.length)
  return air(channels[index].gameId, index, play, pin, true, '', seek)
}
export function replayPrint() {
  if (!still) return false
  return air(still.film.gameId, channels.indexOf(still.film), true, true, true, '', still.time)
}
// Explicitly choosing what to watch now is independent of what is on
// the rug. Keep the box until a decoded frame reaches the screen. Failed
// loads, deferred play and a manual retune must not lose the selection.
export function takeNext(id, play = false) {
  if (!lineup.ids.includes(id)) return false
  const film = byStation.get(id)
  return !!film && air(film.gameId, channels.indexOf(film), play, true, true, id)
}
window.addEventListener('loft:on-air', ({ detail }) => {
  if (!waiting || detail !== channels[program] || stationId(detail) !== waiting) return
  const id = waiting
  waiting = ''
  if (lineup.remove(id)) cue('slide', .21, -.32)
})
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
    if (saved) {
      const index = channels[settings.program]?.gameId === saved.id ? settings.program : channels.indexOf(saved.film)
      photo = validId(settings.photo) ? settings.photo : ''
      wall = validId(settings.wall) ? settings.wall : photo ? saved.id : ''
      still = !photo && lookup(wall) ? readStill(wall, settings.still) : null
      wallLoop=!!still && settings.wallLoop===true
      if (still) {
        still.state = 'deferred'
        if (!navigator.connection?.saveData) developWall()
      }
      const loading = lineup.ids.includes(settings.waiting) && byStation.get(settings.waiting) === channels[index]
      air(saved.id, index, false, settings.inserted === true, !visiting, loading ? settings.waiting : '')
      return
    }
    restored = true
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
  if (lineup.first || !cycling() || ev.detail !== current || program >= featured.length || document.querySelector('dialog[open]')) return
  const backup = channels.findIndex((show) => show.src && lookup(show.gameId))
  if (backup >= 0) switchTo(backup)
})
window.addEventListener('loft:ended', (ev) => {
  if (!cycling() || ev.detail !== current || document.hidden || !continuousPlayback()) return
  const watching = !!document.querySelector('.loft-panel-video')
  if (!lineup.first) return hop(1, watching)
  takeNext(lineup.ids[0], watching)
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
let startX, startY, tap, began
tv.addEventListener('touchstart', (event) => {
  tv.removeAttribute('data-carried')
  tap = event.touches.length === 1
  if (event.touches.length === 1) {
    began = event.timeStamp
    startX = event.touches[0].clientX
    startY = event.touches[0].clientY
  } else startX = null
}, { passive: true })
tv.addEventListener('touchmove', (event) => {
  const pt = event.touches[0]
  if (event.touches.length !== 1 || Math.hypot(pt.clientX-startX,pt.clientY-startY)>10) tap = false
}, { passive:true })
tv.addEventListener('touchcancel', () => { startX = null }, { passive:true })
tv.addEventListener('contextmenu', () => { startX = null })
tv.addEventListener('touchend', (event) => {
  if (startX == null || event.touches.length || tv.matches('[data-carrying],[data-carried]')) return
  const dx = event.changedTouches[0].clientX - startX
  const dy = event.changedTouches[0].clientY - startY
  // After a drag Chromium can suppress the next compatibility click even
  // though it sends a complete tap. Never convert a swipe, hold-out or pinch.
  if (tap && Math.hypot(dx,dy) <= 10 && event.cancelable && !event.defaultPrevented) {
    event.preventDefault()
    if (event.timeStamp - began < 550) tv.click()
  } else if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    if (event.cancelable) event.preventDefault()
    hop(dx < 0 ? 1 : -1)
  }
  startX = null
}, { passive: false })

// The projection uses positions measured in the three original room paintings.
// Each miniature jacket opens the matching physical slot in the full cabinet.
const shelves = {
  1672: { spines: [1495, 464, 89, 55, -4], stack: [647, 805, 160, 92], pictures: [510, 657, 68, 45], slot: [302, 682, 122, 39],
    lid: [[660, 772], [736, 786], [635, 809], [554, 795]] },
  1254: { spines: [1111, 675, 79, 45, -4], stack: [447, 1026, 124, 72], pictures: [413, 841, 62, 45], slot: [234, 858, 116, 34],
    lid: [[467, 986], [517, 997], [439, 1019], [372, 1006]] },
  941: { spines: [827, 938, 73, 58, -5], stack: [143, 1361, 144, 76], pictures: [409, 1140, 53, 52], slot: [231, 1155, 108, 33],
    lid: [[160, 1336], [219, 1348], [141, 1370], [73, 1359]] },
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
  // The upper plane of the painted pile differs in all three crops.
  const depth = Math.max(3, pile[2] * scale * .078)
  const corners = shelves[plan.w].lid.map(([a,b]) => [left(a) - stack.offsetLeft, top(b) - stack.offsetTop - depth])
  const edge = ([x, y]) => [x, y + depth + .6]
  const [, right, front, corner] = corners
  const plane = (name, points, h) => stack.style.setProperty(name, 'matrix3d(' + surfaceMatrix(points, 112, h) + ')')
  plane('--plane', corners, 144)
  plane('--spine', [corner, front, edge(front), edge(corner)], 14)
  plane('--pages', [front, right, edge(right), edge(front)], 14)
  stack.style.setProperty('--step', depth + 'px')
  hot(album, pictures)
  hot(consoleSlot, shelves[plan.w].slot)
  // The white controller is painted between two other active objects.
  // Keep both edges clear even when their minimum touch widths kick in.
  const pad = scene.querySelector('[data-slow]')
  const painted = { 1672:[430,671,72,45], 1254:[347,850,62,42], 941:[333,1147,67,48] }
  const start = parseFloat(consoleSlot.style.left)+parseFloat(consoleSlot.style.width)
  const bounds = cabinetBounds(painted[plan.w],scale,left(0),top(0),start,parseFloat(album.style.left))
  for (const [k,v] of Object.entries(bounds)) pad.style[k] = v+'px'
  pad.toggleAttribute('data-clipped',bounds.width<23 || bounds.top<0 || bounds.top+bounds.height/2>scene.clientHeight)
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
  '.collection': '挑一盒游戏', '.stack': '最近在玩', '.camera-roll': '游戏相册',
  '.tea': '翻游戏游历', '.today': '蛋白单机日历', '[data-lamp]': '切换昼夜',
  '[data-pet]': '摸摸蛋白', '[data-pad]': '按住手柄 · 帮蛋白连按',
}
for (const [selector, text] of Object.entries(signs)) scene.querySelector(selector).dataset.tag = text
function dressStack() {
  const first = lineup.first
  const list = lineup.ids
  const text = first ? (lineup.paused ? '已暂停接播' : '下一盒') + ' · ' + first.title + '　' + list.length + ' 盒' : '最近在玩'
  stack.dataset.tag = text
  stack.setAttribute('aria-label', '地毯上的游戏堆，' + text)
  const previous = stack.firstElementChild?.dataset.top
  if (!first) return stack.replaceChildren()
  const covers = document.createElement('span')
  covers.className = 'waiting-cases'
  covers.dataset.top = list[0]
  covers.setAttribute('aria-hidden', 'true')
  for (const id of list.slice(0, 3).reverse()) {
    const disc = document.createElement('i')
    const img = new Image()
    img.alt = ''
    img.draggable = false
    img.src = art(byStation.get(id).gameId)
    disc.append(img)
    covers.append(disc)
  }
  const tab = document.createElement('b')
  tab.textContent = (lineup.paused ? 'Ⅱ ' : '▶ ') + list.length
  covers.append(tab)
  stack.replaceChildren(covers)
  if (motion() && previous !== list[0]) swap(covers)
}
dressStack()
lineup.addEventListener('change', () => {
  if (waiting && !lineup.ids.includes(waiting)) waiting = ''
  dressStack()
  save()
})
export function showTag(target, message) {
  if (!target || document.querySelector('dialog[open]')) return
  if (!message && target === tv && tuning.offsetWidth) return
  display.textContent = message || target.dataset.tag
  const rect = target.getBoundingClientRect()
  const bounds = scene.getBoundingClientRect()
  const center = rect.left - bounds.left + rect.width / 2
  const half = display.offsetWidth / 2 + 10
  const gap = document.documentElement.hasAttribute('data-player') ? (innerWidth < 800 ? 93 : 122) : 10
  const clearance = target === box ? Math.max(gap, rect.height * .78) : gap
  const top = rect.top - bounds.top - clearance
  const min = document.querySelector('.mast.over').offsetHeight + 42
  const below = Math.min(bounds.height - 9, rect.bottom - bounds.top + 48)
  let x=center, y=top < min ? below : top
  if (target.matches('.framed')) {
    // Keep the tip to the right of the glass, clear of the hanging
    // thread, the cat pointer and the two lines of lettering.
    const h=display.offsetHeight
    const right=rect.right-bounds.left
    x=Math.min(bounds.width-half,right+half+gap*.55)
    y=Math.max(min,rect.top-bounds.top+(rect.height+h)/2)
    if (x-half<right+6) y=below
    for (const el of scene.querySelectorAll('.welcome h1,.welcome p')) {
      const r=el.getBoundingClientRect()
      if (x-half<r.right-bounds.left && y>r.top-bounds.top-6 && y-h<r.bottom-bounds.top+6)
        y=r.bottom-bounds.top+h+8
    }
  }
  display.style.left = Math.min(bounds.width - half, Math.max(half, x)) + 'px'
  display.style.top = Math.min(bounds.height-9,y) + 'px'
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
