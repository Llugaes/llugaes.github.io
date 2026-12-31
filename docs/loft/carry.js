import { library, presented, exhibit, hang, lookup, hideTag, lineup, showTag, discFilm, otherSide, onWall, wallStill, switchTo } from './furniture.js?v=39'
import { channels, stationId } from './programs.js?v=15'
import { cue } from './sound.js?v=38'
import { takePicture } from './trailer.js?v=39'
import { dropDate } from './dates.js?v=31'
import { sideways } from './blind.js?v=25'
import { placeAt } from './picks.js?v=26'
import { tapActions } from './tap.js?v=22'
import { inHand, atFrame, hold, deliver } from './inlay.js?v=39'
import { sendPrint } from './postage.js?v=35'

// Keep the open shelf / album mounted while an object is in the visitor's hand.
// Cancelling returns to the same page, search, selected box and focused control.
export function carry(room, friend, open, putAway, goHome, shelf, train) {
  const root = document.documentElement
  const view = room.querySelector('.panorama')
  const box = room.querySelector('.floor-case')
  const slot = room.querySelector('.console-slot')
  const stack = room.querySelector('.stack')
  const picture = room.querySelector('.framed')
  const wallPrint = '.framed.landscape-print'
  const television = room.querySelector('.stereo')
  const screen = room.querySelector('.screen-face')
  const pull = room.querySelector('.screen-pull')
  const film = source => source === television || source === screen
  const pad = room.querySelector('[data-pad]')
  const big = room.querySelector('[data-pet]')
  const coffee = room.querySelector('.tea')
  const album = room.querySelector('.camera-roll')
  const rack = room.querySelector('.painted-rack')
  const calendar = room.querySelector('.today')
  const boat = room.querySelector('.mail-boat')
  let drag, ignoreClick, overCover = false
  let station, dwell
  function project(id,dialog,keys = false) {
    const event = new CustomEvent('loft:slides',{cancelable:true,detail:{id,dialog,keys}})
    // Only close the album if the projector accepted an existing photo.
    if (room.dispatchEvent(event) || !dialog) return
    if (!keys) root.setAttribute('data-passing','')
    goHome()
  }
  document.addEventListener('click',e=>{
    const button = e.target.closest('[data-project-shot]')
    if (button) project(button.dataset.projectShot,button.closest('dialog'),e.detail===0)
  })
  function tune() {
    if (drag?.item || drag?.card) return
    if (film(drag?.source) || drag?.source === picture) return
    if (station?.ready && room.hasAttribute('data-departing') && root.dataset.motion==='on' &&
        !room.hasAttribute('data-theater') && !navigator.connection?.saveData) {
      view.dataset.edition = station.url
      return
    }
    const lifting = drag?.moved
    // The six covers already show which game is in hand. Keep the film
    // running through a swap, a cancelled pull or a trip to the console.
    const fromShelf = lifting && drag.source.matches('.rack-case,.painted-rack a,.collection')
    const photograph = lifting ? drag.shot?.url || drag.game.shots[0]?.url || drag.game.cover : box.dataset.photo
    const interested = lifting ? !fromShelf && drag.zone !== rack : overCover || box.matches(':focus-visible')
    if (interested && root.dataset.motion === 'on' && photograph && !room.hasAttribute('data-theater'))
      view.dataset.edition = photograph
    else delete view.dataset.edition
  }
  // Hold the original film until the train settles and a matching image
  // actually decodes. A late photo must never cut into the next station.
  room.addEventListener('loft:station', e=>{
    clearTimeout(dwell)
    const peek = station = e.detail?.photo ? {url:e.detail.photo} : null
    tune()
    if (!peek || root.dataset.motion!=='on' || navigator.connection?.saveData) return
    dwell = setTimeout(async()=>{
      const frame = new Image()
      frame.src = peek.url
      try { await frame.decode() } catch { return }
      if (peek!==station || !frame.naturalWidth) return
      peek.ready = true
      tune()
    },165)
  })
  for (const type of ['pointerenter', 'pointerleave'])
    box.addEventListener(type, (event) => {
      overCover = type === 'pointerenter' && event.pointerType !== 'touch'
      tune()
    })
  for (const type of ['focus', 'blur']) box.addEventListener(type, () => requestAnimationFrame(tune))
  new MutationObserver(tune).observe(box, { attributes: true, attributeFilter: ['data-photo'] })
  new MutationObserver(tune).observe(root, { attributes: true, attributeFilter: ['data-motion'] })
  new MutationObserver(tune).observe(room, { attributeFilter: ['data-theater'] })
  box.addEventListener('pointermove', (e) => {
    if (drag) return
    const r = box.getBoundingClientRect()
    const reach = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    view.style.setProperty('--lift-lid', -18 - 39 * reach + 'deg')
  })
  function cancel(keepShelf = false) {
    if (!drag) return
    const { source, id, moved, dialog, ghost, targets, browsing, item } = drag
    clearTimeout(drag.liftTimer)
    drag = null
    source.removeAttribute('data-carrying')
    room.removeAttribute('data-picking')
    if (browsing) shelf.finish(keepShelf === true)
    if (moved) {
      shelf.finish(keepShelf === true || source.matches('.rack-case'))
      if (!item) ignoreClick = source
      if (!item || ghost.parentElement === dialog) ghost.remove()
      hideTag()
      room.removeAttribute('data-lifting')
      for (const el of targets) {
        el.classList.remove('waiting')
        delete el.dataset.destination
      }
      if (boat.hasAttribute('data-dock')) {
        delete boat.dataset.dock
        view.dispatchEvent(new Event('loft:repaint'))
      }
      if (dialog) root.removeAttribute('data-passing')
      else friend?.carry(false)
      overCover = false
    }
    if (item) item.cancel()
    else if (source.hasPointerCapture(id)) source.releasePointerCapture(id)
    tune()
  }
  // The child keeps its native pointer capture. Both scenes share the
  // room's drop targets and routing, including the selected replay/PV.
  document.addEventListener('loft:borrow', e => {
    const frame = e.target
    const dialog = frame.closest('dialog[open][data-inside=box][data-arrival=ready]')
    if (drag || !dialog || !frame.matches('.case-frame') || document.hidden) return
    const { id, item } = e.detail
    const game = lookup(id)
    if (!game || !item || !['disc','card','leaf'].includes(item.kind)) return
    const shot = item.photo && game.shots.find(s=>s.id===item.photo)
    // Don't substitute the first photo for a different printed shot if
    // the cabinet and the local journal haven't caught up with each other.
    if (item.photo && !shot) return
    const ghost = inHand(item)
    if (!ghost) return
    const start = atFrame(frame,{clientX:item.x,clientY:item.y})
    const width = innerWidth, height = innerHeight
    const hand = drag = { item, ghost, dialog, game, shot, source:frame, touch:item.touch,
      id:Symbol(), x:start.clientX, y:start.clientY }
    item.follow = (phase, point) => {
      if (drag !== hand) return
      // A pointerup can run after the viewport changes but before the
      // window's resize event. The old painted targets are no longer valid.
      if (phase === 'cancel' || !frame.isConnected || !dialog.open || document.hidden ||
          width!==innerWidth || height!==innerHeight) return cancel()
      const p = atFrame(frame,point)
      if (Math.hypot(p.clientX-hand.x,p.clientY-hand.y) >= (hand.touch ? 13 : 7)) hand.travelled = true
      if (phase === 'drop') release(p)
      else floatAt(p)
    }
    room.setAttribute('data-picking','')
    begin()
    floatAt(start)
  })
  document.addEventListener('loft:return', e => { if (drag?.source === e.target) cancel() })
  // A postcard carries the actual printed face and shares cancellation,
  // hit testing and pointer capture with the case, ticket and wall prints.
  document.addEventListener('loft:carry-mail', e=>{
    const source=e.target
    const dialog=source.closest('dialog[open][data-inside=post]')
    const card=e.detail
    if (drag || !dialog || !source.hasPointerCapture(card.id) || document.hidden) return
    drag={card,dialog,source,ghost:card.ghost,id:card.id,game:card.game,shot:card.shot,
      x:card.x,y:card.y,touch:card.touch}
    room.setAttribute('data-picking','')
    begin()
    floatAt(card.start)
  })
  document.addEventListener('cancel', e => {
    if (!(drag?.item || drag?.card) || e.target !== drag.dialog) return
    e.preventDefault()
    e.stopImmediatePropagation()
    cancel()
  },true)
  document.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0 || !e.isPrimary || !e.pointerType || e.ctrlKey || e.metaKey || e.shiftKey) return
    ignoreClick = null
    const source = e.target.closest('.floor-case,.painted-rack a,.rack-case,.collection,.case-preview,[data-pick],.print-card:not(.reverse),.stereo[data-recording],.screen-face[data-recording],.vista[data-slide] .screen-face,[data-keepsake],.ticket .coupon,'+wallPrint)
    if (!source) return
    if (source.matches('.rack-case') && shelf.choosing) return
    const touch = e.pointerType === 'touch'
    const dialog = source.closest('dialog')
    if (touch && source.matches('[data-pick]')) return // horizontal paging on the shelf
    let game, shot
    if (source===picture) {
      shot = wallStill() || onWall()
      const image = picture.querySelector('img')
      if (!shot || !image.complete || !image.naturalWidth || image.getAttribute('src') !== shot.url) return
      game = lookup(shot.gameId || shot.film?.gameId)
      picture.removeAttribute('data-carried')
    } else if (source===screen && room.dataset.slide) {
      const current = view.querySelector('.slide-gate')?.dataset.ready
      if (current !== room.dataset.slide) return
      game = library().find(g=>g.shots.some(s=>s.id===current))
      shot = game?.shots.find(s=>s.id===current)
      if (!shot) return
    } else if (source === box || film(source)) game = presented()
    else if (source.matches('.collection')) {
      // At phone scale the six spines share one hit area. The touched spine
      // can still be pulled out. A tap opens the normal full-size cabinet.
      const rect = rack.getBoundingClientRect()
      const i = placeAt(rect,e.clientX)
      game = lookup(rack.children[i]?.dataset.game)
    } else if (source.matches('[data-keepsake]')) {
      game = lookup(source.dataset.keepsake)
      if (source.dataset.snapId) {
        shot = game?.shots.find(s => s.id === source.dataset.snapId)
        if (!shot) return
      }
    } else if (source.matches('.print-card')) {
      const action = dialog.querySelector('[data-photo-id]')
      game = lookup(action?.dataset.take)
      shot = game?.shots.find((s) => s.id === action?.dataset.photoId)
      if (!shot) return
    } else game = lookup(source.dataset.game || source.dataset.pick || source.hash?.slice(5))
    if (!game) return
    drag = { source, dialog, game, shot, touch, id: e.pointerId, x: e.clientX, y: e.clientY }
    room.setAttribute('data-picking','')
    source.setPointerCapture(e.pointerId)
    if (source.matches('.painted-rack a,.collection')) drag.liftTimer = setTimeout(() => {
      if (drag?.source !== source || drag.moved || !source.isConnected) return
      ignoreClick = source
      const index = placeAt(rack.getBoundingClientRect(),e.clientX)
      drag.browsing = true
      shelf.show(index)
    }, 430)
    // A quick sideways swipe turns the album page. A deliberate hold lifts
    // the picture first, so a target at the same height remains reachable.
    if (touch && (source===picture || source.matches('.print-card'))) drag.liftTimer = setTimeout(() => {
      if (drag?.source !== source || drag.moved || !source.isConnected) return
      begin()
      floatAt(e)
    }, 320)
    if (touch && source === screen) drag.liftTimer = setTimeout(() => {
      if (drag?.source !== screen || drag.moved || screen.hidden || !liftPrint()) return
      begin()
      floatAt(e)
    }, 330)
  })
  // A swipe turns the wall print. Once it has been lifted, the same
  // finger belongs to the print all the way to its destination.
  picture.addEventListener('dragstart',e=>{ if (drag?.source===picture) e.preventDefault() })
  picture.addEventListener('contextmenu',e=>{ if (drag?.source===picture && drag.touch) e.preventDefault() })
  picture.addEventListener('touchend',e=>{
    if (!picture.matches('[data-carried],[data-carrying]')) return
    if (e.cancelable) e.preventDefault()
    e.stopImmediatePropagation()
  },{capture:true,passive:false})
  tapActions(picture,'.framed')
  // A fast sweep across the cases is not a browser fling. Consume just
  // that one-finger movement so it can't swallow the next tap in the box.
  for (const surface of [rack,room.querySelector('.collection')]) {
    surface.addEventListener('touchmove',e=>{
      if (drag?.browsing && e.touches.length === 1 && e.cancelable) e.preventDefault()
    },{passive:false})
  }
  // Touch releases on a link can synthesize a mousedown before the click.
  // Keep that event from focusing the painted rack and dismissing the
  // enlarged row that the same long press just opened.
  document.addEventListener('mousedown', (e) => {
    if (shelf.active && ignoreClick?.contains(e.target)) e.preventDefault()
  },true)
  document.addEventListener('contextmenu', (e) => {
    if (e.pointerType === 'touch' && e.target.closest('.collection,.painted-rack a,.rack-case')) e.preventDefault()
  })
  document.addEventListener('click', (e) => {
    if (ignoreClick && e.detail && (ignoreClick.contains(e.target) || e.target === document.querySelector('dialog[open]'))) {
      e.preventDefault()
      e.stopImmediatePropagation()
      ignoreClick = null
    }
  }, true)
  for (const type of ['lostpointercapture', 'pointercancel']) document.addEventListener(type, (e) => {
    if (drag?.id === e.pointerId) cancel()
  })
  function begin() {
    const { shot, source, dialog, game, item, card } = drag
    drag.moved = true
    source.setAttribute('data-carrying', '')
    room.setAttribute('data-lifting', '')
    const stub = source.matches('.coupon') && !shot
    const ghost = drag.ghost ??= stub ? document.createElement('div') : new Image()
    if (stub) {
      ghost.append(...[...source.children].map(el=>el.cloneNode(true)))
      ghost.querySelector('img').hidden = false
      ghost.setAttribute('aria-hidden','true')
      ghost.className = 'carried-edition coupon'
    } else if (!item && !card) {
      ghost.alt = ''
      ghost.src = shot?.url || game.jacket
      ghost.className = 'carried-edition' + (shot ? ' photo-print' : '')
    }
    if (dialog) root.setAttribute('data-passing', '')
    else friend?.carry(true)
    const parent = dialog || document.body
    parent.append(ghost)
    hideTag()
    if (card) {
      cue('card',.22)
      drag.targets=[]
      for (const [target,label] of card.targets) {
        if (target.hidden || !target.offsetWidth) continue
        drag.targets.push(target)
        target.dataset.destination=label
      }
      return
    }
    const leaf = item?.kind === 'leaf'
    if (item) cue(leaf ? 'sheet' : item.kind === 'card' ? 'unclip' : 'hub', .29, .16)
    else if (stub) cue('snip',.285,.24,0,1.27)
    else cue(shot ? 'sheet' : 'plastic', .31)
    const play = otherSide(game.id) ? (discFilm(game).src ? '放实录' : '放预告') : game.film ? '放映' : '看画面'
    const zones = leaf ? [[picture,shot ? '挂照片' : '挂封面']] :
      item ? [[slot, item.kind==='card' ? '插卡带' : '放光盘'],[television,play]] :
      [[picture, '挂画'], [television, play], [slot, '插入'], [pad, '开盒'], [big, '开盒']]
    if (!shot && !leaf) {
      zones.push(screen.hidden ? [pull, navigator.connection?.saveData && game.film ? play : '拉幕放映'] : [screen, play])
      if (!item) zones.push([rack,'放上书架'])
    }
    else if (shot?.id && !film(source)) zones.push([pull,'放幻灯片'],[screen,'放幻灯片'])
    if (game.film && !shot && !leaf) zones.push([stack, lineup.ids.includes(stationId(discFilm(game))) ? '已在片单里' : '接着放'])
    if (game.written && (!item || leaf)) {
      zones.push([coffee, '读游历'])
      if (!stub && (!shot || leaf)) zones.push([train.bridge,'取车票'])
    }
    if ((game.shots.length && !shot && !item) || (leaf && shot)) zones.push([album, '看截图'])
    if ((!item || leaf) && (!source.matches('[data-keepsake]') || source.matches('.coupon')) && dropDate(game,shot))
      zones.push([calendar, stub?'发评测那天':'翻到那天'])
    drag.targets = []
    // A replay frame has no capture date or public album entry. It can
    // still be mounted on the wall or given to the ferry as a postcard.
    const still = film(source) && !shot?.id
    const available = still ? [[picture, '挂在这里']] : shot?.token ?
      [[television,'从这帧放映'],[screen,'从这帧放映'],[pull,'投影这一帧']] : zones
    if (shot?.token || /^steam-\d+$/.test(shot?.id)) {
      boat.dataset.dock = ''
      view.dispatchEvent(new Event('loft:repaint'))
      available.push([boat,'做明信片'])
    }
    for (const [el, label] of available) {
      if (el === source || el.hidden || !el.offsetWidth) continue
      if (source === screen && (el===television || el===big || el===pad)) continue
      drag.targets.push(el)
      el.dataset.destination = label
    }
    tune()
  }
  function dropZone(e) {
    // When a native dialog is open the scene is inert, so hit-test against
    // the fixed illustrated planes instead of the element over the backdrop.
    if (drag.targets.includes(rack)) {
      // Pulling a small spine free shouldn't instantly fan the whole rack
      // out over another destination. Let it clear the spines first.
      if (!drag.cleared && drag.source.matches('.painted-rack a,.collection')) {
        const r = rack.getBoundingClientRect()
        drag.cleared = e.clientX < r.left-12 || e.clientX > r.right+12 ||
          e.clientY < r.top-12 || e.clientY > r.bottom+12
      } else drag.slot = shelf.target(e,drag.game,drag.source.matches('.rack-case'))
      if (drag.slot >= 0) return rack
    }
    const pad = drag.touch ? 11 : 2
    let best, distance = Infinity
    for (const el of drag.targets) {
      if (el === rack) continue
      const r = el.getBoundingClientRect()
      const dx = Math.abs(e.clientX - r.left - r.width / 2)
      const dy = Math.abs(e.clientY - r.top - r.height / 2)
      if (dx > r.width / 2 + pad || dy > r.height / 2 + pad) continue
      const d = (dx / r.width) ** 2 + (dy / r.height) ** 2
      if (d < distance) {
        distance = d
        best = el
      }
    }
    return best || drag.card?.sky(e)
  }
  function liftPrint() {
    if (drag.source === screen && drag.shot?.id) return true
    const print = takePicture()
    if (!print || print.film.gameId !== drag.game.id) return false
    drag.shot = print
    cue('catch', .24, -.38, 0, 1.42)
    return true
  }
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    if (drag.browsing) {
      // Keep the original pointer captured while a finger runs along the
      // enlarged covers. Only leaving the row takes a box into the room.
      const game = shelf.browse(e)
      if (game) {
        drag.chosen = game.id
        drag.lastY = e.clientY
        return
      }
      if (!drag.chosen || Math.abs(e.clientY-drag.lastY) < (drag.touch ? 9 : 4)) return
      drag.game = lookup(drag.chosen)
      if (!drag.game || !shelf.active) return cancel()
      drag.browsing = false
      shelf.finish(false)
      begin()
    }
    const x = e.clientX - drag.x, y = e.clientY - drag.y
    if (!drag.moved) {
      if (Math.hypot(x, y) < (drag.touch ? 13 : 7)) return
      if (film(drag.source)) {
        // Leave horizontal swipes to the channel dial. Only pull a print
        // once the gesture is clear, never read pixels on ordinary clicks.
        if (drag.source === screen) {
          // The wall print can be level with the projected image. Start a
          // diagonal pull, keeping flat phone swipes for channel changes.
          if (drag.touch && sideways(x, y)) return cancel()
          if (!drag.shot && x > 0 && y >= 0) return cancel()
        } else if (y >= 0 || (drag.touch && Math.abs(x) > Math.abs(y) * 1.3)) return cancel()
        if (!liftPrint()) return cancel()
      } else if (drag.touch && (drag.source===picture || drag.source.matches('.print-card')) && Math.abs(x) > Math.abs(y)) return cancel()
      begin()
    }
    if (Math.hypot(x,y) >= 13) drag.travelled = true
    floatAt(e)
  }, { passive: true })
  function floatAt(e) {
    const x = e.clientX - drag.x
    const zone = (!drag.touch && !drag.item && !drag.card) || drag.travelled ? dropZone(e) : null
    if (zone===boat) {
      const r = boat.getBoundingClientRect()
      const size = Math.min(.73,r.width*1.44/drag.ghost.offsetWidth)
      const top = Math.max(drag.ghost.offsetHeight*size*.55+4,r.top-12-drag.ghost.offsetHeight*size*.55)
      drag.ghost.style.transform = 'translate3d('+(r.left+r.width*.5)+'px,'+top+
        'px,0) translate(-50%,-50%) perspective(450px) rotateZ(6deg) rotateY(-14deg) scale('+size+')'
    } else if (drag.item) hold(drag.ghost,drag,e,zone===slot ? slot : null)
    else {
      const lean = Math.max(-11, Math.min(11, x / 19))
      const above = e.clientY > drag.ghost.offsetHeight + 22
      const lift = !above ? '14%' : drag.touch ? '-113%' : '-102%'
      drag.ghost.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY +
        'px,0) translate(-50%,' + lift +
        ') perspective(460px) rotateY(-21deg) rotateZ(' + lean + 'deg)'
    }
    if (zone !== drag.zone) {
      const changedShelf = zone === rack || drag.zone === rack
      drag.zone = zone
      if (changedShelf) tune()
      for (const el of drag.targets) el.classList.toggle('waiting', el === zone)
      if (zone) cue(drag.item && zone===slot ? 'lock' : 'key', .14, e.clientX / innerWidth - .5, 0, 1.16)
    }
    if (drag.item || drag.card) room.dispatchEvent(new CustomEvent('loft:follow', {detail:e}))
  }
  function land(ghost, destination) {
    if (root.dataset.motion !== 'on') return
    const r = destination.getBoundingClientRect()
    const flat = destination === slot
    const pile = destination === stack
    const size = flat ? .58 : destination === picture ? Math.min(1.8, r.width / ghost.offsetWidth) : .35
    const settle = pile ? ' rotateX(58deg) rotateZ(-24deg) scale(' + r.width * .61 / ghost.offsetWidth + ')' : ''
    const end = 'translate3d(' + (r.left + r.width / 2) + 'px,' +
      (r.top + r.height / 2) + 'px,0) translate(-50%,-50%) perspective(460px)'
    const flight = ghost.cloneNode(true)
    document.body.append(flight)
    const a = flight.animate([
      { transform: ghost.style.transform },
      { transform: end + (settle || (flat ? ' rotateX(74deg)' : '') + ' scale(' + size + ')'), opacity: .88, offset: .7 },
      { transform: end + (settle || (flat ? ' rotateX(89deg)' : '') + ' scale(' + size + ')'), opacity: 0 },
    ], { duration: flat ? 395 : 310, easing: 'cubic-bezier(.36,.03,.26,1)', fill: 'both' })
    a.onfinish = a.oncancel = () => flight.remove()
  }
  document.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    release(e)
  })
  function release(e) {
    if (drag.browsing) {
      const chosen = drag.chosen && shelf.browse(e)
      cancel(true)
      const origin = e.target
      // Let the touchend on the captured spine finish before installing
      // the full-screen iframe that will receive the next gesture.
      if (chosen) requestAnimationFrame(() => {
        if (shelf.active && !drag && lookup(chosen.id)) open('#box=' + chosen.id, origin)
      })
      return
    }
    const { game, shot, moved, source, item, card } = drag
    let { dialog } = drag
    const stub = source.matches('.coupon')
    const zone = moved && ((!drag.touch && !item && !card) || drag.travelled) && dropZone(e)
    if (card) {
      cancel()
      if (zone) card.place(zone)
      return
    }
    if (!zone && item) cue(item.kind==='leaf' ? 'sheet' : 'plastic', .17, .13, 0, 1.23)
    if (zone && item) deliver(drag.ghost,zone,slot)
    else if (zone === picture || zone === slot || film(zone) || zone === pull || zone === stack || zone === train.bridge || zone === boat) land(drag.ghost, zone)
    if (!item && drag.touch && moved && shot) {
      source.setAttribute('data-carried', '')
      setTimeout(() => source.removeAttribute('data-carried'), 180)
    }
    const targetSlot = drag.slot
    cancel(zone === rack)
    if (!zone) return
    if (stub) {
      const href = zone===calendar ? (shot ? dropDate(game,shot) : dialog.querySelector('[data-trip-day]').getAttribute('href')) :
        zone===coffee ? dialog.querySelector('footer a').getAttribute('href') : null
      if (href?.startsWith('./game-journal/#')) {
        // Older editions have no room reader. Follow the same link as
        // "读游历" instead of silently substituting the newest review.
        dialog.querySelector('footer a').click()
        return
      }
      train.close()
      dialog = null
      if (href && href.startsWith('#')) return open(href,train.bridge)
    }
    if (zone === rack) {
      const move = () => shelf.land(game,targetSlot)
      if (dialog) {
        dialog.addEventListener('close', move, {once:true})
        goHome()
      } else move()
      return
    }
    if (source.matches('.rack-case')) shelf.stow()
    if (zone===boat) {
      cue('ferry',.11,-.21)
      return sendPrint(open,shot,stub ? train.bridge : source)
    }
    if (zone===train.bridge) return train.arrive(game.id,dialog,goHome)
    if (source===picture && shot?.token) {
      // The paused instant may be from another game or another side of
      // its disc. Never substitute the TV's current channel or cover.
      const foreground = navigator.connection?.saveData || root.dataset.motion!=='on'
      if (foreground) open('#tv='+stationId(shot.film)+'-at-'+shot.token,picture)
      else if (zone===pull) room.dispatchEvent(new Event('loft:project'))
      switchTo(channels.indexOf(shot.film),true,true,shot.time)
      if (!foreground) view.dispatchEvent(new CustomEvent('loft:cartridge',{detail:{insert:true}}))
      return
    }
    if (film(source) && !shot?.id) {
      if (zone === picture && hang(game.id, '', shot))
        view.dispatchEvent(new Event('loft:hang'))
      return
    }
    if (shot?.id && (zone===pull || zone===screen)) return project(shot.id,dialog)
    if (zone === stack) {
      const id = stationId(discFilm(game))
      const added = lineup.add(id)
      cue(added ? 'plastic' : 'key', .27, -.2)
      const note = (added ? '接着放 · ' : '已在片单里 · ') + game.title +
        (otherSide(game.id) ? discFilm(game).src ? ' · 实录' : ' · 预告' : '')
      const confirm = () => {
        showTag(stack, note)
        setTimeout(() => {
          if (room.querySelector('.room-sign').textContent === note) hideTag()
        }, 2100)
      }
      if (dialog) {
        root.setAttribute('data-passing', '')
        dialog.addEventListener('close', () => {
          root.removeAttribute('data-passing')
          confirm()
        }, { once: true })
        goHome()
      } else confirm()
    } else if (zone === picture || zone === slot || film(zone) || zone === pull) {
      const insert = zone !== picture
      const photo = insert ? undefined : shot?.id || (!item && game.shots[0]?.id) || ''
      if (insert && navigator.connection?.saveData && discFilm(game))
        return putAway(game.id, undefined, true, false, zone)
      if (zone === pull) {
        const project = () => room.dispatchEvent(new Event('loft:project'))
        if (dialog) dialog.addEventListener('close',project,{once:true})
        else project()
      }
      if (dialog) return putAway(game.id, photo, insert, false, zone)
      if (insert) {
        if (exhibit(game.id, true)) view.dispatchEvent(new CustomEvent('loft:cartridge', { detail: { insert } }))
      } else if (hang(game.id, photo)) view.dispatchEvent(new Event('loft:hang'))
    } else if (zone === calendar) {
      cue('sheet',.26,.42)
      open(dropDate(game,shot), source)
    } else if (zone === coffee) open('#written=' + game.id, source)
    else if (zone === album) open('#frames=' + (shot || game.shots[0]).id, source)
    else if (dialog) open('#box=' + game.id, source)
    else if (stub) open('#box=' + game.id, train.bridge)
    else {
      pad.click()
      setTimeout(() => {
        if (!document.querySelector('dialog[open]')) open('#box=' + game.id, source)
      }, 320)
    }
  }
  for (const ev of ['resize', 'blur', 'pagehide', 'popstate', 'hashchange']) window.addEventListener(ev, cancel)
  document.addEventListener('visibilitychange', cancel)
  window.addEventListener('keydown', (e) => {
    if (drag && e.key === 'Escape') {
      e.preventDefault()
      ignoreClick = drag.source
      cancel()
    }
  })
}
