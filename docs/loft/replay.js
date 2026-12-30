import { cue, slowRoom } from './sound.js?v=33'
import { onGlass, takePicture } from './trailer.js?v=34'
import { hideTag, intro } from './furniture.js?v=34'
import { stillFor } from './stills.js?v=34'
import { detent, lastBeat, previewTimes, strike, stretch } from './pace.js?v=33'
import { handset } from './handset.js?v=34'

// A temporary hold changes only the visibility gate of the existing TV.
// The player owns all play/pause decisions including the user's explicit pause.
export function replay(room, view, resume, ready) {
  const pad = room.querySelector('[data-slow]')
  const root = document.documentElement
  const ui = handset(room,pad)
  let link = intro?.index>=0 ? intro : null
  let grip, pressure = 1
  const usable = () => ready() && root.dataset.motion==='on' && !navigator.connection?.saveData &&
    !root.matches('[data-writing],[data-passing]') &&
    !room.matches('[inert],[data-slide],[data-picking],[data-lifting],[data-shelf-out],[data-departing],[data-sorting],[data-ejecting]') &&
    !document.querySelector('dialog[open]')
  const same = (s,current=onGlass()) => current && s.transport===current.transport && s.channel===current.channel &&
    s.src===current.film.currentSrc
  function sync() {
    const current = onGlass()
    const active = current && usable()
    if (grip && (!active || !same(grip,current))) cancel()
    pad.hidden = !(active && (grip || !current.film.paused) && Number.isFinite(current.film.duration))
    if (pad.hidden) return
    const own = !!current.channel.inputs
    pad.dataset.tag = own ? '轻点重播 · 横拨挑招 · 上推做卡' : '回看三秒 · 按住慢放 · 左右拨'
    pad.setAttribute('aria-label','电视柜白手柄，'+pad.dataset.tag.replaceAll(' · ','，')+'。按住 V 慢放')
  }
  function speed(rate) {
    const v = grip.film
    const value = Math.max(.25,Math.min(1,Math.round(rate*100)/100))
    if (v.playbackRate!==value) v.playbackRate = value
    pressure = grip.mode==='choose' ? 0 : value
    slowRoom(pressure)
  }
  function letGo(s) {
    if (typeof s.id==='number' && pad.hasPointerCapture(s.id)) pad.releasePointerCapture(s.id)
    s.id = null
  }
  function finish(abort=false) {
    const s = grip
    if (!s) return
    grip = null
    letGo(s)
    const held = s.mode==='choose'
    if (s.film.playbackRate!==1) s.film.playbackRate = 1
    if (abort && held && same(s) && s.film.readyState>=1) s.film.currentTime=s.start
    pressure = 1
    slowRoom(1)
    ui.close(abort)
    if (held) resume()
  }
  const cancel = () => finish(true)
  function begin(id, x=0, y=0, index) {
    if (grip?.id!=null) return false
    if (grip) finish()
    const current = onGlass()
    if (!current || !usable()) return false
    const {film:v, channel} = current
    if (v.paused || !v.currentSrc || !Number.isFinite(v.duration)) return false
    const points = channel.inputs
    const start = v.currentTime
    const first = points ? index ?? lastBeat(points,start) : 0
    const now = performance.now()
    grip = { ...current, src:v.currentSrc, start, id,x,y, index:first, first, rumble:id==='pad',
      mode:'down', now, angle:0, step:0, point:points ? points[first] : start,
      bound:previewTimes(v), down:false }
    link = null
    hideTag()
    cue('trigger',.31,-.39)
    ui.open(grip)
    ui.draw(grip,1)
    return true
  }
  function slow(s) {
    if (s.down) return
    s.down = true
    cue('dilate',.23,-.25)
  }
  function pick(index,print=false,exact) {
    const s = grip
    if (!s || !s.bound || !same(s)) return
    const points = s.channel.inputs
    if (points) index = Math.min(points.length-1,Math.max(0,index))
    const t = s.bound(exact ?? (points ? points[index] : s.start+3*index))
    const old = s.mode==='choose'
    if (old && s.point===t && s.print===print) return
    const dir = Math.sign(t-s.point)
    s.mode = 'choose'
    s.point = t
    s.index = index
    s.print = print
    s.angle = dir*.87
    s.seek = true
    if (!old) resume()
    slow(s)
    speed(.25)
    cue('stick',.26,-.35+.19*dir,0,print?1.18:1+dir*.07)
    ui.draw(s,0,s.angle)
  }
  function send() {
    const s = grip
    if (!s || !s.channel.inputs || !same(s)) return
    const shot = s.mode==='choose' ? stillFor(s.channel,s.point) : takePicture() || stillFor(s.channel,s.film.currentTime)
    if (!shot) return
    if (s.mode==='choose') s.film.currentTime=shot.time
    finish()
    cue('seal',.26,-.28)
    pad.dispatchEvent(new CustomEvent('loft:print-beat',{detail:shot}))
  }
  function release() {
    const s = grip
    if (!s || s.id==null) return
    if (!same(s) || !usable()) return cancel()
    if (s.print) return send()
    const now = performance.now()
    const wasPicking = s.mode==='choose'
    letGo(s)
    s.angle = 0
    s.now = now
    if (s.mode==='hold' || !s.bound) {
      s.mode = 'recover'
      s.from = s.film.playbackRate
      cue('returnTime',.2,-.23)
    } else {
      const t = (s.channel.inputs || wasPicking) ? s.point : s.start-3
      s.point = s.bound(t)
      s.mode = 'replay'
      // Marked inputs need their wind-up. For an unmarked trailer the
      // detent itself is the exact time the viewer asked to return to.
      s.film.currentTime = s.channel.inputs ? s.bound(s.point-.74) : s.point
      s.impact = s.channel.inputs ? s.point : s.point+.74
      speed(1)
      if (wasPicking) resume()
      cue('stick',.2,-.38)
    }
  }
  function step(now) {
    const s = grip
    if (!s) return
    if (!same(s) || s.film.ended) return cancel()
    const elapsed = (now-s.now)/1000
    if (s.mode==='down' && elapsed>=.2) {
      s.mode = 'hold'
      slow(s)
    }
    if (s.mode==='choose') {
      if (s.seek && !s.film.seeking) {
        s.seek = false
        s.film.currentTime = s.point
      }
      s.angle *= .88
      if (Math.abs(s.angle)<.01) s.angle=0
    } else if (s.mode==='hold') {
      speed(stretch(elapsed-.2,1,.25))
    } else if (s.mode==='recover') {
      if (elapsed>.3) return finish()
      speed(stretch(elapsed,s.from,1))
    } else if (s.mode==='replay') {
      const d = s.film.currentTime-s.impact
      if (elapsed>12 || d>.83 || d<-.99) return finish()
      if (!s.film.seeking) {
        if (d>-.49) slow(s)
        if (!s.hit && d>=0 && d<.22 && s.channel.inputs) {
          s.hit = true
          ui.press()
          if (s.rumble) pad.dispatchEvent(new Event('loft:impact'))
        }
        if (d>.18 && !s.tail) {
          s.tail = true
          cue('returnTime',.19,-.22)
        }
        speed(strike(d).rate)
      }
    }
    ui.draw(s,pressure,Math.round(s.angle*100)/100)
  }
  function pose(m) {
    const s = grip
    if (s?.mode!=='replay' || s.film.seeking || !s.channel.inputs || m.pleased>.05) return
    const {brace,push,follow} = strike(s.film.currentTime-s.point)
    m.anticipation = Math.max(m.anticipation,brace)
    m.leap = Math.max(m.leap,.88*follow)
    m.tail = Math.max(m.tail,.72*follow)
    m.bank += (s.index%2===0 ? 1 : -1)*(.58*brace-.41*follow)
    m.strike = push
  }
  function move(e) {
    const s = grip
    if (!s || e.pointerId!==s.id) return
    const dx = e.clientX-s.x, dy = s.y-e.clientY
    const points = s.channel.inputs
    const space = dx<0 ? s.x : innerWidth-s.x
    const stride = Math.min(63,Math.max(29,innerWidth/20))
    const count = points ? (dx<0 ? s.first : points.length-s.first-1) : Math.max(1,Math.floor(space/stride))
    const step = detent(dx,space,count,stride,s.step)
    const print = !!points && dy>(s.print ? 31 : 56)
    if (!step && !print && s.mode!=='choose') return
    // Straight up is the frame on the glass. Only a horizontal detent
    // opts in to the recorded input times.
    if (step) s.exact = undefined
    else if (print && s.mode!=='choose') s.exact = s.film.currentTime
    if (!step && !print && s.exact!=null) {
      s.film.currentTime = s.exact
      s.exact = undefined
      s.print = s.seek = false
      s.mode = 'hold'
      s.now = performance.now()-500
      resume()
      return
    }
    s.step = step
    pick(s.first+step,print,s.exact)
  }
  pad.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button || e.altKey || e.ctrlKey || e.metaKey || !begin(e.pointerId,e.clientX,e.clientY)) return
    e.preventDefault()
    pad.setPointerCapture(e.pointerId)
  })
  pad.addEventListener('pointermove',move)
  pad.addEventListener('pointerup',e=>{ if (grip?.id===e.pointerId) release() })
  pad.addEventListener('click',e=>{ if (!e.detail && begin('click')) release() })
  pad.addEventListener('contextmenu',e=>e.preventDefault())
  for (const type of ['pointercancel','lostpointercapture']) pad.addEventListener(type,e=>{
    if (e.pointerId===grip?.id) cancel()
  })
  document.addEventListener('pointerdown',e=>{
    if (grip && (!e.isPrimary || e.target!==pad)) cancel()
  },true)
  function command(id,key) {
    if (key==='down') return begin(id)
    if (!grip || grip.id!==id) return false
    if (key==='cancel') cancel()
    if (key==='up') release()
    if (key==='prev' || key==='next') pick(grip.index+(key==='prev'?-1:1))
    if (key==='print') send()
    return true
  }
  pad.addEventListener('loft:stick',e=>{ if (command('pad',e.detail)) e.preventDefault() })
  document.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
        e.target.closest?.('input,select,textarea,[contenteditable]')) return
    const key = e.key.toLowerCase()
    if (key==='escape' && grip) cancel()
    else if (key==='m' && grip?.mode==='replay' && grip.channel.inputs) send()
    else if (key==='v') {
      if (e.repeat ? grip?.id!=='keys' : !command('keys','down')) return
    }
    else if (grip?.id==='keys' && ['arrowleft','arrowright','m'].includes(key))
      command('keys',key==='m'?'print':key==='arrowleft'?'prev':'next')
    else return
    e.preventDefault()
    e.stopImmediatePropagation()
  },true)
  document.addEventListener('keyup',e=>{
    if (e.key.toLowerCase()==='v' && command('keys','up')) e.preventDefault()
  },true)
  window.addEventListener('loft:on-air',()=>{
    sync()
    if (!link || pad.hidden) return
    const {index,channel} = link
    link = null
    if (onGlass()?.channel===channel && begin('intro',0,0,index)) release()
  })
  for (const event of ['blur','resize','pagehide','popstate','hashchange','loft:ended']) window.addEventListener(event,cancel)
  for (const event of ['visibilitychange','fullscreenchange']) document.addEventListener(event,cancel)
  window.addEventListener('loft:change',sync)
  for (const name of ['pause','durationchange','emptied','error']) document.addEventListener(name,e=>{
    if (e.target.id==='tv-video') sync()
  },true)
  const observer = new MutationObserver(sync)
  observer.observe(room,{attributeFilter:['inert','data-slide','data-picking','data-theater','data-sorting','data-shelf-out','data-ejecting']})
  observer.observe(root,{attributeFilter:['data-writing','data-motion','data-passing']})
  observer.observe(view,{attributeFilter:['data-edition']})
  return { step, pose, sync, cancel, get active(){return !!grip}, get held(){return grip?.mode==='choose'},
    get scale(){return .16+.84*pressure} }
}
