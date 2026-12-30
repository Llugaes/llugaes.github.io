import { escapeHTML as e } from '../content.js'
import { boxLink } from './collection.js?v=31'
import { cue } from './sound.js?v=33'
import { library, showTag, hideTag } from './furniture.js?v=35'
import { journalForGame, loadingLibrary } from './welcome.js?v=14'
import { dayLink, dayPages, locateDay, openingLine } from './dates.js?v=31'
import { tapActions } from './tap.js?v=22'

const pages = () => dayPages(journalForGame(), library())
const displayDate = date => date.replaceAll('-', '.')
const label = item => item.shot ? '看截图' : '读游历'
const week = date => '星期' + '日一二三四五六'[new Date(date + 'T12:00:00').getDay()]

// On the bookcase the working calendar always returns to today. Browse the
// printed dates without changing the film, queue or art in the room.
export function leafThrough(calendar, restoreToday) {
  const date = calendar.querySelector('time')
  const number = date.querySelector('b')
  const normalTag = '蛋白单机日历 · 滚轮翻看旧日'
  calendar.dataset.tag = normalTag
  const normalLabel = calendar.getAttribute('aria-label')
  let active, resetTimer, last = -Infinity
  function reset() {
    clearTimeout(resetTimer)
    if (!active) return
    active = null
    calendar.href = '#calendar'
    calendar.dataset.tag = normalTag
    calendar.setAttribute('aria-label', normalLabel)
    delete calendar.dataset.browsing
    if (document.querySelector('.room-sign').textContent === calendar.title) hideTag()
    restoreToday()
  }
  function flip(step) {
    const all = pages()
    if (!all.length) return
    const i = all.findIndex(day => day.date === active)
    const {date: day,items} = all[(i < 0 ? step < 0 ? all.length - 1 : 0 : i + step + all.length) % all.length]
    active = day
    date.dateTime = day
    date.querySelector('small').textContent = Number(day.slice(5,7)) + ' 月'
    number.textContent = Number(day.slice(8))
    calendar.dataset.browsing = ''
    calendar.href = dayLink(day)
    const text = displayDate(day) + ' · ' + items[0].game.title + (items.length>1 ? ' 等 ' + items.length + ' 条' : '')
    calendar.dataset.tag = calendar.title = text
    calendar.setAttribute('aria-label','翻到 ' + text)
    showTag(calendar)
    if (document.documentElement.dataset.motion === 'on') {
      number.getAnimations().forEach(a => a.cancel())
      number.animate([{transform:'perspective(260px) rotateX(80deg)'},{transform:'none'}],
        {duration:300,easing:'cubic-bezier(.2,.7,.4,1.2)'})
    }
    cue('sheet', .24, .44, 0, step>0 ? 1.08 : .91)
    clearTimeout(resetTimer)
    resetTimer = setTimeout(reset, 9000)
  }
  calendar.addEventListener('wheel', ev => {
    if (ev.ctrlKey || ev.metaKey || Math.abs(ev.deltaY) < 4) return
    ev.preventDefault()
    if (performance.now() - last < 300) return
    last = performance.now()
    flip(Math.sign(ev.deltaY))
  },{passive:false})
  calendar.addEventListener('keydown', ev => {
    if (ev.defaultPrevented || ev.altKey || ev.metaKey || ev.ctrlKey || ev.shiftKey) return
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault()
      flip(ev.key === 'ArrowLeft' ? 1 : -1)
    }
  })
  calendar.addEventListener('click', () => setTimeout(reset,0))
  calendar.addEventListener('pointerleave',reset)
  calendar.addEventListener('blur',reset)
  window.addEventListener('pagehide',reset)
  document.addEventListener('visibilitychange',reset)
}

export function openDaybook(wrapper, calendar, route, ui) {
  const page = document.createElement('time')
  page.className = 'calendar-day'
  page.innerHTML = '<small></small><b></b><span></span>'
  page.title = '向上或向左翻到更早的一天'
  calendar.prepend(page)
  const album = document.createElement('section')
  album.className = 'daybook'
  album.setAttribute('aria-label','按日期翻游历和截图')
  album.innerHTML = '<header><button data-leaf="1" aria-label="上一个有记录的日子">‹</button>' +
    '<select aria-label="选一天看游历与截图"></select>' +
    '<button data-leaf="-1" aria-label="下一个有记录的日子">›</button></header>' +
    '<div class="day-pocket"></div><div class="day-strip" role="group" aria-label="同一天的记录"></div>' +
    '<div class="book-edges"></div><small class="day-source" role="status"></small>'
  calendar.after(album)
  tapActions(album,'button,a')
  wrapper.classList.add('with-days')
  const choose = album.querySelector('select')
  const pocket = album.querySelector('.day-pocket')
  const strip = album.querySelector('.day-strip')
  const links = album.querySelector('.book-edges')
  const notice = album.querySelector('.day-source')
  const signal = new AbortController()
  let leaves, current, index, request = route.id, drag, fallback = false
  let held, pending = false
  function dateSheet(day) {
    const [year,month,d] = day.split('-').map(Number)
    page.dateTime = day
    // Keep the original touch target connected through touchend.
    page.children[0].textContent = year + ' 年 ' + month + ' 月'
    page.children[1].textContent = d
    page.children[2].textContent = week(day)
  }
  function show(n, item, direction = 0, navigate = true) {
    if (!leaves[n]?.items[item]) return
    const changeDay = current !== n
    page.querySelector('.turning-sheet')?.remove()
    const old = changeDay && direction && ui.motion() ? document.createElement('span') : null
    if (old) {
      old.append(...[...page.children].map(el => el.cloneNode(true)))
      old.style.transform = page.style.transform
    }
    current = n
    index = item
    const {date, items} = leaves[n]
    const entry = items[item]
    const {game,shot} = entry
    if (navigate) {
      fallback = false
      const link = dayLink(date,entry.id)
      request = link.slice(10)
      ui.replace(link)
      cue(changeDay ? 'sheet' : 'key', changeDay ? .29 : .18, changeDay ? -.23 : .21, 0, direction>0 ? 1.04 : .92)
    }
    dateSheet(date)
    page.style.transform = ''
    if (old) {
      old.className = 'turning-sheet'
      old.setAttribute('aria-hidden','true')
      page.append(old)
      const flip = old.animate([{transform:old.style.transform || 'none',opacity:1},
        {transform:'perspective(660px) rotateX(' + (direction>0 ? 106 : -100) + 'deg)',opacity:.16}],
        {duration:425,easing:'cubic-bezier(.28,.62,.38,1)',fill:'both'})
      flip.onfinish = flip.oncancel = () => old.remove()
    }
    choose.value = date
    for (const btn of album.querySelectorAll('[data-leaf]')) btn.disabled = !leaves[n+Number(btn.dataset.leaf)]
    const source = journalForGame()?.mode
    const status = source === 'bundled' ? '本地选页，部分照片未收录' : source === 'cached' ? '上次保存的记录' : ''
    notice.textContent = fallback ? loadingLibrary() ? '正在找那一页…' : '没找到那一页，先看最近的记录' : status
    const alt = game.title + ' · ' + entry.type
    strip.setAttribute('aria-label',displayDate(date)+'，'+items.length+' 条记录')
    const image = shot?.url || game.jacket
    const action = label(entry)
    const selected = pocket.contains(document.activeElement)
    pocket.innerHTML = '<a class="day-picture" draggable="false" data-keepsake="' + game.id + '" ' +
      (shot ? 'data-snap-id="' + shot.id + '" ' : '') + 'href="' + e(entry.href) + '" aria-label="' + e(action+'，'+alt) + '">' +
      '<span><img draggable="false" src="' + e(image) + '" alt="' + e(alt) + '">' +
      (shot ? '' : '<span class="review-slip"><em>' + e(game.platform) + '　/　' + e(entry.verdict || '游历') +
        '</em><q>' + e(openingLine(entry)) + '</q><i>Llugaes</i></span>') + '</span>' +
      '<small>' + entry.type + '　·　' + displayDate(date) + (items.length>1 ? '　　 ' + (item+1) + ' / ' + items.length : '') + '</small>' +
      '<strong>' + e(game.title) + '</strong></a>'
    const print = pocket.firstElementChild
    const img = print.querySelector('img')
    img.onerror = () => {
      if (img.getAttribute('src') !== game.jacket) img.src = game.jacket
      else img.hidden = true
    }
    if (selected) print.focus({preventScroll:true})
    if (direction && ui.motion()) print.animate([
      {opacity:.24,transform:'perspective(710px) rotateY('+direction*25+'deg) rotate('+direction*4+'deg) translateX('+direction*8+'%)'},
      {opacity:1,transform:'none'}], {duration:420,easing:'cubic-bezier(.18,.74,.24,1)'})
    if (changeDay || strip.children.length !== items.length) {
      strip.hidden = items.length < 2
      strip.innerHTML = strip.hidden ? '' : items.map(({game:g,shot:s,type},i) =>
        '<button data-day-item="' + i + '" aria-label="' + e((i+1)+'，'+g.title+'，'+type) +
        '"><img draggable="false" src="' + e(s?.url||g.cover) + '" alt=""><b>' + (s ? i+1 : '文') + '</b></button>').join('')
    }
    for (const btn of strip.children) {
      const active = +btn.dataset.dayItem === index
      btn.setAttribute('aria-pressed',String(active))
      if (active) strip.scrollLeft = btn.offsetLeft - (strip.clientWidth-btn.offsetWidth)/2
    }
    links.innerHTML = '<a class="gold" data-day-open href="' + e(entry.href) + '">' + action + '</a>' +
      '<a href="' + boxLink(game.id) + '">开游戏盒</a>' +
      (shot ? '<button data-take="' + game.id + '" data-photo-id="' + shot.id + '">挂到墙上</button>' :
        game.film ? '<button data-take="' + game.id + '" data-insert>放进主机</button>' : '')
  }
  function refresh() {
    if (held != null || drag) {
      pending = true
      return
    }
    pending = false
    leaves = pages()
    current = null
    if (!leaves.length) {
      const date = new Date()
      dateSheet([date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-'))
      album.hidden = true
      return
    }
    album.hidden = false
    const years = new Map()
    for (const {date,items} of leaves) {
      const year = date.slice(0,4)
      if (!years.has(year)) years.set(year,[])
      years.get(year).push('<option value="' + date + '">' + displayDate(date) + '　·　' + items.length + ' 条</option>')
    }
    choose.innerHTML = [...years].map(([year,options]) => '<optgroup label="' + year + ' 年">' + options.join('') + '</optgroup>').join('')
    const spot = locateDay(leaves, request)
    fallback = !spot
    show(spot?.page || 0, spot?.item || 0, 0, false)
  }
  // A late network response must not remove the card holding the pointer.
  // Let the release, navigation and possible drop complete before repainting.
  pocket.onpointerdown = ev => {
    if (ev.isPrimary && ev.button === 0) held = ev.pointerId
  }
  function flush() {
    if (pending) requestAnimationFrame(() => {
      if (pending && !signal.signal.aborted) refresh()
    })
  }
  for (const name of ['pointerup','pointercancel','lostpointercapture','blur'])
    window.addEventListener(name,ev => {
      if (ev.type === 'blur' ? ev.target !== window : ev.pointerId !== held) return
      held = null
      flush()
    },{signal:signal.signal,capture:true})
  function leaf(delta) { show(current+delta,0,delta) }
  function pick(delta) {
    const total = leaves[current].items.length
    if (total > 1) show(current,(index+delta+total)%total,delta)
  }
  choose.onchange = () => {
    const n = leaves.findIndex(p => p.date === choose.value)
    show(n,0,Math.sign(n-current))
  }
  for (const btn of album.querySelectorAll('[data-leaf]')) btn.onclick = () => leaf(+btn.dataset.leaf)
  strip.onclick = ev => {
    const btn = ev.target.closest('[data-day-item]')
    if (btn && +btn.dataset.dayItem !== index) show(current,+btn.dataset.dayItem,Math.sign(+btn.dataset.dayItem-index))
  }
  wrapper.closest('dialog').addEventListener('keydown', ev => {
    if (!leaves.length || ev.defaultPrevented || ev.altKey || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.target.matches('select,input')) return
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(ev.key)) return
    ev.preventDefault()
    if (ev.key === 'Home') show(0,0,-1)
    else if (ev.key === 'End') show(leaves.length-1,0,1)
    else if (ev.key==='ArrowUp' || ev.key==='ArrowDown') pick(ev.key==='ArrowUp' ? -1 : 1)
    else leaf(ev.key==='ArrowLeft' ? 1 : -1)
  },{signal:signal.signal})
  const reach = ev => {
    const dx = drag.x-ev.clientX, dy = drag.y-ev.clientY
    return Math.abs(dx)>Math.abs(dy) ? dx : dy
  }
  page.onpointerdown = ev => {
    if (ev.button !== 0 || !ev.isPrimary || drag || !leaves.length) return
    drag = {x:ev.clientX,y:ev.clientY,id:ev.pointerId}
    page.setPointerCapture(ev.pointerId)
  }
  page.onpointermove = ev => {
    if (drag?.id !== ev.pointerId || !ui.motion()) return
    const y = reach(ev)
    const strength = leaves[current+Math.sign(y)] ? .43 : .086
    page.style.transform = 'perspective(660px) rotateX(' + Math.max(-61, Math.min(61,y*strength)) + 'deg)'
  }
  page.onpointerup = page.onlostpointercapture = page.onpointercancel = ev => {
    if (drag?.id !== ev.pointerId) return
    const distance = reach(ev)
    drag = null
    if (ev.type==='pointerup' && Math.abs(distance)>28 && leaves[current+Math.sign(distance)]) leaf(Math.sign(distance))
    page.style.transform = ''
    flush()
  }
  refresh()
  window.addEventListener('loft:library',refresh,{signal:signal.signal})
  return () => { signal.abort(); page.remove() }
}
