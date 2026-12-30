import { turn, lap } from './blind.js?v=25'
import { cue } from './sound.js?v=33'
import { hideTag } from './furniture.js?v=33'

// Use the TV's own transport, including a pre-existing user pause. The
// transient hold goes through the same visibility gate as leaving the room.
export function turntable(room, view, disc, resume) {
  const dial = room.querySelector('.disc-dial')
  const movie = () => document.getElementById('tv-video')
  const scrubbable = v => v && Number.isFinite(v.duration) && v.duration > .1 &&
    v.seekable.length > 0 && v.seekable.end(v.seekable.length-1) > .05
  const limit = v => Math.max(0, Math.min(v.duration, v.seekable.end(v.seekable.length-1)) - 1/30)
  const bound = (v, t) => Math.max(v.seekable.start(0), Math.min(limit(v), t))
  let hand, pending = 0, current
  function spin() {
    if (dial.hidden) return
    const v = movie()
    if (!v || !Number.isFinite(v.duration)) return
    const t = hand?.time ?? v.currentTime
    if (t === current) return
    current = t
    disc.style.rotate = (360*t/lap(v.duration)).toFixed(2) + 'deg'
  }
  function sync(on) {
    const v = movie()
    const enabled = !!(on && scrubbable(v) && v.readyState >= 1 &&
      !v.error && v.closest('.television-glass[data-ready]'))
    if (!enabled) {
      dial.hidden = true
      release(true)
      current = undefined
      disc.style.removeProperty('rotate')
      return
    }
    dial.hidden = false
    dial.setAttribute('aria-valuemax', String(Math.ceil(v.duration)))
    const seconds = Math.round(hand?.time ?? v.currentTime)
    dial.setAttribute('aria-valuenow', String(seconds))
    dial.setAttribute('aria-valuetext', seconds + ' 秒，共 ' + Math.ceil(v.duration) + ' 秒')
    spin()
  }
  function locate(matrix) {
    // Project the hub, not the changing bounding box of the spinning label.
    // The radius is the same one used for the artwork in projector.css.
    const [a,b,,,c,d,,,,,,,x,y] = matrix
    const at = (u, v) => {
      const w = matrix[3]*u + matrix[7]*v + 1
      return [(a*u + c*v + x)/w, (b*u + d*v + y)/w]
    }
    const [cx, cy] = at(154.5,201.5)
    const size = Math.max(42, at(273,201.5)[0] - at(36,201.5)[0])
    Object.assign(dial.style, {
      left: view.offsetLeft+cx+'px', top: view.offsetTop+cy+'px',
      width: size+'px', height: size+'px'
    })
  }
  function angle(e) {
    const x = e.clientX-hand.x, y = e.clientY-hand.y
    return Math.hypot(x,y) < hand.center ? null : Math.atan2(y,x)
  }
  function seek() {
    pending = 0
    if (!hand || hand.src !== hand.v.currentSrc || !scrubbable(hand.v)) return
    // Do not pile up seeks behind a pending decode or a slow segment.
    // The last pointer position always wins on release.
    if (hand.v.seeking) return
    hand.v.currentTime = hand.time
  }
  function release(cancel = false) {
    if (!hand) return
    const { id, v, src, start, time } = hand
    cancelAnimationFrame(pending)
    pending = 0
    hand = null
    dial.removeAttribute('data-held')
    if (dial.hasPointerCapture(id)) dial.releasePointerCapture(id)
    if (src === v.currentSrc && v.readyState >= 1 && scrubbable(v)) {
      const next = cancel ? start : time
      if (Math.abs(next - v.currentTime) > .001) v.currentTime = next
    }
    if (!cancel) cue('catch',.15,-.4,0,1.15)
    resume()
  }
  dial.addEventListener('pointerdown', e => {
    const v = movie()
    if (!e.isPrimary || e.button || hand || dial.hidden || !v || room.hasAttribute('data-lifting') ||
      !scrubbable(v) || !v.closest('.television-glass[data-ready]')) return
    const r = dial.getBoundingClientRect()
    hand = { id:e.pointerId, src:v.currentSrc, v, time:v.currentTime, start:v.currentTime,
      x:r.left+r.width/2, y:r.top+r.height/2, center:r.width*.102, click:0 }
    hand.last = angle(e)
    hideTag()
    dial.setPointerCapture(e.pointerId)
    dial.setAttribute('data-held','')
    cue('plastic',.18,-.42,0,.98)
    resume()
  })
  dial.addEventListener('pointermove', e => {
    if (hand?.id !== e.pointerId) return
    const next = angle(e)
    const diff = turn(hand.last, next)
    hand.last = next
    if (!diff) return
    const v = hand.v
    if (!scrubbable(v)) return release(true)
    hand.time = bound(v, hand.time + diff*lap(v.duration)/(Math.PI*2))
    hand.click += diff
    if (Math.abs(hand.click) > .45) {
      cue('key', .118, -.42, 0, hand.click > 0 ? 1.28 : .94)
      hand.click = 0
    }
    spin()
    if (!pending) pending = requestAnimationFrame(seek)
  })
  document.addEventListener('seeked', e => {
    if (hand && hand.v === e.target && !pending &&
        Math.abs(hand.v.currentTime - hand.time) > .018) pending = requestAnimationFrame(seek)
  }, true)
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    dial.addEventListener(type, e => { if (e.pointerId === hand?.id) release(type !== 'pointerup') })
  }
  window.addEventListener('blur', () => release(true))
  window.addEventListener('loft:change', () => release(true))
  dial.addEventListener('keydown', e => {
    if (hand || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    const v = movie()
    if (!scrubbable(v)) return
    const second = e.shiftKey ? 5 : 1
    const time = { ArrowLeft:v.currentTime-second, ArrowRight:v.currentTime+second,
      ArrowUp:v.currentTime+second, ArrowDown:v.currentTime-second, Home:0, End:limit(v) }[e.key]
    if (time === undefined) return
    e.preventDefault()
    v.currentTime = bound(v,time)
    if (!e.repeat) cue('key', .16, -.45)
  })
  return { spin, sync, locate, get held() { return !!hand }, cancel: () => release(true) }
}
