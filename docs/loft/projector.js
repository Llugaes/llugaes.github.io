import { screenFit, roll, sideways } from './blind.js?v=25'
import { turntable } from './turntable.js?v=33'
import { slides } from './slides.js?v=33'
import { validId } from './collection.js?v=31'
import { glassMatrix } from './compositions.js?v=25'
import { presented, station, hideTag } from './furniture.js?v=33'
import { channels, filmLabel } from './programs.js?v=15'
import { cue } from './sound.js?v=33'
import { clamp } from './paint.js'

const pixel = n => n.toFixed(2) + 'px'
const clock = s => [Math.floor(s/60), Math.floor(s%60)].map(n => String(n).padStart(2,'0')).join(':')

// The projector only changes where the existing TV planes are painted.
// It never starts a film, copies a video frame, or opens a second stream.
export function projector(room, view, resume) {
  const root = document.documentElement
  const pull = room.querySelector('.screen-pull')
  const face = room.querySelector('.screen-face')
  const tv = room.querySelector('.stereo')
  const backdrop = document.createElement('div')
  backdrop.className = 'cinema-shade'
  const blind = document.createElement('div')
  blind.className = 'cinema-cloth'
  blind.innerHTML = '<i></i><b></b>'
  const deck = document.createElement('div')
  deck.className = 'cinema-deck'
  deck.innerHTML = '<i></i><div><small></small><strong></strong><span></span><time></time></div>'
  for (const node of [backdrop, blind, deck]) {
    node.setAttribute('aria-hidden','true')
    view.append(node)
  }
  const disc = deck.querySelector('i')
  const dial = turntable(room, view, disc, resume)
  const timer = deck.querySelector('time')
  const bar = deck.querySelector('span')
  const motion = () => root.dataset.motion === 'on'
  const mutedRoom = () => document.hidden || room.inert || !!document.querySelector('dialog[open]')
  const params = new URL(location.href)
  let down = params.searchParams.get('screen') === 'down' && !params.hash.startsWith('#mist=')
  const shared = down && params.searchParams.get('slide')
  if (params.searchParams.has('screen') || params.searchParams.has('slide')) {
    params.searchParams.delete('screen')
    params.searchParams.delete('slide')
    try { history.replaceState(history.state, '', params.href) } catch {}
  }
  let fit, drag, progress = Number(down), raf = 0, notch = 0, suppress = false
  let visible = false, dirty = true
  const prints = slides(room,view,face,tv,deck, on => {
    if (on) dial.sync(false)
    else {
      dirty = true
      if (visible) label()
    }
    // A shared slide can arrive before the room has finished mounting.
    if (fit) resume()
  })
  if (validId(shared)) prints.select(shared,true)
  function updateClock() {
    if (!visible || prints.held) return
    const v = document.getElementById('tv-video')
    const tracking = v && v.readyState >= 1 && Number.isFinite(v.duration) && v.duration > 0
    const t = tracking ? v.currentTime : 0
    const ratio = tracking ? clamp(t/v.duration) : 0
    const description = tracking ? clock(t) + '  /  ' + clock(v.duration) : presented()?.platform || ''
    if (timer.textContent !== description) timer.textContent = description
    bar.hidden = !tracking
    bar.style.setProperty('--played', (100*ratio).toFixed(2)+'%')
    dial.sync(down && progress === 1 && !!tracking)
  }
  function label() {
    if (prints.held) return
    const g = presented()
    if (!g) return
    dirty = false
    const film = channels[station()]
    deck.querySelector('strong').textContent = g.title
    deck.querySelector('small').textContent = film ? filmLabel(film) : '游戏画面'
    deck.style.setProperty('--sleeve', 'url("' + g.jacket + '")')
    face.toggleAttribute('data-recording', !!film?.src)
    face.setAttribute('aria-label', '放大投影，' + g.title + '，左右换台')
    updateClock()
  }
  window.addEventListener('loft:change', () => {
    dirty = true
    if (visible) label()
  })
  for (const type of ['timeupdate','loadedmetadata','emptied','seeked','playing','pause'])
    document.addEventListener(type, e => { if (e.target.id === 'tv-video') updateClock() }, true)
  window.addEventListener('loft:on-air', updateClock)
  // A paused film returning from the enlarged player emits no fresh
  // timeupdate. Follow its actual glass mount when the owner changes.
  new MutationObserver(updateClock).observe(view,{subtree:true,attributeFilter:['data-ready']})
  function position(value) {
    progress = value
    if (!fit) return
    const open = value > .002
    if (open !== visible) {
      visible = open
      view.toggleAttribute('data-beaming', open)
      room.toggleAttribute('data-theater', open)
      if (open) dirty ? label() : updateClock()
      else view.style.removeProperty('--screen-light')
    }
    // Reveal the fabric down to the weight bar. The image underneath
    // stays at full scale even while the visitor holds the cord halfway.
    view.style.setProperty('--unrolled', String(value))
    view.style.setProperty('--covered', (100*(1-value)).toFixed(3)+'%')
    const y = fit.rest + (fit.pulled-fit.rest)*value
    const hanger = open ? fit.start : fit.ceiling
    pull.style.top = pixel(view.offsetTop + y)
    pull.style.setProperty('--cord', pixel(Math.max(9,y - hanger - fit.height*value)))
    const closed = !down || value !== 1
    if (face.hidden !== closed) {
      face.hidden = closed
      if (closed) dial.sync(false)
      else updateClock()
    }
    const step = Math.round(9*value)
    if (step !== notch && drag && motion()) cue('key',.087,.08,0,1.32-step*.037)
    notch = step
  }
  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
    if (!drag) return
    const { id } = drag
    drag = null
    pull.removeAttribute('data-held')
    if (pull.hasPointerCapture(id)) pull.releasePointerCapture(id)
  }
  function set(next, quiet = false) {
    stop()
    hideTag()
    down = next
    if (!down) prints.stop()
    const title = next ? '收起投影幕' : '拉下投影幕'
    pull.setAttribute('aria-label', title)
    pull.setAttribute('aria-pressed', String(next))
    pull.dataset.tag = title + ' · C'
    const end = Number(next), from = progress
    if (quiet || !motion() || mutedRoom() || from === end) {
      position(end)
      if (!quiet && from !== end) cue('catch',.18,.05)
      return
    }
    cue(next ? 'slide' : 'close', .26,.07,0,next ? .83 : 1.08)
    const begin = performance.now()
    function travel(now) {
      raf = 0
      const value = roll(from, end, (now-begin)/1000)
      position(value)
      if (value !== end) raf = requestAnimationFrame(travel)
      else cue(next ? 'catch' : 'click', .2,.08,0,next ? 1.09 : .92)
    }
    raf = requestAnimationFrame(travel)
  }
  function cancel() {
    if (!drag) return
    suppress = true
    set(down)
  }
  function finish() {
    dial.cancel()
    if (drag) suppress = true
    if (drag || raf) set(down,true)
  }
  pull.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary || drag || room.hasAttribute('data-lifting') || !fit) return
    suppress = false
    stop()
    const y = e.clientY
    drag = { id: e.pointerId, y, from: progress, moved: false }
    pull.setPointerCapture(e.pointerId)
    pull.setAttribute('data-held','')
    hideTag()
  })
  pull.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return
    const delta = e.clientY - drag.y
    if (!drag.moved && Math.abs(delta) < 5) return
    drag.moved = true
    if (motion()) position(clamp(drag.from + delta / (fit.pulled-fit.rest)))
  })
  pull.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return
    const delta = e.clientY - drag.y
    const pulled = drag.moved ? (Math.abs(delta) > 25 ? delta > 0 : progress >= .5) : !down
    suppress = true
    set(pulled)
  })
  pull.addEventListener('click', e => {
    if (e.detail && suppress) { suppress = false; return }
    set(!down)
  })
  for (const type of ['pointercancel','lostpointercapture'])
    pull.addEventListener(type, e => { if (drag?.id === e.pointerId) cancel() })
  window.addEventListener('blur', cancel)
  document.addEventListener('visibilitychange', finish)
  new MutationObserver(() => { if (mutedRoom()) finish() })
    .observe(document.body, { subtree:true, attributes:true, attributeFilter:['open','inert'] })
  new MutationObserver(() => { finish(); updateClock() }).observe(root, { attributeFilter:['data-motion'] })
  room.addEventListener('loft:write', () => { if (visible || down) set(false,true) })
  room.addEventListener('loft:project', () => set(true))
  window.addEventListener('loft:post-weather',()=>{ if (visible || down) set(false) })
  room.addEventListener('loft:slides', e => {
    const {id, dialog, keys} = e.detail
    if (!fit || !prints.select(id)) return
    e.preventDefault()
    const show = () => {
      root.removeAttribute('data-passing')
      if (!prints.active) return
      set(true)
      cue('catch',.24,-.27)
      // Arrow keys after a drag from the picture belong to the filmstrip,
      // not to the wall's independent stack of prints.
      if (keys || document.activeElement?.matches('.framed'))
        room.querySelector('[data-slide-auto]').focus({preventScroll:true})
    }
    if (dialog?.open) dialog.addEventListener('close',show,{once:true})
    else show()
  })
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.repeat || e.altKey || e.metaKey || e.ctrlKey || e.isComposing ||
      e.target.matches('input,textarea,select,[contenteditable]') || mutedRoom() || pull.hidden ||
      root.hasAttribute('data-writing') || room.hasAttribute('data-picking')) return
    if (e.key === 'Escape') {
      if (root.hasAttribute('data-exploring') || root.hasAttribute('data-scenery')) return
      if (dial.held) dial.cancel()
      else if (drag) cancel()
      else if (down) set(false)
      else return
    } else if (e.key.toLowerCase() === 'c') set(!down)
    else return
    e.preventDefault()
  })
  // Both surfaces use the TV's channel controls and signal handling.
  face.addEventListener('wheel', e => {
    if (prints.active) return prints.wheel(e)
    if (e.ctrlKey || e.metaKey || !motion()) return
    e.preventDefault()
    tv.dispatchEvent(new WheelEvent('wheel', {deltaY:e.deltaY, cancelable:true}))
  }, {passive:false})
  face.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    if (prints.active) prints.advance(e.key==='ArrowRight'?1:-1)
    else tv.dispatchEvent(new KeyboardEvent('keydown',{key:e.key,cancelable:true}))
  })
  let finger
  face.addEventListener('touchstart', e => {
    face.removeAttribute('data-carried')
    finger = e.touches.length === 1 ? { start:e.touches[0], tap:true, at:e.timeStamp } : null
  }, {passive:true})
  face.addEventListener('touchmove', e => {
    if (!finger) return
    const pt = e.touches[0]
    if (e.touches.length !== 1 || Math.hypot(pt.clientX - finger.start.clientX, pt.clientY - finger.start.clientY)>10)
      finger.tap = false
  },{passive:true})
  face.addEventListener('touchcancel', () => { finger=null })
  face.addEventListener('contextmenu', e => { e.preventDefault(); finger = null })
  face.addEventListener('touchend', e => {
    if (!finger || e.touches.length) return
    const { start, tap, at } = finger
    finger = null
    if (face.matches('[data-carrying],[data-carried]')) {
      if (e.cancelable) e.preventDefault()
      return
    }
    const dx = e.changedTouches[0].clientX-start.clientX, dy = e.changedTouches[0].clientY-start.clientY
    if (Math.abs(dx)>35 && sideways(dx,dy)) {
      if (e.cancelable) e.preventDefault()
      if (prints.active) prints.advance(dx<0?1:-1)
      else room.querySelector('[data-channel-step="'+(dx<0?1:-1)+'"]').click()
    } else if (e.cancelable) {
      e.preventDefault()
      if (tap && e.timeStamp-at<550 && Math.hypot(dx,dy)<=10) face.click()
    }
  },{passive:false})
  function unmount() {
    finish()
    fit = null
    visible = false
    dial.sync(false)
    face.hidden = pull.hidden = true
    view.removeAttribute('data-beaming')
    room.removeAttribute('data-theater')
  }
  return {
    unmount,
    spin: dial.spin,
    get held() { return dial.held || prints.held },
    // fitTelevision measures its physical glass before we move the picture.
    beforeFit: unmount,
    fit(area, screen) {
      if (!screen || !screen.style.transform) return
      const mast = document.querySelector('.mast.over')
      fit = screenFit(area, mast.offsetHeight - view.offsetTop)
      room.style.setProperty('--screen-y', pixel(view.offsetTop+fit.top))
      room.toggleAttribute('data-short-wall', view.offsetTop + fit.top < mast.offsetHeight + room.clientWidth*.26)
      view.style.setProperty('--beam-plane', 'matrix3d(' + fit.matrix.join(',') + ')')
      deck.style.transform = screen.style.transform
      deck.style.clipPath = screen.style.clipPath
      dial.locate(glassMatrix(area))
      pull.style.left = pixel(view.offsetLeft+fit.hook)
      pull.hidden = false
      Object.assign(face.style, { left:pixel(view.offsetLeft+fit.left), top:pixel(view.offsetTop+fit.top+fit.slope/2),
        width:pixel(fit.width), height:pixel(fit.height) })
      // A photo can already be in the gate while history.go is still
      // closing the album. A viewport change must not eject that print.
      set(down || prints.active,true)
    }
  }
}
