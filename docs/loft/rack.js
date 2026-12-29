import { art, boxLink } from './collection.js?v=31'
import { lookup, presented, roomLink, hideTag, discFilm, station, lineup } from './furniture.js?v=31'
import { channels, stationId } from './programs.js?v=15'
import { cue } from './sound.js?v=31'
import { unpack, seat, placeAt, resolveRow } from './picks.js?v=26'
import { loadingLibrary, journalForGame } from './welcome.js?v=14'

const storage = 'loft-six-boxes-v1'
const same = (a,b) => a.join('.') === b.join('.')
const inside = (r,x,y,pad = 0) => x >= r.left-pad && x <= r.right+pad && y >= r.top-pad && y <= r.bottom+pad

export function pullShelf(room, goHome) {
  const root = document.documentElement
  const rack = room.querySelector('.painted-rack')
  const spines = [...rack.children]
  const original = spines.map(a => a.dataset.game)
  let saved, visiting, pending, row, selected = 0, offered, taking, openedFrom, awaiting = false, refresh = false
  const url = new URL(location.href)
  const cabinet = room.querySelector('.collection')
  cabinet.setAttribute('aria-keyshortcuts','R')
  cabinet.setAttribute('aria-description','长按抽盒，或按 R 拉出手边的六盒游戏')
  cabinet.dataset.tag = '点开游戏柜 · 长按拉出书架'
  try { saved = unpack(localStorage.getItem(storage)) } catch {}
  // A preview travels with this URL. Some browsers discard history.state
  // on reload. The plain home URL always opens the personal shelf.
  function rememberVisit() {
    const here = new URL(location.href)
    if (pending) here.searchParams.set('rack',pending.join('.'))
    else here.searchParams.delete('rack')
    try { history.replaceState(history.state, '', here.href) } catch {}
  }
  pending = unpack(url.searchParams.get('rack'))
  if (url.searchParams.has('rack') && !pending) rememberVisit()

  const tray = document.createElement('section')
  tray.className = 'display-shelf'
  tray.id = 'loft-shelf'
  cabinet.setAttribute('aria-controls',tray.id)
  cabinet.setAttribute('aria-expanded','false')
  tray.hidden = true
  tray.setAttribute('aria-label','手边的六盒游戏')
  tray.innerHTML = '<div class="tray-rail">' +
    '<div class="tray-wood" aria-hidden="true"></div>' +
    '<div class="tray-head"><div aria-live="polite" aria-atomic="true"><b></b><strong></strong></div>' +
      '<button type="button" data-run-row aria-label="按书架顺序追加到接播片单" title="把这一排加到片单末尾">' +
        '<svg aria-hidden="true" viewBox="0 0 22 18"><path d="M3 4h9M3 9h6M3 14h6"/><path d="m14 8 6 3.5-6 3.5Z"/></svg><span>接播</span></button>' +
      '<button type="button" data-undo-shelf>撤回</button>' +
      '<button type="button" data-original-shelf>还原</button>' +
      '<button type="button" data-stow aria-label="收回书架">×</button></div>' +
    '<div class="trays"></div><p></p></div>'
  const undo = tray.querySelector('[data-undo-shelf]')
  const reset = tray.querySelector('[data-original-shelf]')
  const enqueue = tray.querySelector('[data-run-row]')
  const title = tray.querySelector('strong')
  const label = tray.querySelector('b')
  const note = tray.querySelector('p')
  const rail = tray.querySelector('.trays')
  const slots = spines.map((a,i) => {
    a.setAttribute('aria-keyshortcuts','R')
    const link = document.createElement('a')
    link.className = 'rack-case'
    link.dataset.slot = i
    link.draggable = false
    link.innerHTML = '<i><img alt="" draggable="false"></i><span aria-hidden="true">0'+(i+1)+'</span>'
    link.addEventListener('focus', () => choose(i))
    link.addEventListener('pointermove', e => {
      // A layout change beneath an idle mouse must not steal the selection
      // from a keyboard or a controller.
      if (e.pointerType === 'touch' || taking || e.buttons || room.hasAttribute('data-picking')) return
      if (i !== selected && (e.movementX || e.movementY)) choose(i, rail.contains(document.activeElement))
      if (e.pointerType !== 'mouse' || !motion() || offered) return
      const fraction = e.offsetX / Math.max(1,link.clientWidth)
      link.style.setProperty('--lean', (fraction * 19 - 9).toFixed(1)+'deg')
      link.style.setProperty('--gloss', Math.round(102 - fraction * 100)+'%')
    }, {passive:true})
    link.addEventListener('pointerleave', () => {
      link.style.removeProperty('--lean')
      link.style.removeProperty('--gloss')
    })
    const img = link.querySelector('img')
    img.addEventListener('error',()=>link.setAttribute('data-missing',''))
    img.addEventListener('load',()=>link.removeAttribute('data-missing'))
    rail.append(link)
    return link
  })
  room.append(tray)
  const motion = () => root.dataset.motion === 'on'
  const changes = []
  let transient = false, feedback = '', timer
  function save(next) {
    if (visiting) return
    saved = next
    try { localStorage.setItem(storage, next.join('.')); transient = false }
    catch { transient = true }
  }
  function share() {
    const link = new URL(roomLink())
    // Once the owner has arranged the shelf, even a deliberate reset to
    // the original six is a choice. Untouched rooms keep the short URL.
    if (pending || saved) link.searchParams.set('rack',(pending || (awaiting ? saved : row)).join('.'))
    return link.href
  }
  function describe() {
    const game = lookup(row[selected])
    const held = offered || taking
    label.textContent = awaiting ? '正在取盒' : held ? '放到 0'+(selected+1) : feedback || (visiting ? '分享的书架' : '手边六盒')
    title.textContent = (held || game)?.title || ''
    title.title = title.textContent
    if (awaiting) note.textContent = '等游戏柜加载好，就能调整位置'
    else if (held) {
      note.textContent = held.id === game?.id ? '这一盒就在这里' :
        (row.includes(held.id) ? '和《' + game?.title + '》换位置' : '替换《' + game?.title + '》')
    } else if (tray.hasAttribute('data-scanning')) note.textContent = '滑到封面松手开盒 · 继续往下拖，带走这一盒'
    else if (feedback) note.textContent = lineup.paused ? '片单已暂停 · 点地毯上的游戏堆继续' :
      '点地毯上的游戏堆查看片单 · 没有影片的盒子会跳过'
    else if (visiting) note.textContent = '可以随手换位，不会改动自己的书架'
    else if (transient) note.textContent = '浏览器未开启存储，这一页里可以继续摆放'
    else note.textContent = matchMedia('(pointer:coarse)').matches ?
      '轻点开盒 · 按住拖到另一格，或拖到电视' : '点封面开盒 · 拖动换位 · Shift + 左右键移盒'
    undo.hidden = !changes.length || !!held || awaiting
    enqueue.hidden = !!held || awaiting
    reset.hidden = !!held || (!visiting && same(row,original))
    reset.textContent = visiting ? '回到我的' : '还原'
    tray.toggleAttribute('data-choosing',!!held)
    tray.toggleAttribute('data-offered',!!offered)
    if (offered) slots.forEach((slot,i)=>slot.setAttribute('aria-label','把《'+offered.title+'》放到第 '+(i+1)+' 格，原为《'+lookup(row[i])?.title+'》'))
  }
  function choose(i, focus = false) {
    const last = selected
    selected = (i + slots.length) % slots.length
    slots.forEach((el,j) => {
      el.tabIndex = j === selected ? 0 : -1
      el.toggleAttribute('data-front',j === selected)
      spines[j].toggleAttribute('data-tipped',j === selected)
    })
    if (focus && document.activeElement !== slots[selected]) slots[selected].focus({preventScroll:true})
    if (last !== selected && !tray.hidden) cue('key',.13,selected*.12-.13,0,1+.04*selected)
    describe()
  }
  function paint(next) {
    row = next
    const id = presented()?.id
    row.forEach((key,i) => {
      const spine = spines[i], box = slots[i]
      const g = lookup(key)
      if (!g) return
      spine.href = '#shelf='+key
      spine.dataset.game = box.dataset.game = key
      spine.style.setProperty('--spine','url("'+art(key)+'")')
      spine.dataset.tag = g.title + ' · 长按拉出整排'
      spine.setAttribute('aria-label','从书架抽出《'+g.title+'》，长按或按 R 拉出整排')
      spine.toggleAttribute('data-on',id===key)
      box.toggleAttribute('data-on',id===key)
      box.href = boxLink(key)
      box.dataset.platform = key.split('-')[0]
      box.querySelector('i').dataset.name = g.title
      box.setAttribute('aria-label','第 '+(i+1)+' 格，打开《'+g.title+'》')
      const img = box.querySelector('img')
      if (img.getAttribute('src') !== g.jacket) img.src = g.jacket
    })
    choose(selected)
  }
  function restore() {
    refresh = false
    const next = resolveRow(pending,saved,original,lookup)
    // The fast TV catalog omits boxes without a trailer. Never write the
    // temporary stand-ins over a real shelf while the library is arriving.
    awaiting = !!(pending || saved) && next !== (pending || saved) &&
      loadingLibrary() && journalForGame()?.mode !== 'live'
    if (pending && !awaiting && next !== pending) {
      pending = null
      rememberVisit()
    }
    visiting = !!pending
    paint(next)
  }
  restore()
  window.addEventListener('loft:library', () => {
    if (taking || tray.hasAttribute('data-scanning')) refresh = true
    else restore()
  })
  window.addEventListener('loft:change', () => {
    slots.forEach(a => a.toggleAttribute('data-on',a.dataset.game===presented()?.id))
  })
  const mast = document.querySelector('.mast')
  const face = room.querySelector('[data-pet]')
  const screen = room.querySelector('.screen-face')
  const reposition = () => {
    if (tray.hidden) return
    const edge = rack.getBoundingClientRect()
    const ceiling = mast.offsetHeight + 4
    const head = face.offsetTop || edge.top
    const right = Math.min(room.clientWidth-7,edge.right+26)
    const cinema = screen.getBoundingClientRect()
    const middle = cinema.left + cinema.width/2
    let floor = Math.min(head - Math.min(30,face.offsetHeight*.26), edge.top-17)
    let width = room.clientWidth-14
    if (cinema.width) {
      // Leave a clear path to the film for a box pulled off the shelf.
      if (right-middle >= 230) width = Math.min(width,right-middle-Math.min(34,right-middle-218))
      else floor = Math.min(floor,cinema.top+cinema.height/2-18)
    }
    const space = Math.max(79,Math.floor(floor-ceiling))
    tray.style.setProperty('--max-rail',Math.floor(width)+'px')
    tray.toggleAttribute('data-compact',space<190)
    tray.toggleAttribute('data-pocket',space<135)
    tray.style.setProperty('--max-case',Math.max(36,space-(space<135?43:space<190?77:123))+'px')
    const w = tray.offsetWidth
    // The projected film, the room height and a large text setting can
    // each narrow the heading independently of the viewport width.
    tray.toggleAttribute('data-slim',w < 30 * parseFloat(getComputedStyle(tray).fontSize))
    const h = tray.offsetHeight
    const x = Math.max(6,right-w)
    const y = Math.max(ceiling,floor-h)
    tray.style.left = x + 'px'
    tray.style.top = y + 'px'
    tray.style.setProperty('--hinge-x', Math.round(edge.left + edge.width/2 - x) + 'px')
    tray.style.setProperty('--hinge-y', Math.round(edge.top + edge.height/2 - y) + 'px')
  }
  const observer = new ResizeObserver(reposition)
  observer.observe(room)
  observer.observe(tray)
  observer.observe(rack)
  observer.observe(face)
  observer.observe(mast)
  observer.observe(screen)
  function unfold(i = 0, keys = false) {
    const first = tray.hidden
    if (first) {
      openedFrom = document.activeElement
      hideTag()
      tray.hidden = false
      room.setAttribute('data-shelf-out','')
      cabinet.setAttribute('aria-expanded','true')
      cue('slide',.245,.42,0,.88)
    }
    if (first || i !== selected || keys) choose(i, keys)
    if (first) reposition()
    if (first && motion()) {
      // Only swing the wooden back, never the controls. A player can pick
      // the next box immediately, even during a slow frame after a 3D view.
      const inHand = taking || tray.hasAttribute('data-scanning')
      if (!inHand) tray.querySelector('.tray-wood').animate([
        {transform:'perspective(780px) rotateY(-34deg) rotateX(12deg) scale(.22)'},
        {transform:'perspective(780px) rotateY(3deg) scale(1.018)',opacity:1,offset:.8},
        {transform:'none',opacity:1}
      ],{id:'shelf-open',duration:360,easing:'cubic-bezier(.21,.75,.3,1)'})
      tray.querySelector('.tray-rail').animate([{opacity:inHand ? .3 : 0},{opacity:1}],
        {id:'shelf-open',duration:inHand?125:195})
      slots.forEach((el,j)=>el.querySelector('i').animate([
        {translate:inHand?'8px 18%':'19% 30%',rotate:'12deg',opacity:.28},
        {translate:'0 -4%',rotate:'-2deg',opacity:1,offset:.73},
        {translate:'0 0',rotate:'0deg',opacity:1}
      ],{id:'shelf-open',duration:260,delay:23*(slots.length-j-1),easing:'ease-out',fill:'backwards'}))
    }
  }
  function stow(focus = false) {
    if (tray.hidden) return
    for (const a of tray.getAnimations({subtree:true})) if (a.id === 'shelf-open') a.cancel()
    feedback = ''
    clearTimeout(timer)
    const restoreLabels = !!offered
    offered = taking = null
    tray.hidden = true
    if (restoreLabels) paint(row)
    tray.removeAttribute('data-away')
    tray.removeAttribute('data-scanning')
    room.removeAttribute('data-shelf-out')
    cabinet.setAttribute('aria-expanded','false')
    if (focus) {
      const back = openedFrom?.offsetWidth && !openedFrom.closest('[inert]') && openedFrom !== document.body
        ? openedFrom : rack.inert ? room.querySelector('.collection') : spines[selected]
      back.focus({preventScroll:true})
    }
    hideTag()
  }
  function exchange(next, i, focus = false, record = true) {
    offered = taking = null
    feedback = ''
    const before = row
    if (!same(row,next)) {
      if (record) {
        changes.push(row)
        if (changes.length > 24) changes.shift()
      }
      if (visiting) { pending = next; rememberVisit() }
      else pending = null
      save(next)
      paint(next)
      cue('catch',.285,.3)
      if (motion()) next.forEach((id,k) => {
        if (before[k] === id) return
        const from = before.indexOf(id)
        const image = slots[k].querySelector('i')
        const x = from < 0 ? 0 : slots[from].offsetLeft - slots[k].offsetLeft
        image.animate([
          {translate:x+'px -18%',rotate:(k<i?-9:8)+'deg',opacity:from < 0 ? .35 : 1},
          {translate:'0 -4%',rotate:'-2deg',opacity:1,offset:.76},
          {translate:'0 0',rotate:'0deg',opacity:1}
        ],{duration:395,easing:'cubic-bezier(.25,.75,.3,1)'})
      })
    } else paint(row)
    choose(i,focus)
  }
  function put(game, index, keys = false) {
    if (awaiting || !game || !lookup(game.id)) return
    unfold(index)
    exchange(seat(row,game.id,index),index,keys)
  }
  // A shelf is an ordered set of games. The rug holds exact editions.
  // Append only new films without retuning, unpausing or clearing the rug.
  function runRow() {
    if (enqueue.hidden || tray.hidden) return
    const now = channels[station()]
    const pile = room.querySelector('.stack').getBoundingClientRect()
    let count = 0, playable = false
    slots.forEach((slot,i) => {
      const game = lookup(row[i])
      if (!game?.film) return
      playable = true
      const film = discFilm(game)
      if (film === now || !lineup.add(stationId(film))) return
      const delay = 94 * count++
      setTimeout(()=>cue('plastic',.16,.28-i*.09,0,.88+i*.036),delay)
      if (!motion()) return
      const img = slot.querySelector('img')
      const r = img.getBoundingClientRect()
      const copy = img.cloneNode()
      copy.className = 'carried-edition'
      copy.style.width = r.width + 'px'
      document.body.append(copy)
      const flight = copy.animate([
        { transform:'translate('+r.x+'px,'+r.y+'px) rotate(-6deg)' },
        { transform:'translate('+(r.x-22)+'px,'+(r.y-25)+'px) rotate(6deg)',offset:.23 },
        { transform:'translate('+(pile.left+(pile.width-r.width)/2)+'px,'+(pile.top+pile.height/2-r.height/2)+
          'px) rotateX(56deg) rotate(-25deg) scale(.55)',opacity:.22 }
      ],{duration:510,delay,easing:'cubic-bezier(.35,.04,.31,1)',fill:'both'})
      flight.onfinish = flight.oncancel = () => copy.remove()
    })
    if (!count) cue('key',.14)
    feedback = count ? '已加 '+count+' 盒' : playable ? '没有新片' : '暂无影片'
    describe()
    clearTimeout(timer)
    timer = setTimeout(()=>{ feedback=''; describe() },2650)
  }
  enqueue.onclick = runRow
  undo.onclick = () => {
    if (!undo.hidden && changes.length) exchange(changes.pop(),selected,true,false)
  }
  reset.onclick = () => {
    if (visiting) {
      pending = null
      rememberVisit()
      changes.length = 0
      restore()
      choose(selected,true)
      return
    }
    exchange(original,0,true)
  }
  tray.querySelector('[data-stow]').onclick = () => stow(true)
  tray.addEventListener('click', e => {
    const link = e.target.closest('[data-slot]')
    if (!link) return
    if (!offered) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const i = Number(link.dataset.slot)
      const panel = document.querySelector('.loft-rooms-panel')
      panel.addEventListener('close',()=>{
        if (!tray.hidden || panel.open || document.activeElement !== document.body) return
        const target = rack.inert ? cabinet : spines[i]
        target.focus({preventScroll:true})
      },{once:true})
      return
    }
    e.preventDefault()
    put(offered, Number(link.dataset.slot), true)
  })
  function invite() {
    const dialog = document.querySelector('dialog[open]')
    if (dialog) {
      const id = dialog.querySelector('.case-preview')?.hash.slice(5)
      const game = lookup(id)
      if (awaiting || !game || dialog.dataset.inside !== 'shelf') return
      dialog.addEventListener('close',()=>{
        offered = game
        unfold(Math.max(0,row.indexOf(game.id)),true)
      }, {once:true})
      goHome()
    } else if (tray.hidden) unfold(Math.max(0,row.indexOf(document.activeElement.dataset.game || presented()?.id)),true)
    else stow(true)
  }
  function shift(delta, move) {
    const i = (selected + delta + slots.length) % slots.length
    if (move && !offered) put(lookup(row[selected]),i,true)
    else choose(i,true)
  }
  document.addEventListener('pointerdown', e => {
    if (e.isPrimary && !tray.hidden && !tray.contains(e.target) && !taking) stow()
  },true)
  document.addEventListener('keydown',e => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing ||
        room.hasAttribute('data-picking') || root.matches('[data-writing],[data-exploring],[data-scenery]') ||
        e.target.matches('input,select,textarea,[contenteditable]')) return
    if (e.key.toLowerCase()==='r' && !e.repeat) invite()
    else if (tray.hidden) return
    else if (e.key==='Escape') stow(true)
    else if (e.key==='Backspace') undo.click()
    else if (e.key==='ArrowLeft' || e.key==='ArrowRight') shift(e.key==='ArrowLeft'?-1:1,e.shiftKey)
    else if (['h','c','?','？'].includes(e.key.toLowerCase())) return stow()
    else return
    e.preventDefault()
  },true)
  tray.addEventListener('focusout',e=>{
    if (!room.hasAttribute('data-picking') && e.relatedTarget && !tray.contains(e.relatedTarget)) stow()
  })
  new MutationObserver(()=>{
    if (document.querySelector('dialog[open]') && !taking) stow()
  }).observe(document.body,{subtree:true,attributeFilter:['open']})
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) stow() })
  function followLink() {
    if (location.hash !== '#rack' || document.querySelector('dialog[open]')) return
    try { history.replaceState(history.state,'',location.pathname+location.search) } catch {}
    if (tray.hidden) invite()
  }
  window.addEventListener('hashchange',followLink)
  followLink()
  return {
    share, invite, stow, shift, runRow,
    get active() { return !tray.hidden },
    get choosing() { return !!offered },
    select: () => slots[selected].click(),
    undo: () => undo.click(),
    show(index) {
      tray.setAttribute('data-scanning','')
      unfold(index,true)
    },
    browse(e) {
      if (tray.hidden) return
      const rect = rail.getBoundingClientRect()
      if (!inside(rect,e.clientX,e.clientY,3)) return
      const i = placeAt(rect,e.clientX)
      if (i !== selected) choose(i,true)
      return lookup(row[i])
    },
    // Keep the fixed hit planes still while the drawn covers spring out.
    target(e, game, fromTray) {
      if (awaiting) return -1
      const {clientX:x,clientY:y} = e
      const r = rack.getBoundingClientRect()
      if (inside(r,x,y,e.pointerType==='touch'?12:6)) {
        taking = game
        tray.removeAttribute('data-away')
        unfold(placeAt(r,x))
        return selected
      }
      if (tray.hidden) return -1
      const edge = rail.getBoundingClientRect()
      if (inside(edge,x,y,5)) {
        const i = placeAt(edge,x)
        if (taking === game && selected === i && !tray.hasAttribute('data-away')) return i
        taking = game
        tray.removeAttribute('data-away')
        choose(i)
        return selected
      }
      // The six large targets fan out from a very narrow row of spines.
      // Don't fold the shelf in the gap between them.
      const deck = tray.getBoundingClientRect()
      const bridge = x >= deck.left-10 && x <= Math.max(deck.right,r.right)+12 &&
        y >= deck.bottom && y <= r.bottom
      if (!fromTray && !bridge && !inside(deck,x,y,15)) stow()
      if (fromTray) tray.toggleAttribute('data-away',!inside(deck,x,y,3))
      return -1
    },
    finish(keep) {
      taking = null
      tray.removeAttribute('data-away')
      tray.removeAttribute('data-scanning')
      if (refresh) restore()
      if (!keep) stow()
      else describe()
    },
    land: put,
  }
}
