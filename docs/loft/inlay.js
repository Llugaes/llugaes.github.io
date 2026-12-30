import { cue } from './sound.js?v=33'
import { tapActions } from './tap.js?v=22'
import { presented, hideTag, showTag } from './furniture.js?v=35'

// A copy of the actual print from the 3D case. Never detach the original
// texture, request the cover again, or read back the WebGL context.
export function inHand(item) {
  const el = document.createElement('div')
  const face = document.createElement('canvas')
  const { canvas, kind, back } = item
  const scale = Math.min(1, 536 / Math.max(canvas.width,canvas.height))
  face.width = Math.round(canvas.width * scale)
  face.height = Math.round(canvas.height * scale)
  const ctx = face.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas,0,0,face.width,face.height)
  el.className = 'in-hand'
  el.dataset.piece = kind
  el.toggleAttribute('data-back',back)
  el.setAttribute('aria-hidden','true')
  const rim = document.createElement('div')
  rim.append(face)
  el.append(rim)
  return el
}

export function atFrame(frame, point) {
  const r = frame.getBoundingClientRect()
  return {
    clientX: r.left + point.clientX * r.width / frame.clientWidth,
    clientY: r.top + point.clientY * r.height / frame.clientHeight,
  }
}
const clamp = (n,min,max) => Math.max(min,Math.min(max,n))
function pose(x,y,tilt,swivel,turn,size) {
  return 'translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) perspective(480px) rotateZ('+
    turn+'deg) rotateX('+tilt+'deg) rotateY('+swivel+'deg) scale('+size+')'
}
function dock(ghost,slot) {
  const r = slot.getBoundingClientRect()
  const card = ghost.dataset.piece === 'card'
  return { x:r.left+r.width/2, y:r.top+r.height*.61, scale:r.width*(card ? .37 : .8)/ghost.offsetWidth, card }
}
export function hold(ghost, hand, e, slot) {
  const dx = e.clientX - hand.x, dy = e.clientY - hand.y
  const w = ghost.offsetWidth, h = ghost.offsetHeight
  const x = clamp(e.clientX,w/2+6,innerWidth-w/2-6)
  const height = h/2 + (hand.touch ? 28 : 7)
  const y = clamp(e.clientY - height,h/2+8,innerHeight-h/2-8)
  const live = document.documentElement.dataset.motion === 'on'
  const turn = clamp(dx/22,-15,15)
  const tilt = live ? clamp(12+dy/13,-13,35) : 0
  ghost.style.setProperty('--glint', (live ? dx*.21-dy*.07 : 0)+'deg')
  ghost.style.setProperty('--gloss', (live ? clamp(50+dx/5,-6,110) : 44)+'%')
  if (slot) {
    const d = dock(ghost,slot)
    ghost.style.transform = pose(d.x,d.y-d.scale*h*.22,d.card ? 33 : 53,0,-5,d.scale*1.2)
  } else {
    ghost.style.transform = pose(x,y,tilt,live ? -16+turn : 0,live ? turn : 0,1)
  }
  ghost.toggleAttribute('data-aligned',!!slot)
}

// Move the canvas itself across the dialog boundary. cloneNode would
// produce an empty bitmap. The receiver is already in the same document.
export function deliver(ghost, destination, slot) {
  if (document.documentElement.dataset.motion !== 'on') return
  const r = destination.getBoundingClientRect()
  const start = getComputedStyle(ghost).transform
  const x = r.left+r.width/2, y = r.top+r.height/2
  let frames
  if (destination === slot) {
    const d = dock(ghost,slot)
    frames = [
      { transform:start },
      { transform:pose(d.x,d.y+2,73,0,-5,d.scale), offset:.54 },
      { transform:pose(d.x,d.y,86,0,-5,d.scale*.88), clipPath:'inset(0 0 0 0)', offset:.7 },
      { transform:pose(d.x,d.y-1,87,0,-5,d.scale*.85), clipPath:'inset(100% 0 0 0)', opacity:.25 },
    ]
  } else {
    frames = [{transform:start},{transform:pose(x,y,22,0,4,.35),opacity:0}]
  }
  ghost.removeAttribute('data-aligned')
  document.body.append(ghost)
  const a = ghost.animate(frames,{ duration:destination===slot ? 415 : 320, fill:'both', easing:'cubic-bezier(.3,.06,.34,1)' })
  a.onfinish = a.oncancel = () => ghost.remove()
}

// Pull the underside out along the painted drive rails. Only committing
// the pull opens the matching full-size object. Ordinary taps change game.
export function eject(room, slot, friend, open, prepare) {
  let hand, suppress
  const blocked = () => room.inert || room.matches('[data-shelf-out],[data-theater]') ||
    document.documentElement.matches('[data-writing],[data-exploring],[data-scenery]') ||
    document.querySelector('dialog[open]')
  function take(game) {
    if (blocked() || presented().id!==game.id) return
    cue(slot.dataset.medium==='card' ? 'unclip' : 'rollers', .28, -.36, 0, 1.17)
    hideTag()
    open('#media='+game.id,slot)
  }
  function finish(accept=false) {
    if (!hand) return
    const { prop, game, id, ready } = hand
    hand = null
    if (slot.hasPointerCapture(id)) slot.releasePointerCapture(id)
    if (!prop) return
    room.removeAttribute('data-picking')
    room.removeAttribute('data-ejecting')
    friend?.carry(false)
    hideTag()
    prop.remove()
    if (accept && ready) take(game)
    else cue('lock', .17, -.36)
  }
  function travel(e) {
    if (!hand || hand.id!==e.pointerId) return
    if (hand.width!==innerWidth || hand.height!==innerHeight) return cancel()
    const dx = e.clientX - hand.x, dy = e.clientY - hand.y
    if (!hand.prop) {
      if (Math.hypot(dx,dy) < (hand.touch ? 10 : 6)) return
      suppress = true
      if (dy <= Math.abs(dx)*.48 || blocked()) return finish()
      const prop = hand.prop = document.createElement('i')
      prop.className = 'ejecting'
      prop.setAttribute('aria-hidden','true')
      prop.dataset.piece = slot.dataset.medium
      const r = slot.getBoundingClientRect()
      const card = prop.dataset.piece==='card'
      hand.size = Math.max(29,r.width*(card ? .43 : .84))
      hand.travel = clamp(r.width*.69,32,88)
      prop.style.width = hand.size+'px'
      prop.style.left = r.left+r.width*.5+'px'
      prop.style.top = r.top+r.height*.61+'px'
      room.setAttribute('data-picking','')
      room.setAttribute('data-ejecting','')
      document.body.append(prop)
      friend?.carry('rail')
      prepare()
      cue(card?'unclip':'hub',.25,-.35)
    }
    const fraction = clamp(dy/hand.travel,0,1)
    const ready = fraction >= .78
    if (ready !== hand.ready) {
      if (ready) cue('key',.19,-.31)
      showTag(slot,ready ? '松手拿出来' : '再往下拉一点')
      hand.ready = ready
    }
    const prop = hand.prop
    prop.style.clipPath = 'inset('+((1-fraction)*94)+'% 0 0 0)'
    prop.style.transform = 'translate(-50%,-50%) rotate(-5deg) perspective(380px) '+
      'rotateX('+(76-42*fraction)+'deg) translateY('+((fraction-.5)*100)+'%)'
    prop.style.setProperty('--angle',fraction*80+'deg')
  }
  slot.addEventListener('pointerdown',e=>{
    if (hand || blocked() || room.hasAttribute('data-picking') || !e.isPrimary || e.button ||
        e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    suppress = false
    hand = {game:presented(), width:innerWidth,height:innerHeight,x:e.clientX,y:e.clientY,id:e.pointerId,touch:e.pointerType==='touch'}
    slot.setPointerCapture(e.pointerId)
  })
  slot.addEventListener('pointermove',travel)
  slot.addEventListener('pointerup',e=>{
    if (hand?.id!==e.pointerId) return
    travel(e)
    finish(true)
  })
  function cancel() {
    if (hand) suppress = true
    finish()
  }
  for (const type of ['pointercancel','lostpointercapture']) slot.addEventListener(type,e=>{
    if (hand?.id===e.pointerId) cancel()
  })
  for (const type of ['pagehide','resize','blur','popstate','hashchange','loft:change']) window.addEventListener(type,cancel)
  document.addEventListener('visibilitychange',cancel)
  slot.addEventListener('contextmenu',e=>{ if (hand?.touch) e.preventDefault() })
  slot.addEventListener('touchend',e=>{ if (suppress && e.cancelable) e.preventDefault() },{passive:false})
  tapActions(slot,'.console-slot')
  document.addEventListener('click',e=>{
    if (suppress && e.detail && slot.contains(e.target)) {
      suppress = false
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },true)
  window.addEventListener('keydown',e=>{
    if (e.key==='Escape' && hand) {
      e.preventDefault()
      cancel()
    }
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing ||
        e.key.toLowerCase()!=='e' || e.target.closest?.('input,textarea,select,[contenteditable]') ||
        hand || blocked() || room.hasAttribute('data-picking')) return
    e.preventDefault()
    take(presented())
  })
}
