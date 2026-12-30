import { drawPrize } from './ticket.js'
import { journalForGame, loadingLibrary } from './welcome.js?v=14'
import { dayPages, dayOf } from './dates.js?v=31'
import { timetable, markAt, bridgePosition, memento } from './timetable.js?v=31'
import { hideTag, library, lookup, presented, showTag } from './furniture.js?v=35'
import { cue } from './sound.js?v=33'
import { validId } from './collection.js?v=31'
import { tapActions } from './tap.js?v=22'

const motion = () => document.documentElement.dataset.motion === 'on'
const rails = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End']
const dots = date => date.replaceAll('-','.')
const digits = n => String(n).padStart(2,'0')
const syncTable = () => timetable(dayPages(journalForGame(),library()))

export function railway(room, ticket, friend, roomLink, navigate) {
  const bridge = room.querySelector('.line-stop')
  const pick = selector => ticket.querySelector(selector)
  const coupon = pick('.coupon')
  let image = coupon.querySelector('img')
  const turn = pick('.ticket-nav'), copy = pick('[data-send-ticket]')
  const day = pick('[data-trip-day]'), article = pick('footer a')
  const leaf = pick('.ticket-leaf'), flip = pick('[data-turn-ticket]')
  const note = pick('.ticket-note'), front = pick('.ticket-front')
  const exchange = pick('[data-next-print]')
  const chosen = new Map()
  let reversed = false, fold, print
  const recent = []
  const sign = document.createElement('aside')
  sign.className = 'station-board'
  sign.hidden = true
  sign.innerHTML = '<div class="next-train" aria-live="polite"><time></time><strong></strong><small></small></div>' +
    '<div class="rail-years" aria-hidden="true"></div><div class="rail-help"></div>'
  room.append(sign)
  const stops = sign.querySelector('.rail-years')
  let table, active, lastId, hand, stamp = 0, suppress = false, pending = false
  const trip = () => table ||= syncTable()
  const moving = () => !!hand || !sign.hidden
  function remember(stop) {
    if (!stop) return
    lastId = stop.id
    const id = stop.game.id
    if (recent.at(-1)!==id) recent.push(id)
    while (recent.length>12) recent.shift()
  }
  function invalidateCopy() {
    ++stamp
    copy.textContent = '复制车票'
    pick('header input')?.remove()
  }
  function edge(game) {
    const missing = reversed && print?.failed
    const shot = reversed && !missing && print?.shot
    const onDay = shot && dayOf(shot.date)===active.date
    const photoDate = shot && dayOf(shot.date)
    const what = shot ? '打开'+game.title+'的截图，也可拖到画框或铜环' : '打开'+game.title+'，也可拖动票根到客厅'
    coupon.href = shot ? '#frames='+shot.id : '#box='+game.id
    coupon.dataset.game = game.id
    if (shot) {
      coupon.dataset.keepsake = game.id
      coupon.dataset.snapId = shot.id
    } else {
      delete coupon.dataset.keepsake
      delete coupon.dataset.snapId
    }
    coupon.setAttribute('aria-label',what)
    exchange.hidden = !missing && (!shot || print.prints.length<2)
    if (missing) {
      exchange.textContent = print.prints.length>1 ? '换张照片' : '重试照片'
      exchange.setAttribute('aria-label',exchange.textContent)
    } else if (!exchange.hidden) {
      const place = print.prints.indexOf(shot)+1+' / '+print.prints.length
      exchange.textContent = '换一张 '+place
      exchange.setAttribute('aria-label','换一张随票照片，当前 '+place)
    }
    pick('.stub-code').textContent = missing ? '照片未载入' : shot ? (onDay?'同日截图':'相册截图') :
      active ? 'BAY  '+String(active.index+1).padStart(3,'0') : game.platform
    pick('.stub-cut').textContent = shot ? (photoDate?dots(photoDate):'拖走照片') : '拖走票根'
    pick('footer span').textContent = shot ? '拖到铜环放映' : '拖到电视放映'
    const src = shot ? shot.url : game.jacket
    if (image.getAttribute('src')===src && image.naturalWidth) return
    // A -> B -> A can reject the first A's decode after the second A has
    // started. Only the exact image now on the ticket can signal failure.
    const next = new Image()
    next.alt = ''
    next.draggable = false
    next.decoding = 'async'
    next.hidden = true
    next.onload = ()=>{ if (next===image && next.naturalWidth) next.hidden = false }
    next.onerror = ()=>{
      if (next===image && shot && print?.shot===shot) {
        print.failed = true
        edge(game)
      }
    }
    image.replaceWith(next)
    image = next
    image.src = src
  }
  function nextPhoto(dir) {
    if (exchange.hidden || !active || fold || room.hasAttribute('data-picking')) return
    const list = print.prints
    print.failed = false
    print.shot = list[(list.indexOf(print.shot)+dir+list.length)%list.length]
    chosen.set(active.id,print.shot.id)
    invalidateCopy()
    edge(active.game)
    cue('sheet',.2,.24,0,1.33)
    if (motion()) image.animate([
      {transform:'translateX('+dir*38+'%) rotate(13deg)',opacity:.16},{transform:'none',opacity:1}
    ],{duration:290,easing:'ease-out'})
  }
  exchange.onclick = ()=>nextPhoto(1)
  let wheel = -Infinity
  coupon.addEventListener('wheel',e=>{
    if (exchange.hidden || e.ctrlKey || e.metaKey || !e.deltaY) return
    e.preventDefault()
    if (performance.now()-wheel<240) return
    wheel = performance.now()
    nextPhoto(Math.sign(e.deltaY))
  },{passive:false})
  function side(back) {
    reversed = !!(back && active)
    if (front.contains(document.activeElement) && reversed) flip.focus({preventScroll:true})
    front.inert = reversed
    note.inert = !reversed
    flip.setAttribute('aria-pressed',String(reversed))
    flip.setAttribute('aria-label', reversed?'翻回车票正面':'翻看车票背面')
    flip.querySelector('span').textContent = reversed?'正面':'翻面'
    ticket.toggleAttribute('data-reverse',reversed)
    pick('section').scrollTop = 0
  }
  function turnOver() {
    if (!active || fold || room.hasAttribute('data-picking')) return
    invalidateCopy()
    side(!reversed)
    edge(active.game)
    cue('sheet',.24,reversed?-.18:.18,0,reversed?1.04:.88)
  }
  flip.onclick = turnOver
  function settle(take=false) {
    if (!fold) return
    const {id, travel} = fold
    fold = null
    if (leaf.hasPointerCapture(id)) leaf.releasePointerCapture(id)
    leaf.removeAttribute('data-turning')
    leaf.style.removeProperty('--hinge')
    if (take && travel>=.32) turnOver()
  }
  leaf.addEventListener('pointerdown', e=>{
    if (fold || !active || !e.isPrimary || e.button || e.target.closest('a,button') || room.hasAttribute('data-picking')) return
    fold = {id:e.pointerId,x:e.clientX,y:e.clientY,width:leaf.offsetWidth,travel:0}
    leaf.setPointerCapture(e.pointerId)
  })
  leaf.addEventListener('pointermove', e=>{
    if (fold?.id!==e.pointerId) return
    const dx = Math.abs(e.clientX-fold.x)
    if (!fold.travel) {
      if (dx<6) return
      if (dx<Math.abs(e.clientY-fold.y)) return settle()
      leaf.setAttribute('data-turning','')
    }
    fold.travel = Math.min(1, dx/(fold.width*.72))
    if (motion()) leaf.style.setProperty('--hinge',-180*(reversed?1-fold.travel:fold.travel)+'deg')
  })
  leaf.addEventListener('pointerup',e=>{if (fold?.id===e.pointerId) settle(true)})
  for (const ev of ['pointercancel','lostpointercapture']) leaf.addEventListener(ev,e=>{
    if (fold?.id===e.pointerId) settle()
  })
  window.addEventListener('blur',()=>settle())
  function paper(stop, fallback) {
    settle()
    pending = false
    active = stop
    const game = stop?.game || (fallback?.id && lookup(fallback.id))
    delete coupon.dataset.game
    const title = game?.title || fallback?.title || '游戏游历'
    const date = stop?.date || fallback?.date || ''
    invalidateCopy()
    copy.hidden = flip.hidden = !stop
    exchange.hidden = true
    coupon.hidden = !game
    pick('footer span').hidden = !game
    pick('h2').textContent = title
    pick('time').textContent = date ? '写于 ' + dots(date) : '游戏游历'
    pick('time').dateTime = date
    if (stop) day.href = stop.day
    else day.removeAttribute('href')
    day.title = stop ? '回到写评测这一天' : ''
    article.href = stop?.href || (game ? '#written=' + game.id : '#written')
    article.textContent = game ? (game.review ? '读游历 →' : '读摘要 →') : '去游历 →'
    turn.hidden = !stop
    if (stop) {
      remember(stop)
      print = memento(stop.entry,stop.date,chosen.get(stop.id))
      note.querySelector('strong').textContent = title
      note.querySelector('p').textContent = print.lead || '打开游历，看看这一天。'
      note.querySelector('small').textContent = dots(date)+'　·　'+(print.excerpt?'游历摘要':'游历摘录')
      const year = trip().years[stop.year]
      ticket.dataset.station = stop.id
      pick('[data-platform]').textContent = year.label+' 年 · '+digits(stop.at+1)+' / '+digits(year.visits.length)
    } else delete ticket.dataset.station
    side(reversed)
    if (game) edge(game)
    if (ticket.open && !ticket.contains(document.activeElement)) article.focus({preventScroll:true})
    if (!motion()) return
    for (const part of reversed ? [note.querySelector('p'),coupon] : [pick('h2'),pick('.ticket-mark'),coupon]) {
      part.getAnimations().forEach(a=>a.cancel())
      const seal = part.matches('.ticket-mark')
      part.animate(seal
        ? [{opacity:0, transform:'scale(1.58) rotate(-12deg)'},{opacity:1,transform:'scale(.93)',offset:.76},{transform:'none'}]
        : [{opacity:.18,transform:'perspective(600px) rotateX(-23deg) translateY(-7px) scale(.91)'},{opacity:1,transform:'none'}],
        {duration:seal?180:255, delay:seal?155:0, fill:'backwards', easing:'ease-out'})
    }
  }
  function random() {
    const result = drawPrize(journalForGame(),recent)
    paper(trip().byId.get(result.id),result)
  }
  function present(stop, manual=true, back=false) {
    if (ticket.open || document.querySelector('dialog[open]') || room.hasAttribute('data-theater')) return
    hideTag()
    friend?.suspend(true)
    reversed = back
    if (stop) paper(stop)
    else random()
    ticket.showModal()
    room.inert = true
    if (manual) {
      cue('issue',.25,-.11,0,1.53)
      cue('stamp',.2,0,.215)
    }
  }
  function close() {
    if (!ticket.open) return
    room.inert = false
    ticket.close()
    friend?.suspend(false)
  }
  function ride(key) {
    if (!ticket.open || room.hasAttribute('data-picking')) return
    const next = trip().move(active,key)
    if (next && next!==active) {
      paper(next)
      cue('flap',.18,key==='ArrowLeft'?-.17:.17,0,.9+next.year*.035)
    }
  }
  pick('[data-fold-ticket]').onclick = close
  pick('footer button').onclick = random
  for (const btn of turn.querySelectorAll('button'))
    btn.onclick = () => ride(btn.dataset.stop==='1'?'ArrowRight':'ArrowLeft')
  ticket.addEventListener('click', e=>{
    if (e.defaultPrevented || room.hasAttribute('data-picking')) return
    if (e.target===ticket) return close()
    const a = e.target.closest('a[href]')
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return
    const hash = a.getAttribute('href')
    close()
    if (!hash.startsWith('#')) return
    e.preventDefault()
    navigate(hash,bridge)
  })
  ticket.addEventListener('keydown', e=>{
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey ||
        e.isComposing || e.target.matches('input')) return
    if (e.key==='Escape' && fold) {
      settle()
      e.preventDefault()
      return
    }
    if (e.key.toLowerCase()==='f' && !e.repeat) {
      e.preventDefault()
      return turnOver()
    }
    if (['[',']'].includes(e.key) && !exchange.hidden) {
      e.preventDefault()
      return nextPhoto(e.key==='['?-1:1)
    }
    if (!rails.includes(e.key)) return
    e.preventDefault()
    ride(e.key)
  })
  // Native Escape and the gamepad can close the dialog directly. Its close
  // event is queued for a later frame. Release the room before the very next
  // input so a rapid Home or second press doesn't disappear into inert UI.
  new MutationObserver(()=>{
    if (ticket.open) return
    pending = false
    settle()
    room.inert = false
    friend?.suspend(false)
    ++stamp
    active = null
    if (!document.querySelector('dialog[open]') && !room.hasAttribute('data-shelf-out'))
      bridge.focus({preventScroll:true})
  }).observe(ticket,{attributeFilter:['open']})
  copy.onclick = async()=>{
    if (!active) return
    const token = stamp
    const url = new URL(roomLink())
    url.searchParams.set('ticket',active.id)
    if (reversed) url.searchParams.set('face','note')
    if (reversed && print?.shot) url.searchParams.set('snap',print.shot.id)
    try {
      await navigator.clipboard.writeText(url.href)
      if (token===stamp) {
        copy.textContent = '车票已复制'
        cue('punch',.24,.18)
      }
    } catch {
      if (token!==stamp || !ticket.open) return
      const field = pick('header input') || document.createElement('input')
      field.setAttribute('aria-label','车票链接，可直接复制')
      field.readOnly = true
      field.value = url.href
      pick('header').append(field)
      field.select()
    }
  }
  // The board is only present during a deliberate trip. On a phone its
  // scale extends beyond the short painted track so a finger can stop on
  // an individual year. The train itself never leaves the painted rails.
  function preview(row, direction=1) {
    if (!row) return
    const {years} = trip()
    if (sign.hidden) {
      stops.replaceChildren(...years.map(year=>{
        const mark = document.createElement('i')
        mark.textContent = year.label.slice(-2)
        return mark
      }))
      sign.hidden = false
      room.setAttribute('data-departing','')
      const r = bridge.getBoundingClientRect()
      const x = Math.max(sign.offsetWidth/2+7,Math.min(innerWidth-sign.offsetWidth/2-7,r.left+r.width/2))
      sign.style.left = x+'px'
      if (hand && !hand.touch) friend?.carry('rail')
      cue('ding',.146,.08)
      sign.querySelector('.rail-help').textContent = hand?'← 把车拖到年份 →　·　上下换篇　·　松手取票':'← → 换篇　·　↑ ↓ 换年　·　回车取票'
      const air = innerHeight<=440 ? 36 : hand?.touch ? 55 : 60
      const y = r.top-air-sign.offsetHeight
      sign.style.top = Math.max(6,y)+'px'
      hideTag()
    }
    if (active===row && sign.dataset.station===row.id) return
    const title = sign.querySelector('strong')
    if (motion()) {
      title.getAnimations().forEach(a=>a.cancel())
      title.animate([{transform:'perspective(460px) rotateX(-65deg)',opacity:.6},{transform:'none',opacity:1}],
        {duration:145,easing:'ease-out'})
    }
    active = row
    const year = years[row.year]
    sign.dataset.station = row.id
    sign.querySelector('time').textContent = dots(row.date)
    title.textContent = row.game.title
    sign.querySelector('small').textContent = digits(row.at+1)+' / '+digits(year.visits.length)
    for (const [i,mark] of [...stops.children].entries()) mark.toggleAttribute('data-here',i===row.year)
    const pos = bridgePosition(row.year,years.length)
    const memory = memento(row.entry,row.date,chosen.get(row.id))
    const photo = memory.shot?.url || row.game.cover
    room.dispatchEvent(new CustomEvent('loft:station',{detail:{pos,direction,photo}}))
    cue('flap',.157,pos/170,0,.82+row.year*.049)
  }
  function locate(e) {
    if (!hand || !trip().years.length) return
    if (sign.hidden) preview(trip().byId.get(lastId) || trip().stops.at(-1))
    // The plate's opening perspective must not change a mark's hit area.
    const width = stops.clientWidth - stops.firstElementChild.offsetWidth
    const index = markAt(e.clientX,parseFloat(sign.style.left)-width/2,width,trip().years.length)
    const rows = trip().years[index].visits
    if (hand.year!==index) {
      hand.direction = index>active.year ? -1 : 1
      hand.year = index
      hand.top = e.clientY
      hand.start = hand.picks.get(index) ?? (index===active.year?active.at:0)
    }
    const shift = Math.round((hand.top-e.clientY)/(hand.touch?24:18))
    const n = ((hand.start+shift)%rows.length+rows.length)%rows.length
    hand.picks.set(index,n)
    preview(rows[n],hand.direction)
  }
  function finish(take=false) {
    const row = active
    const dragging = hand
    hand = null
    if (dragging) {
      clearTimeout(dragging.hold)
      if (bridge.hasPointerCapture(dragging.id)) bridge.releasePointerCapture(dragging.id)
      if (!take || !sign.hidden) suppress = true
    }
    if (sign.hidden) return
    sign.hidden = true
    if (dragging && !dragging.touch) friend?.carry(false)
    delete sign.dataset.station
    room.removeAttribute('data-departing')
    room.dispatchEvent(new CustomEvent('loft:station'))
    active = null
    if (take && row && trip().byId.has(row.id)) present(trip().byId.get(row.id))
  }
  const cancel = () => { if (moving()) finish() }
  const blocked = () => room.matches('[inert],[data-picking],[data-theater],[data-shelf-out]') ||
    document.documentElement.matches('[data-writing],[data-exploring]') || !!document.querySelector('dialog[open]')
  bridge.onpointerdown = e=>{
    if (!e.isPrimary || e.button || e.ctrlKey || e.metaKey || e.altKey || hand || blocked()) return
    cancel()
    suppress = false
    hand = {id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch',picks:new Map()}
    bridge.setPointerCapture(e.pointerId)
    hand.hold = setTimeout(()=>{ if (hand && !blocked()) locate(e) },345)
  }
  bridge.onpointermove = e=>{
    if (hand?.id!==e.pointerId) return
    if (sign.hidden && Math.hypot(e.clientX-hand.x,e.clientY-hand.y)<(hand.touch?12:6)) return
    clearTimeout(hand.hold)
    locate(e)
  }
  bridge.onpointerup = e=>{
    if (hand?.id!==e.pointerId) return
    if (!sign.hidden) locate(e)
    finish(true)
  }
  for (const ev of ['pointercancel','lostpointercapture']) bridge.addEventListener(ev,e=>{
    if (hand?.id===e.pointerId) cancel()
  })
  bridge.addEventListener('contextmenu',e=>{if (hand?.touch) e.preventDefault()})
  bridge.addEventListener('click',e=>{
    if (e.detail && suppress || blocked()) {e.preventDefault();e.stopImmediatePropagation();return}
    if (!sign.hidden) return finish(true)
    present(null)
  },true)
  // A touch that ends after a hold must not issue a second random ticket.
  bridge.addEventListener('touchend', e=>{ if (suppress && e.cancelable) e.preventDefault() },{passive:false})
  tapActions(bridge,'.line-stop')
  bridge.addEventListener('keydown',e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || hand || blocked() || !rails.includes(e.key)) return
    e.preventDefault()
    const row = active || trip().byId.get(lastId || presented().id)
    preview(trip().move(row,e.key),e.key==='ArrowRight'?-1:1)
  })
  bridge.addEventListener('blur',()=>{ if (!hand) cancel() })
  document.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.target.matches('input,select,textarea,[contenteditable]')) return
    if (e.key==='Escape' && moving()) {
      e.preventDefault()
      cancel()
    } else if (!e.repeat && e.key.toLowerCase()==='t' && !blocked() && bridge.offsetWidth) {
      e.preventDefault()
      cancel()
      present(trip().byId.get(lastId || presented().id) || trip().stops.at(-1))
    } else if (moving() && !['Enter',' ','Tab'].includes(e.key) && !rails.includes(e.key)) cancel()
  })
  for (const ev of ['blur','resize','pagehide','popstate','hashchange']) window.addEventListener(ev,cancel)
  document.addEventListener('visibilitychange',cancel)
  document.addEventListener('pointerdown',e=>{ if (!bridge.contains(e.target) || !e.isPrimary) cancel() },true)
  new MutationObserver(()=>{
    if (blocked()) cancel()
    if (pending && ticket.open && !room.hasAttribute('data-picking')) alignTicket()
  }).observe(room,{attributeFilter:['data-theater','inert','data-shelf-out','data-picking']})

  const params = new URL(location.href)
  let shared = params.searchParams.get('ticket')
  const back = params.searchParams.get('face')==='note'
  const photo = back && params.searchParams.get('snap')
  if (params.searchParams.has('ticket')) {
    params.searchParams.delete('ticket')
    if (back) params.searchParams.delete('face')
    if (photo) params.searchParams.delete('snap')
    try { history.replaceState(history.state,'',params.href) } catch {}
    if (!validId(shared) || params.hash || blocked()) shared = null
  }
  function cancelShare() { shared = null }
  if (shared) {
    for (const ev of ['keydown','pointerdown','popstate','hashchange'])
      window.addEventListener(ev,cancelShare,{capture:true,once:true})
  }
  // A live journal can supersede a local snapshot under the visitor's hand.
  // Keep the paper still until release, then refresh that exact edition.
  function alignTicket() {
    const id = ticket.dataset.station || coupon.dataset.game
    const next = trip().byId.get(id)
    if (next) paper(next)
    else if (!id) random()
    else paper(null,{title:'这篇游历暂时不在站里'})
  }
  function update() {
    if (moving()) cancel()
    table = null
    if (ticket.open) {
      pending = room.hasAttribute('data-picking')
      if (!pending) alignTicket()
    }
    if (!shared || blocked() || (loadingLibrary() && journalForGame()?.mode!=='live')) return
    const row = trip().byId.get(shared)
    cancelShare()
    if (row) {
      if (validId(photo)) chosen.set(row.id,photo)
      present(row,false,back)
    }
    else {
      const msg = '暂时找不到这张游历票'
      showTag(bridge,msg)
      setTimeout(()=>{ if (room.querySelector('.room-sign').textContent===msg) hideTag() },2400)
    }
  }
  window.addEventListener('loft:library',update)
  update()
  return {
    bridge, close,
    arrive(id,dialog,goHome) {
      const show = () => {
        const row = trip().byId.get(id)
        if (row) present(row)
      }
      if (dialog) {
        dialog.addEventListener('close',show,{once:true})
        goHome()
      } else show()
    }
  }
}
