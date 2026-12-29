import { escapeHTML as e, gameLink } from '../content.js'
import { number, gameKey, articleLink, boxLink, photoLink, jacket } from './collection.js?v=31'
import { library, lookup, presented } from './furniture.js?v=31'
import { journalForGame, loadingLibrary } from './welcome.js?v=14'
import { manuscript, originalArticle } from './manuscript.js?v=14'
import { showLineup } from './next-cases.js?v=31'
import { openDaybook } from './daybook.js?v=31'
import { dayLink } from './dates.js?v=31'
import { photographs } from './filmstrip.js?v=31'
import { tapActions } from './tap.js?v=22'

function register(body, refresh, turn) {
  const target = body.parentElement
  const keydown = (ev) => {
    if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey ||
        ev.target.closest('input,select,textarea,[contenteditable]') ||
        !['ArrowLeft','ArrowRight'].includes(ev.key)) return
    ev.preventDefault()
    turn(ev.key === 'ArrowLeft' ? -1 : 1)
  }
  target.addEventListener('keydown', keydown)
  window.addEventListener('loft:library', refresh)
  return () => {
    window.removeEventListener('loft:library', refresh)
    target.removeEventListener('keydown', keydown)
  }
}
let photoId, noteId, noteFilter = ''
export function album(body, route, ui) {
  const initial = route.id || photoId || presented().shots[0]?.id
  let photos, index, start, back = false, requested = initial
  body.innerHTML = '<section class="darkroom"><div class="photo-stage">' +
    '<button type="button" class="turn-prev" aria-label="上一张">‹</button><div class="picture"></div>' +
    '<button type="button" class="turn-next" aria-label="下一张">›</button></div>' +
    '<div class="contact-strip"></div><div class="album-actions book-edges"></div></section>'
  const room = body.querySelector('.darkroom')
  const paper = room.querySelector('.picture')
  const strip = room.querySelector('.contact-strip')
  const actions = room.querySelector('.album-actions')
  tapActions(actions,'[data-project-shot]')
  function draw(direction) {
    const item = photos[index]
    if (!item) return
    const refocus = paper.contains(document.activeElement) || actions.contains(document.activeElement)
    photoId = item.id
    const g = lookup(item.gameId)
    paper.innerHTML = '<button class="print-card" type="button" aria-label="翻看照片背面">' +
      '<span class="print-face"><img draggable="false" src="' + e(item.url) + '" alt="' + e(item.title) + '">' +
      '<span class="print-label"><span>' + e(item.caption || item.title) + '</span><b>' + number(index + 1) + ' / ' + number(photos.length) + '</b></span></span>' +
      '<span class="print-back"><i>游戏相册</i><img src="./loft/bay/danbai-mark.webp" alt="">' +
      '<strong>' + e(item.title) + '</strong><time>' + e(item.date.replaceAll('-', '.')) +
      '</time><span>' + e(item.caption || 'Llugaes') + '</span>' +
      (item.comments || []).map((comment) => '<span class="print-comment">' + e(comment) + '</span>').join('') +
      '</span></button>'
    const card = paper.firstElementChild
    if (refocus) card.focus({ preventScroll: true })
    back = false
    const tags = ['<button type="button" data-take="' + item.gameId + '" data-photo-id="' + item.id + '" class="gold">挂到墙上</button>',
      '<button type="button" data-project-shot="' + e(item.id) + '" title="把这张截图放上投影幕">放幻灯片</button>',
      '<a href="#post=' + e(item.id) + '">做明信片</a>',
      '<a href="' + boxLink(item.gameId) + '">开游戏盒</a>']
    if (g?.written) tags.push('<a href="' + articleLink(g.id) + '">读游历</a>')
    tags.push('<a href="' + e(item.source || item.url) + '" target="_blank" rel="noopener noreferrer">原图 ↗</a>')
    const local = !journalForGame() || journalForGame().mode === 'bundled'
    const day = dayLink(item.date, item.id)
    actions.innerHTML = '<b>' + (local ? '本地选片 · ' : '') + e(item.title) +
      (day ? ' <a class="photo-stamp" href="' + day + '" title="翻到日历上的这一天">' +
        e(item.date.replaceAll('-','.')) + '</a>' : '') + '</b>' + tags.join('')
    card.onclick = () => {
      back = !back
      card.classList.toggle('reverse', back)
      card.setAttribute('aria-label', back ? '翻到照片正面' : '翻看照片背面')
    }
    if (direction && ui.motion()) paper.animate([
      { opacity: .2, transform: 'translateX(' + 15 * direction + '%) rotate(' + direction * 5 + 'deg)' },
      { opacity: 1, transform: 'translateX(0)' }],
      { duration: 410, easing: 'cubic-bezier(.2,.86,.31,1)' })
    for (const btn of strip.children) {
      const active = Number(btn.dataset.shot) === index
      btn.setAttribute('aria-pressed', String(active))
      if (active) strip.scrollLeft = btn.offsetLeft - (strip.clientWidth - btn.offsetWidth) / 2
    }
  }
  function refresh() {
    photos = photographs(library())
    index = requested ? photos.findIndex((s) => s.id === requested || s.gameId === requested) : 0
    strip.innerHTML = photos.map((item, n) => '<button type="button" data-shot="' + n + '" aria-label="第 ' + (n + 1) + ' 张，' +
      e(item.title) + '" tabindex="-1"><img loading="lazy" src="' + e(item.url) + '" alt=""></button>').join('')
    if (!photos[index]) {
      paper.innerHTML = '<p role="status">' + (loadingLibrary() ? '正在找这张照片…' : '这张照片暂时没能取出来。') + '</p>'
      actions.innerHTML = '<a href="./game-journal/#album">完整相册 ↗</a>'
      if (photos.length) actions.innerHTML = '<button class="gold" data-first>翻到第一张</button>' + actions.innerHTML
      return
    }
    if (photos.length && (requested || journalForGame()?.mode === 'live')) requested = photos[index].id
    draw(0)
  }
  function change(n, direction) {
    if (!photos.length) return
    index = (n + photos.length) % photos.length
    requested = photos[index].id
    ui.replace(photoLink(requested))
    draw(direction)
  }
  function turn(direction) {
    // An outdated deep link leaves the album between the last and first shot.
    change(index < 0 ? (direction < 0 ? photos.length - 1 : 0) : index + direction, direction)
  }
  room.querySelector('.turn-prev').onclick = () => turn(-1)
  actions.onclick = (ev) => { if (ev.target.closest('[data-first]')) change(0, 1) }
  room.querySelector('.turn-next').onclick = () => turn(1)
  strip.onclick = (ev) => {
    const btn = ev.target.closest('button')
    if (btn) change(Number(btn.dataset.shot), Math.sign(Number(btn.dataset.shot) - index))
  }
  paper.ontouchstart = (ev) => { start = ev.touches.length === 1 ? ev.touches[0] : null }
  paper.ontouchend = (ev) => {
    if (!start || ev.touches.length || paper.querySelector('[data-carried]')) return
    const dx = ev.changedTouches[0].clientX - start.clientX
    if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(ev.changedTouches[0].clientY - start.clientY)) turn(-Math.sign(dx))
  }
  refresh()
  return register(body, refresh, turn)
}

const bookmarks = new Map()
export function journal(body, route, ui) {
  let desired = route.id || noteId
  if (route.id && route.id !== noteId) noteFilter = ''
  body.innerHTML = '<section class="journal-sewn"><div class="contents"><div><b>游历目录</b><span></span><button class="back-to-page" type="button">回正文</button></div>' +
    '<input type="search" aria-label="搜索游历" placeholder="搜游戏名或评测原文" maxlength="90"><nav aria-label="游历目录"></nav>' +
    '<a href="./game-journal/#journey">完整游历 ↗</a></div><div class="leaf"><header>' +
    '<button class="jump-to-list" type="button">目录</button><time></time>' +
    '<div><button type="button" data-index="-1" aria-label="上一篇">‹</button>' +
    '<button type="button" data-index="1" aria-label="下一篇">›</button></div></header>' +
    '<article class="handwritten" tabindex="0" aria-label="游历正文"></article><footer class="book-edges"></footer></div></section>'
  const room = body.querySelector('.journal-sewn')
  const list = room.querySelector('nav')
  const search = room.querySelector('input')
  const paper = room.querySelector('article')
  const links = room.querySelector('footer')
  search.value = noteFilter
  let entries = [], page = 0, reading
  function mark() {
    if (!reading) return
    bookmarks.set(reading, { top: paper.scrollTop, revealed: [...paper.querySelectorAll('details')].map((d) => d.open) })
    reading = ''
  }
  function unfold(n, clicked) {
    const refocus = paper.contains(document.activeElement) || links.contains(document.activeElement) ||
      (clicked && list.contains(document.activeElement) && room.classList.contains('list-open'))
    mark()
    if (!entries.length || (!clicked && n < 0)) {
      const waiting = !journalForGame() || (!search.value && desired)
      const text = waiting && loadingLibrary() ? '正在翻找游历…' :
        !journalForGame() ? '暂时没能取到游历。' : search.value ? '没找到这一篇。换个关键词试试。' : '这篇游历暂时无法打开。'
      paper.innerHTML = '<p role="status">' + text + '</p><a href="./game-journal/#journey">完整游历 ↗</a>'
      room.querySelector('time').textContent = ''
      links.replaceChildren()
      return
    }
    page = (n + entries.length) % entries.length
    const g = entries[page]
    if (clicked) {
      desired = noteId = g.id
      ui.replace(articleLink(g.id))
      room.classList.remove('list-open')
    }
    for (const a of list.children) {
      const active = Number(a.dataset.index) === page
      if (active) {
        a.setAttribute('aria-current', 'page')
        if (a.offsetTop < list.scrollTop || a.offsetTop + a.offsetHeight > list.scrollTop + list.clientHeight)
          list.scrollTop = a.offsetTop - list.clientHeight / 3
      } else a.removeAttribute('aria-current')
    }
    const stamp = room.querySelector('time')
    stamp.textContent = g.written.replaceAll('-', '.') + '　·　' + (g.review ? g.platform : '本地摘要')
    const date = dayLink(g.written,g.id)
    if (date) {
      const link = document.createElement('a')
      link.href = date
      link.textContent = stamp.textContent
      link.title = '翻到日历上的这一天'
      stamp.replaceChildren(link)
    }
    const details = [g.playtime, g.review?.verdict].filter(Boolean)
    paper.innerHTML = '<div class="entry-start"><a class="bookmark" href="' + boxLink(g.id) + '" aria-label="打开游戏盒">' + jacket(g) +
      '</a><h3>' + e(g.title) + '</h3><small>' + e(details.join('　/　')) + '</small></div>' +
      manuscript(g) +
      (!g.review ? '<p><a href="' + gameLink(g.id) + '">去游戏柜读原文 ↗</a></p>' : '') +
      '<div class="seal">Llugaes</div>'
    // Retry the exact illustration once. The original link and reserved
    // dimensions stay in place even when the image host is unavailable.
    for (const img of paper.querySelectorAll('.plate img')) {
      const plate = img.parentElement
      img.addEventListener('error', () => {
        setTimeout(() => {
          if (!img.isConnected) return
          img.addEventListener('error', () => {
            img.alt = (img.alt || '配图') + ' · 加载失败，点此打开原图'
          }, { once: true })
          const retry = new URL(plate.href)
          retry.searchParams.set('retry', '1')
          img.src = retry.href
        }, 480)
      }, { once: true })
    }
    reading = g.id
    const marked = bookmarks.get(reading)
    if (marked) paper.querySelectorAll('details').forEach((d,i) => { d.open = !!marked.revealed[i] })
    paper.scrollTop = marked?.top || 0
    links.innerHTML = '<a href="' + boxLink(g.id) + '">开游戏盒</a>' +
      (g.shots.length ? '<a href="' + photoLink(g.shots[0].id) + '">看截图</a>' : '') +
      '<button data-take="' + g.id + '">放进客厅</button><a href="' + e(originalArticle(g)) + '">原文 ↗</a>'
    if (refocus) paper.focus({ preventScroll: true })
    if (clicked && ui.motion()) paper.animate([
      { transform: 'perspective(960px) rotateY(-24deg)', opacity: .3 }, { transform: 'none', opacity: 1 }
    ], { duration: 440, easing: 'cubic-bezier(.2,.72,.24,1)' })
  }
  const refresh = () => {
    const query = gameKey(search.value)
    entries = library().filter((g) => g.written && (!query || g.search.includes(query))).sort((a,b) => b.written.localeCompare(a.written))
    room.querySelector('.contents span').textContent = entries.length + ' 篇'
    list.innerHTML = entries.map((g,i) => '<button type="button" data-index="' + i + '"><small>' + e(g.written.slice(0,7).replace('-', '.')) +
      '</small><span>' + e(g.title) + '</span></button>').join('') ||
      '<p role="status">' + (loadingLibrary() ? '正在翻找游历…' : search.value ? '没找到这一篇。换个关键词试试。' : '暂时没能取到游历。') + '</p>'
    const index = entries.findIndex((g) => g.id === desired)
    unfold(index < 0 && (!desired || search.value) ? 0 : index, false)
  }
  room.querySelector('.jump-to-list').onclick = () => {
    room.classList.toggle('list-open')
    if (room.classList.contains('list-open')) search.focus()
  }
  room.querySelector('.back-to-page').onclick = () => {
    if (!entries.some((g) => g.id === desired)) {
      noteFilter = search.value = ''
      refresh()
    }
    room.classList.remove('list-open')
    paper.focus({ preventScroll: true })
  }
  room.onclick = (ev) => {
    const b = ev.target.closest('[data-index]')
    if (!b) return
    unfold((list.contains(b) ? 0 : page) + Number(b.dataset.index), true)
  }
  search.oninput = () => { noteFilter = search.value; refresh() }
  refresh()
  const unregister = register(body, refresh, (delta) => unfold(page + delta, true))
  return () => { mark(); unregister() }
}

// Move the original activity and author sections instead of duplicating their
// data listeners, copy actions or source-of-truth timestamps.
export function desk(body, route, ui) {
  const now = route.kind === 'playing'
  const calendar = route.kind === 'calendar'
  const node = document.querySelector(now ? '#playing' : calendar ? '#calendar' : '#about')
  const next = node.nextSibling, parent = node.parentNode
  const toast = document.querySelector('#copied')
  const wrapper = document.createElement('div')
  wrapper.className = 'desk-pad'
  wrapper.append(node)
  body.append(wrapper)
  body.append(toast)
  const post = document.createElement('div')
  post.className = 'book-edges profile-links'
  post.innerHTML = calendar ? '<a href="#about">公众号和其他作品</a>' :
    now ? '<a href="#shelf">去游戏柜</a><a href="#written">翻翻游历</a>' :
    '<a href="./player.html">蛋白动作册</a><a href="#room=tools">工具</a><a href="#room=films">影视</a><a href="#room=learning">学习笔记</a><a href="#room=diary">日常</a>'
  wrapper.append(post)
  const off = calendar ? openDaybook(wrapper,node,route,ui) : now && showLineup(wrapper, ui)
  if (now) wrapper.onclick = (ev) => {
    const a = ev.target.closest('.now-game')
    if (a && lookup(a.dataset.key) && ev.button === 0 && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) {
      ev.preventDefault()
      ui.open(boxLink(a.dataset.key), a)
    }
  }
  return () => {
    if (off) off()
    parent.insertBefore(node, next)
    document.body.append(toast)
  }
}
