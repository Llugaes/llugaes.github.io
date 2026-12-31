import { escapeHTML as e } from '../content.js'
import { selectBooks, jacket, boxLink, articleLink, photoLink, number } from './collection.js?v=31'
import { library, presented, lookup, discFilm, setSide, otherSide } from './furniture.js?v=38'
import { stationId } from './programs.js?v=15'
import { cue } from './sound.js?v=38'
import { updateStackButton, bindStackButton } from './next-cases.js?v=38'

const session = 'loft-cabinet-v1'
const read = () => {
  try { return JSON.parse(sessionStorage.getItem(session)) || {} } catch { return {} }
}
const memory = read()
function remember(state) {
  Object.assign(memory, state)
  try { sessionStorage.setItem(session, JSON.stringify(state)) } catch {}
}
const heading = { films: '放映', written: '游历', frames: '截图' }
export function shelf(body, route, ui) {
  const state = {
    filter: route.id || !Object.hasOwn(heading, memory.filter) ? '' : memory.filter,
    platform: route.id ? '' : memory.platform || '',
    query: route.id ? '' : memory.query || '',
    chosen: route.id || memory.chosen || presented().id,
  }
  let waitingFor = state.chosen
  // A painted spine is a one-time selection. Once the visitor browses, Back
  // should restore their current filters and box instead of the original spine.
  function browse() {
    waitingFor = ''
    if (route.id && location.hash !== '#shelf') ui.replace('#shelf')
  }
  body.innerHTML = '<section class="cabinet-interior">' +
    '<div class="shelf-tools">' +
      '<div class="brass-tabs" aria-label="按内容选游戏">' +
        [['','全部'],['films','能放映'],['written','写过游历'],['frames','拍过照']].map(([k,t]) =>
          '<button type="button" data-filter="' + k + '">' + t + '</button>').join('') +
      '</div><select aria-label="游戏平台"><option value="">全平台</option><option>Steam</option><option value="PS">PlayStation</option><option value="Nintendo">Switch</option></select>' +
      '<label class="search-spine"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.8"/><path d="m15.5 15.5 6 6"/></svg>' +
      '<input type="search" placeholder="找游戏或评测原文" maxlength="80" aria-label="找游戏或评测原文"></label></div>' +
    '<div class="woodwork" role="group" aria-label="游戏盒"></div>' +
    '<section class="pull-out" aria-label="拿到手里的游戏"></section>' +
    '<div class="ledge"><button type="button" data-turn="-1" aria-label="上一架">‹</button><span class="locator"></span>' +
      '<button type="button" data-turn="1" aria-label="下一架">›</button><button type="button" class="surprise">抽一盒</button>' +
      '<a href="./game-journal/" class="inventory">完整目录 ↗</a></div></section>'
  const room = body.querySelector('.cabinet-interior')
  const rack = room.querySelector('.woodwork')
  const selected = room.querySelector('.pull-out')
  const search = room.querySelector('input')
  const select = room.querySelector('select')
  search.value = state.query
  select.value = state.platform
  let page = 0, cols, rows, slots = 0, display = [], startX, startY, lastScroll = 0
  function options() {
    for (const b of room.querySelectorAll('[data-filter]'))
      b.setAttribute('aria-pressed', b.dataset.filter === state.filter)
  }
  function chooseSide(g) {
    const film = discFilm(g)
    const id = stationId(film)
    for (const b of selected.querySelectorAll('[data-side]')) {
      b.setAttribute('aria-pressed', String(b.dataset.side === id))
    }
    const version = film.src ? '我的实录' : '官方预告'
    selected.querySelector('[data-insert]').setAttribute('aria-label','放进主机，播放' + version)
    selected.querySelector('[data-enqueue]').dataset.enqueue = id
    const preview = selected.querySelector('[data-watch]')
    preview.href = '#tv=' + id
    preview.setAttribute('aria-label','在电视上试看' + version)
    selected.querySelector('.case-preview').setAttribute('aria-description',
      '已选' + version + '，可拖回客厅插入主机或加入片单')
    updateStackButton(selected)
  }
  function showcase(g, animate) {
    if (!g) {
      selected.innerHTML = ''
      return
    }
    state.chosen = g.id
    for (const a of rack.querySelectorAll('[data-pick]')) {
      const focus = a.dataset.pick === g.id
      a.setAttribute('aria-pressed', String(focus))
      a.tabIndex = focus ? 0 : -1
    }
    const media = g.film?.src ? '我的实录' : g.film?.scenes ? '官网片段' : g.film ? (g.film.edition || '游戏') + '预告' : ''
    const alternative = otherSide(g.id)
    const item = [g.platform, g.year, g.playtime].filter(Boolean).join('　·　')
    selected.innerHTML = '<a class="case-preview" draggable="false" aria-description="拖回客厅，放到主机、画框、地毯的游戏堆或蛋白身上" href="' + boxLink(g.id) + '" aria-label="打开《' + e(g.title) +
      '》立体游戏盒">' + jacket(g, 'big-sleeve') + '</a>' +
      '<div class="book-name"><small>' + e(item) + '</small><h3>' + e(g.title) + '</h3>' +
      (g.excerpt ? '<p>' + e(g.excerpt) + '</p>' : '') + '</div>' +
      '<div class="book-actions"><button type="button" class="gold" ' + (g.film ? 'data-insert ' : '') +
      'data-take="' + g.id + '">' + (g.film ? '放进主机' : '放进客厅') + '</button>' +
      '<a class="outline" href="' + boxLink(g.id) + '">打开游戏盒</a></div>' +
      '<div class="book-edges">' +
      (alternative ? '<div class="disc-sides" role="group" aria-label="选择这盒游戏的片源">' +
        '<button type="button" data-side="' + g.id + '">实录</button>' +
        '<button type="button" data-side="' + stationId(alternative) + '">预告</button></div>' : '') +
      (g.film ? '<button data-enqueue="' + g.id + '" type="button"></button>' : '') +
      (g.film ? '<a data-watch href="#tv=' + g.id + '">' + (alternative ? '试看' : media) + '</a>' : '') +
      (g.written ? '<a href="' + articleLink(g.id) + '">读游历</a>' : '') +
      (g.shots.length ? '<a href="' + photoLink(g.shots[0].id) + '">' + g.shots.length + ' 张截图</a>' : '') +
      '<a href="./game-journal/#game=' + g.id + '">详情 ↗</a></div>'
    if (alternative) chooseSide(g)
    else updateStackButton(selected)
    if (animate && ui.motion()) {
      const front = selected.querySelector('.case-preview')
      const slot = rack.querySelector('[aria-pressed=true]')
      const frame = front.getBoundingClientRect()
      const origin = slot?.getBoundingClientRect()
      if (frame.width && origin) {
        const x = origin.left - frame.left + (origin.width - frame.width) / 2
        const y = origin.top - frame.top + (origin.height - frame.height) / 2
        front.animate([
          { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + origin.width / frame.width + ') rotateY(-30deg)' },
          { transform: 'translate(3%, -4%) scale(1.03) rotateY(9deg) rotateZ(2deg)', offset: .78 },
          { transform: 'none' }
        ], { duration: 550, easing: 'cubic-bezier(.18,.72,.26,1)' })
      }
    }
    if (!waitingFor || waitingFor === g.id) {
      waitingFor = ''
      remember(state)
    }
  }
  function draw(direction = 0) {
    const pages = Math.ceil(display.length / slots)
    page = Math.max(0, Math.min(page, pages - 1))
    const slice = display.slice(page * slots, (page + 1) * slots)
    if (slice.length) {
      rack.innerHTML = Array.from({length: rows}, (_,j) => '<div class="plank">' +
        slice.slice(j * cols, (j + 1) * cols).map((g, k) =>
          '<button type="button" data-pick="' + g.id + '" title="' + e(g.title) + '" aria-label="挑选《' + e(g.title) + '》" style="--order:' + k + '">' +
          jacket(g) + '<span class="slip">' + e(g.title) + '</span></button>').join('') + '</div>').join('')
    } else {
      rack.innerHTML = '<div class="empty-shelf"><p>这一架没有匹配的游戏。</p><button type="button" class="outline" data-reset>看看全部</button></div>'
    }
    if (ui.motion() && direction) {
      for (const a of rack.querySelectorAll('.plank button')) {
        a.animate([{opacity: .2, transform: 'translateX(' + direction * 26 + 'px) rotateY(-18deg)'}, {opacity: 1, transform: 'none'}],
          {duration: 290, delay: Number(a.style.getPropertyValue('--order')) * 23, easing: 'ease-out', fill: 'backwards'})
      }
    }
    const picked = slice.find((g) => g.id === state.chosen) || slice[0]
    showcase(picked, false)
    room.querySelector('.locator').textContent = (pages ? number(page + 1) + ' / ' + number(pages) + '　' : '') + display.length + ' 盒'
    for (const b of room.querySelectorAll('[data-turn]')) b.disabled = pages <= 1
    room.querySelector('.surprise').disabled = display.length < 2
    options()
  }
  function refresh(keep = false) {
    display = selectBooks(library(), state)
    const index = keep ? display.findIndex((g) => g.id === state.chosen) : 0
    page = Math.floor(Math.max(0, index) / slots)
    draw()
  }
  function resize() {
    const width = rack.clientWidth, height = rack.clientHeight
    if (!width || !height) return
    const nextRows = height < 247 ? 1 : 2
    const nextCols = Math.max(3, Math.min(8, Math.floor(width / Math.max(85, Math.min(170, height / nextRows * .55)))))
    if (rows === nextRows && cols === nextCols) return
    rows = nextRows
    cols = nextCols
    slots = cols * rows
    rack.style.setProperty('--columns', cols)
    rack.style.setProperty('--rows', rows)
    refresh(true)
  }
  function step(direction) {
    browse()
    const total = Math.ceil(display.length / slots)
    if (total <= 1) return
    page = (page + direction + total) % total
    draw(direction)
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(rack)
  search.oninput = () => { browse(); state.query = search.value; refresh() }
  select.onchange = () => { browse(); state.platform = select.value; refresh() }
  room.onclick = (event) => {
    const button = event.target.closest('button')
    if (!button) return
    browse()
    const data = button.dataset
    if ('side' in data) {
      if (button.getAttribute('aria-pressed') === 'true' || !setSide(state.chosen, data.side)) return
      chooseSide(lookup(state.chosen))
      cue('plastic', .23)
      cue('key', .21, 0, .14)
      if (ui.motion()) {
        const sleeve = selected.querySelector('.big-sleeve')
        sleeve.getAnimations().filter(a => a.id === 'turn-disc').forEach(a => a.cancel())
        sleeve.animate([{ transform: getComputedStyle(sleeve).transform },
          { transform:'translateY(-5%) rotateY(48deg) rotateZ(-3deg)', offset:.4 },
          { transform:'rotateY(-17deg) rotateX(5deg) rotateZ(3deg)' }],
          { id:'turn-disc', duration:460, easing:'cubic-bezier(.24,.66,.3,1)' })
      }
    } else if ('filter' in data) {
      state.filter = data.filter
      refresh()
    } else if ('turn' in data) step(Number(data.turn))
    else if ('pick' in data) {
      if (data.pick === state.chosen) ui.open(boxLink(data.pick), button)
      else showcase(lookup(data.pick), true)
    } else if (button.classList.contains('surprise')) {
      const options = display.filter((g) => g.id !== state.chosen)
      const g = options[Math.floor(Math.random() * options.length)]
      if (!g) return
      page = Math.floor(display.indexOf(g) / slots)
      state.chosen = g.id
      draw(1)
      showcase(g, true)
    } else if ('reset' in data) {
      state.query = search.value = ''
      state.platform = select.value = ''
      state.filter = ''
      refresh()
      search.focus()
    }
  }
  rack.onkeydown = (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
    // A short search result only has one row. Moving up by the full row
    // width can produce a negative JS remainder and lose the selection.
    const stride = display.length <= cols ? 1 : cols
    const delta = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -stride, ArrowDown: stride}[event.key]
    if (!delta || !display.length) return
    browse()
    event.preventDefault()
    const index = (display.findIndex((g) => g.id === state.chosen) + delta + display.length) % display.length
    const g = display[index]
    if (Math.floor(index / slots) !== page) {
      page = Math.floor(index / slots)
      state.chosen = g.id
      draw(Math.sign(delta))
    } else showcase(g, true)
    rack.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true })
  }
  rack.addEventListener('wheel', (event) => {
    if (event.ctrlKey || Math.abs(event.deltaY) < 6) return
    event.preventDefault()
    if (performance.now() - lastScroll < 420) return
    lastScroll = performance.now()
    step(Math.sign(event.deltaY))
  }, { passive: false })
  rack.ontouchstart = (ev) => {
    startX = ev.touches.length === 1 ? ev.touches[0].clientX : null
    startY = ev.touches[0].clientY
  }
  rack.ontouchend = (ev) => {
    if (startX === null || ev.touches.length) return
    const dx = ev.changedTouches[0].clientX - startX
    if (Math.abs(dx) > 42 && Math.abs(dx) > 1.4 * Math.abs(ev.changedTouches[0].clientY - startY)) step(-Math.sign(dx))
  }
  const update = () => {
    if (waitingFor && lookup(waitingFor)) state.chosen = waitingFor
    if (slots) refresh(true)
  }
  window.addEventListener('loft:library', update)
  const off = bindStackButton(selected)
  return () => {
    off()
    observer.disconnect()
    window.removeEventListener('loft:library', update)
  }
}
