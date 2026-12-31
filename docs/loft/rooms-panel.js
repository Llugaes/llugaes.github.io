import { parseHomeRoute, homeHash, normalizeHomeContent } from '../home-content.js'
import { ROOMS } from '../rooms.js'
import {
  escapeHTML as esc,
  fetchLiveJournal,
  loadFallbackJournal,
  latestAuthoredEntries,
  JOURNAL_BASE,
} from '../content.js'
import { routing, art, medium } from './collection.js?v=31'
import { exhibit, hang, lookup, discFilm } from './furniture.js?v=38'
import { stationId } from './programs.js?v=15'
import { shelf } from './shelf.js?v=38'
import { screening, framed, inspect } from './watch.js?v=38'
import { journal as notebook, album, desk } from './memories.js?v=38'
import { postcard } from './postcard.js?v=38'

const interiors = {
  shelf: ['游戏柜', shelf, '.collection'],
  box: ['立体游戏盒', inspect, '.floor-case'],
  written: ['游戏游历', notebook, '.tea'],
  frames: ['游戏相册', album, '.camera-roll'],
  playing: ['最近在玩', desk, '.floor-case'],
  calendar: ['蛋白单机日历', desk, '.today'],
  about: ['关于我', desk, '.welcome h1'],
  tv: ['客厅电视', screening, '.stereo'],
  poster: ['墙上的画', framed, '.framed'],
  post: ['海湾明信片', postcard, '.mail-boat'],
}
export function panelRoute(hash) {
  const room = routing(hash)
  if (room) return room
  const route = parseHomeRoute(hash)
  return route.room ? { kind: 'room', ...route } : null
}

const marker = 'loftRoomsPanel'
const root = document.createElement('dialog')
root.className = 'loft-rooms-panel'
root.setAttribute('aria-labelledby', 'loft-panel-title')
root.innerHTML = `<div class="loft-panel-head"><button type="button" class="loft-panel-backstep" hidden>‹ 返回</button><div><small>蛋白的游戏快乐屋</small><h2 id="loft-panel-title"></h2></div><button class="loft-panel-close" type="button" aria-label="关闭，返回首页"><span aria-hidden="true">×</span><b>回客厅</b></button></div><div class="loft-panel-body"></div><nav class="loft-panel-nav" aria-label="内容导航"></nav>`
document.body.append(root)
const title = root.querySelector('#loft-panel-title')
const body = root.querySelector('.loft-panel-body')
const nav = root.querySelector('.loft-panel-nav')
const closeButton = root.querySelector('.loft-panel-close')
let opener = null,
  overflow = '',
  current = '',
  content = null,
  contentError = false,
  contentRequest = null
let journal = null,
  journalRequest = null,
  journalError = false,
  leave = null
const loaded = () => [
  'games',
  ...['films', 'learning', 'tools', 'diary'].filter((id) => content?.[id]?.length),
]
function renderNav(route) {
  const ids = [...loaded()]
  if (route.kind === 'room' && !ids.includes(route.room)) ids.push(route.room)
  nav.innerHTML = ids
    .map(
      (id) =>
        `<a href="${homeHash({ room: id })}"${route.kind === 'room' && route.room === id && !route.note ? ' aria-current="page"' : ''}>${esc(ROOMS[id].title)}</a>`
    )
    .join('')
}
function loadContent() {
  if (contentRequest) return contentRequest
  contentError = false
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 6000)
  contentRequest = fetch('./site-content.json', { signal: controller.signal })
    .then((r) => {
      if (!r.ok) throw Error('内容暂不可用')
      return r.json()
    })
    .then((data) => {
      content = normalizeHomeContent(data)
    })
    .catch(() => {
      contentError = true
    })
    .finally(() => {
      clearTimeout(timeout)
      contentRequest = null
      if (root.open && panelRoute(location.hash)?.kind === 'room') render()
    })
  return contentRequest
}
function loadJournal() {
  if (journalRequest) return journalRequest
  let store = null
  try {
    store = localStorage
  } catch {}
  const refreshGames = () => {
    const route = panelRoute(location.hash)
    if (root.open && route?.kind === 'room' && route.room === 'games') render()
  }
  const commit = (snapshot) => {
    if (snapshot && journal?.mode !== 'live') {
      journal = snapshot
      refreshGames()
    }
  }
  journalRequest = Promise.allSettled([
    loadFallbackJournal(fetch, store).then(commit),
    fetchLiveJournal(fetch, store).then((snapshot) => {
      journal = snapshot
      refreshGames()
    }),
  ]).finally(() => {
    journalRequest = null
    if (!journal) {
      journalError = true
      refreshGames()
    }
  })
  return journalRequest
}
function roomHTML(route) {
  if (route.room === 'games') {
    const games = journal ? latestAuthoredEntries(journal.games, 3) : []
    const state = !journal
      ? journalError
        ? '游记暂时无法加载，仍可打开游戏柜。'
        : '正在读取游记…'
      : journal.mode === 'live'
        ? '最近发表的评测与随笔'
        : journal.mode === 'cached'
          ? '游记缓存副本'
          : '游记离线快照'
    return `<p class="loft-panel-subtitle">${esc(state)}</p><div class="loft-panel-list">${games.map((g) => `<a class="loft-panel-card" href="${esc(g.source)}"><strong>${esc(g.title)}</strong><span>${esc(g.authoredDate || '')} · 打开游戏盒 ↗</span></a>`).join('')}</div><p class="loft-panel-links"><a href="${JOURNAL_BASE}">逛游戏柜 ↗</a><a href="${JOURNAL_BASE}#journey">读游历 ↗</a><a href="${JOURNAL_BASE}#album">翻相册 ↗</a></p>`
  }
  if (!content)
    return contentError
      ? `<p role="alert">房间内容暂时无法加载。</p><button type="button" data-retry>重试</button>${route.room === 'tools' ? '<p><a href="https://github.com/Llugaes/bilingual-sora-2nd">打开双语 MOD 项目 ↗</a></p>' : ''}`
      : '<p role="status">正在读取房间内容…</p>'
  const items = content[route.room]
  if (route.note) {
    const item = items.find((v) => v.id === route.note && !v.url)
    if (!item)
      return `<p>这条笔记不存在。</p><a href="${homeHash({ room: route.room })}">返回${esc(ROOMS[route.room].title)}</a>`
    return `<a class="loft-panel-back" href="${homeHash({ room: route.room })}">← 返回${esc(ROOMS[route.room].title)}</a><article class="loft-panel-note"><h3>${esc(item.title)}</h3>${item.date ? `<time datetime="${esc(item.date)}">${esc(item.date)}</time>` : ''}${item.body.map((p) => `<p>${esc(p)}</p>`).join('')}</article>`
  }
  if (!items.length) return `<p>${esc(ROOMS[route.room].empty || '暂无公开工具项目。')}</p>`
  return `<div class="loft-panel-list">${items.map((item) => `<a class="loft-panel-card" href="${esc(item.url || homeHash({ room: route.room, note: item.id }))}">${item.cover ? `<img src="${esc(item.cover)}" alt="${esc(item.coverAlt)}" loading="lazy">` : ''}<strong>${esc(item.title)}</strong>${item.date ? `<time>${esc(item.date)}</time>` : ''}${item.description ? `<span>${esc(item.description)}</span>` : ''}<span>${item.url ? '打开原文 ↗' : '阅读笔记 ↗'}</span></a>`).join('')}</div>`
}

function back() {
  if (history.state?.[marker]?.depth > 1) history.back()
  else close()
}
const motion = () => document.documentElement.dataset.motion === 'on'
const ui = {
  motion, open: navigate, back, close, insert: (id) => place(id, undefined, true),
  replace(hash) {
    history.replaceState(history.state, '', hash)
    current = hash
  },
}
function focusRoom(kind) {
  const anchor = document.querySelector(interiors[kind][2])
  const frame = (anchor.offsetWidth ? anchor : document.querySelector('.framed')).getBoundingClientRect()
  const x = frame.left + frame.width / 2
  const y = frame.top + frame.height / 2
  const scene = document.querySelector('.panorama')
  const dx = x / innerWidth * 100
  const dy = y / innerHeight * 100
  scene.style.transformOrigin = dx + '% ' + dy + '%'
  root.style.setProperty('--at-x', dx + '%')
  root.style.setProperty('--at-y', dy + '%')
  document.documentElement.dataset.focusRoom = kind
}
function dispose() {
  const clean = leave
  leave = null
  clean?.()
}
// Nested views recreate the shelf and its controls. Keep the opener's stable
// identity rather than a reference to a detached element.
const returnTargets = new Map()
let depth = 0
function restoreTarget(target) {
  if (!target) return
  if (target.pick) return [...body.querySelectorAll('[data-pick]')].find((b) => b.dataset.pick === target.pick)
  if (target.href) {
    const links = [...body.querySelectorAll('a[href]')].filter((a) => a.getAttribute('href') === target.href)
    return links.find((a) => a.className === target.classes) || links[0]
  }
}
function render() {
  const route = panelRoute(location.hash)
  if (!route || !root.open) return
  const oldFocus = document.activeElement
  dispose()
  const kind = route.kind
  const interior = interiors[kind]
  const incoming = history.state?.[marker]?.depth || 1
  const returning = incoming < depth && returnTargets.get(incoming)
  if (interior) {
    root.dataset.inside = kind
    title.textContent = interior[0]
    focusRoom(kind)
    const nested = history.state?.[marker]?.depth > 1
    root.querySelector('.loft-panel-backstep').hidden = !nested
    closeButton.setAttribute('aria-label', '回到客厅')
    body.replaceChildren()
    try {
      leave = interior[1](body, route, ui, returning)
    } catch (error) {
      console.error(error)
      body.innerHTML = '<div class="recover"><p>这一页暂时没能打开。</p><a href="./game-journal/">去完整游戏柜 ↗</a></div>'
    }
    if (motion()) body.animate([
      { opacity: 0, transform: 'scale(.8) translateY(12px)' },
      { opacity: 1, transform: 'none' },
    ], { id: 'arrive', duration: 440, easing: 'cubic-bezier(.2,.77,.2,1)' })
  } else {
    delete root.dataset.inside
    delete document.documentElement.dataset.focusRoom
    root.querySelector('.loft-panel-backstep').hidden = true
    title.textContent = ROOMS[route.room].title
    body.innerHTML = roomHTML(route)
    renderNav(route)
  }
  root.scrollTop = body.scrollTop = 0
  const restore = returning && restoreTarget(returning)
  depth = incoming
  if (restore) restore.focus({ preventScroll: true })
  // A nested view can hide its own Back button or defer the opener until
  // a photo decodes. Keep keyboard input inside the dialog in either case.
  if (!root.contains(document.activeElement) || document.activeElement.closest('[hidden],[inert]') ||
      (!restore && oldFocus && !oldFocus.isConnected))
    closeButton.focus({ preventScroll: true })
}
function sync() {
  if (current === location.hash) return
  current = location.hash
  const route = panelRoute(current)
  if (route) {
    if (!history.state?.[marker]) {
      const incoming = location.hash
      history.replaceState(history.state, '', location.pathname + location.search)
      history.pushState({ ...history.state, [marker]: { base: location.href, depth: 1 } }, '', incoming)
    }
    if (!root.open) {
      overflow = document.body.style.overflow
      root.showModal()
      document.body.style.overflow = 'hidden'
      closeButton.focus({ preventScroll: true })
    }
    if (route.kind === 'room' && route.room === 'games' && !journal && !journalRequest) loadJournal()
    if (route.kind === 'room' && !content && !contentError && !contentRequest) loadContent()
    render()
  } else if (root.open) {
    dispose()
    root.close()
    delete root.dataset.inside
    delete document.documentElement.dataset.focusRoom
    body.replaceChildren()
    document.body.style.overflow = overflow
    if (opener?.isConnected) opener.focus({ preventScroll: true })
    opener = null
    depth = 0
    returnTargets.clear()
  }
}
export function navigate(hash, source) {
  if (hash === location.hash) return
  const prior = history.state?.[marker]
  if (!root.open) opener = source || document.activeElement
  else if (prior?.depth) {
    const el = source || document.activeElement
    returnTargets.set(prior.depth, {
      pick: el?.dataset?.pick, href: el?.getAttribute('href'), classes: el?.className,
      postBack: !!body.querySelector('.post-office[data-back]'),
    })
  }
  const base = prior?.base || location.href
  history.pushState({ ...history.state, [marker]: { base, depth: (prior?.depth || 0) + 1 } }, '', hash)
  sync()
}
export function close() {
  const state = history.state?.[marker]
  if (state?.depth) history.go(-state.depth)
  else {
    history.replaceState(history.state, '', location.pathname + location.search)
    sync()
  }
}
document.addEventListener('click', (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return
  const a = event.target.closest?.('a[href]')
  if (!a || a.target || a.hasAttribute('download')) return
  const hash = a.getAttribute('href')
  if (!hash?.startsWith('#') || !panelRoute(hash)) return
  event.preventDefault()
  navigate(hash, a)
})
closeButton.addEventListener('click', close)
root.addEventListener('cancel', (event) => {
  event.preventDefault()
  close()
})
root.addEventListener('click', (event) => {
  if (event.target === root) close()
  if (event.target.closest?.('[data-retry]')) loadContent()
})
window.addEventListener('popstate', sync)
window.addEventListener('hashchange', sync)

root.querySelector('.loft-panel-backstep').onclick = back
export const place = (id, photo, insert = false, follow = false, dropped) => {
  const selected = lookup(id)
  if (!selected) return
  const start = body.querySelector('.case-preview, .print-card, .bookmark, .day-picture')?.getBoundingClientRect()
  const picture = follow || photo !== undefined
  // Like a deliberate selection from the queue, a disc belongs in the
  // foreground player on Save Data. Nothing autoplays behind the case.
  if (!picture && insert && navigator.connection?.saveData && discFilm(selected)) {
    navigate('#tv=' + stationId(discFilm(selected)), dropped)
    exhibit(id, true)
    return
  }
  if (!(picture ? hang(follow ? '' : id, photo) : exhibit(id, insert))) return
  // Going back in history is asynchronous. Keep the shelf out of view
  // between the pointer release and the close event, even on a slow frame.
  if (dropped) document.documentElement.setAttribute('data-passing', '')
  root.addEventListener('close', () => {
    if (dropped) document.documentElement.removeAttribute('data-passing')
    const landscape = document.querySelector('.panorama')
    if (picture) landscape.dispatchEvent(new Event('loft:hang'))
    else landscape.dispatchEvent(new CustomEvent('loft:cartridge', { detail: { insert } }))
    if (!motion() || dropped) return
    const end = document.querySelector(insert ? '.console-slot' : picture ? '.framed' : '.floor-case').getBoundingClientRect()
    const flight = document.createElement('img')
    flight.className = 'carry-home'
    if (insert) flight.classList.add('loaded-'+medium(selected))
    if (photo) flight.classList.add('loaded-shot')
    flight.src = picture ? document.querySelector('.framed img').src : art(id)
    const sx = start ? start.left + start.width / 2 : innerWidth / 2
    const sy = start ? start.top + start.height / 2 : innerHeight / 2
    const dx = end.left + end.width / 2, dy = end.top + end.height / 2
    document.body.append(flight)
    const a = flight.animate([
      { left: sx + 'px', top: sy + 'px', transform: 'translate(-50%,-50%) rotateY(-31deg) rotate(-5deg) scale(1)' },
      { left: (dx + sx)/2 + 'px', top: ((dy + sy)/2 - innerHeight * .13) + 'px',
        transform: 'translate(-50%,-50%) rotateY(17deg) rotate(7deg) scale(.82)', offset: .44 },
      { left: dx + 'px', top: dy + 'px', transform: 'translate(-50%,-50%) rotateX(' + (insert ? 81 : picture ? 0 : 48) + 'deg) scale(' + Math.max(.18, end.width / flight.offsetWidth) + ')', opacity: 0 },
    ], { duration: 720, easing: 'cubic-bezier(.2,.6,.33,1)', fill: 'both' })
    a.onfinish = a.oncancel = () => flight.remove()
  }, {once:true})
  close()
}
root.addEventListener('click', (event) => {
  const action = event.target.closest('button[data-take]')
  if (action) place(action.dataset.take, action.dataset.photoId, action.hasAttribute('data-insert'), action.hasAttribute('data-follow'))
})
const aliases = { './game-journal/':'#shelf', './game-journal/#journey':'#written', './game-journal/#album':'#frames' }
for (const link of document.querySelectorAll('.mast.over nav a, .vista .collection')) {
  const hash = aliases[link.getAttribute('href')]
  if (hash) link.setAttribute('href', hash)
}
document.documentElement.setAttribute('data-apartment', '')
window.scrollTo({top:0,behavior:'instant'})
sync()
