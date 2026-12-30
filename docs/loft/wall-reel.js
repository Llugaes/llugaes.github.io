import { exposures, expose } from './contact.js?v=35'
import { cue } from './sound.js?v=33'

// The room and the enlargement share a single strip and clock. On desktop
// take ownership of the existing preview frames. On phones keep ~11 MiB.
const w=448, h=252
function canvas(width=w,height=h) {
  const element=document.createElement('canvas')
  element.width=width
  element.height=height
  element.setAttribute('aria-hidden','true')
  return element
}
export function wallStrip(plan,frames) {
  const compact=Math.min(innerWidth,innerHeight)<560 || navigator.deviceMemory<=2
  const width=compact ? w : 840, height=compact ? h : 473
  const cells=frames || []
  function put(source,n) {
    const cell=canvas(width,height)
    cell.getContext('2d',{alpha:false}).drawImage(source,0,0,width,height)
    cells[n]=cell
  }
  if (frames && compact) frames.forEach((frame,i)=>{put(frame,i);frame.width=1})
  return {
    plan,put,width,height,
    paint(dest,n) {
      dest.getContext('2d',{alpha:false}).drawImage(cells[n],0,0,dest.width,dest.height)
    },
    dispose(){for (const cell of cells) cell.width=1; cells.length=0}
  }
}

// Hold a moving print to inspect the action. A sideways pull scrubs the
// short loop only. The original link, timestamp and TV never follow it.
function loupe(poster,{hold,show,release}) {
  const events=new AbortController()
  const on=(el,name,fn,options)=>el.addEventListener(name,fn,{...options,signal:events.signal})
  let hand,skip=false,keyTimer
  const marker=document.createElement('span')
  marker.className='wall-lens'
  marker.setAttribute('aria-hidden','true')
  poster.append(marker)
  poster.dataset.magnify=''
  poster.setAttribute('aria-description','按住左右拖动或按左右键逐帧看，松开后继续循环')
  function inspect(n) {
    const {frame,progress}=show(n)
    poster.dataset.inspect=''
    marker.textContent='第 '+frame+' 帧'
    marker.style.setProperty('--progress',progress)
  }
  function resume() {
    clearTimeout(keyTimer)
    if (!poster.hasAttribute('data-inspect')) return
    delete poster.dataset.inspect
    release()
  }
  function end(e) {
    if (!hand || (e?.pointerId!=null && e.pointerId!==hand.id)) return
    const {id,at,moved}=hand
    hand=null
    skip=moved || e?.type!=='pointerup' || performance.now()-at>285
    if (poster.hasPointerCapture(id)) poster.releasePointerCapture(id)
    resume()
  }
  on(poster,'dragstart',e=>e.preventDefault())
  on(poster,'contextmenu',e=>{if (hand?.touch) e.preventDefault()})
  on(poster,'touchend',e=>{
    if ((skip || hand?.moved) && e.cancelable) e.preventDefault()
  },{passive:false})
  on(poster,'pointerdown',e=>{
    if (hand || !e.isPrimary || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    clearTimeout(keyTimer)
    skip=false
    poster.setPointerCapture(e.pointerId)
    hand={id:e.pointerId,x:e.clientX,y:e.clientY,i:hold(),touch:e.pointerType==='touch',at:performance.now()}
    inspect(hand.i)
  })
  on(poster,'pointermove',e=>{
    if (e.pointerId!==hand?.id) return
    const dx=e.clientX-hand.x
    if (!hand.moved && Math.hypot(dx,e.clientY-hand.y)<6) return
    hand.moved=true
    inspect(hand.i+Math.round(42*dx/poster.clientWidth))
  })
  for (const type of ['pointerup','pointercancel','lostpointercapture']) on(poster,type,end)
  on(window,'blur',()=>{end();resume()})
  on(poster,'click',e=>{
    if (skip && e.detail) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    skip=false
  },{capture:true})
  on(poster,'keydown',e=>{
    if (e.key==='Escape' && poster.hasAttribute('data-inspect')) {
      e.preventDefault()
      end()
      resume()
    }
    if (hand || e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    clearTimeout(keyTimer)
    inspect(hold()+(e.key==='ArrowLeft'?-1:1))
    keyTimer=setTimeout(resume,850)
  })
  return ()=>{
    events.abort()
    clearTimeout(keyTimer)
    if (hand && poster.hasPointerCapture(hand.id)) poster.releasePointerCapture(hand.id)
    delete poster.dataset.inspect
    delete poster.dataset.magnify
    marker.remove()
    poster.removeAttribute('aria-description')
  }
}

export function wallPlayer(image) {
  const frame=image.closest('a')
  const root=document.documentElement
  const small=canvas()
  small.className='wall-reel'
  const spill=canvas(16,9)
  spill.className='wall-spill'
  const lamp=spill.getContext('2d',{alpha:false})
  let still,token,strip,job,clock,index,failed=false,detail,away=false
  let detach,inspecting=false
  function state(value) {
    if (value===frame.dataset.reel) return
    if (value) frame.dataset.reel=value
    else delete frame.dataset.reel
    window.dispatchEvent(new Event('loft:wall-reel'))
  }
  function leavePoster() {
    detach?.()
    detach=null
    inspecting=false
    detail?.remove()
    detail=null
  }
  function pause() {
    clearTimeout(clock)
    clock=undefined
    small.remove()
    spill.remove()
    leavePoster()
  }
  function cancel() {
    if (!job) return
    const old=job
    job=null
    old.controller.abort()
    old.sheet.dispose()
  }
  function paint() {
    strip.paint(small,index)
    // Project a very small, soft copy behind the wood. No pixel readback
    // or separate animation loop for the light on the wall.
    lamp.drawImage(small,0,0,spill.width,spill.height)
    if (!small.isConnected) {
      image.after(small)
      frame.prepend(spill)
    }
    const poster=root.dataset.focusRoom==='poster' && document.querySelector('.portrait-wall > a[data-moment]')
    if (detail && detail.parentNode!==poster) leavePoster()
    if (poster && !detail) {
      detail=canvas(strip.width,strip.height)
      detail.className='wall-detail'
      poster.append(detail)
      detach=loupe(poster,{
        hold() {
          clearTimeout(clock)
          clock=undefined
          inspecting=true
          return index
        },
        show(n) {
          const {shots}=strip.plan
          const i=Math.max(0,Math.min(n,shots.length-1))
          if (i!==index) {
            cue('stick',.16,i/(shots.length-1)-.5,0,.86+i*.012)
            index=i
            paint()
          }
          return {frame:shots[index].n,progress:index/(shots.length-1)}
        },
        release() {inspecting=false; sync()}
      })
    }
    if (detail) strip.paint(detail,index)
  }
  function play() {
    paint()
    const {shots}=strip.plan
    clock=setTimeout(()=>{
      index=(index+1)%shots.length
      play()
    },shots[index].delay)
  }
  function develop() {
    const plan=exposures(still)
    if (!plan) return state('failed')
    const pending=job={sheet:wallStrip(plan),controller:new AbortController()}
    state('loading')
    expose(plan,pending.controller.signal,pending.sheet.put).then(()=>{
      if (pending!==job) return
      job=null
      strip=pending.sheet
      index=plan.focus
      sync()
    },()=>{
      if (pending!==job) return
      pending.sheet.dispose()
      job=null
      failed=true
      sync()
    })
  }
  function sync() {
    if (!still) return state()
    const modal=document.querySelector('dialog[open]')
    const inactive=away || document.hidden || (modal && modal.dataset.inside!=='poster')
    const reduced=root.dataset.motion!=='on' || navigator.connection?.saveData
    if (inactive || reduced || !still.url) {
      pause()
      if (reduced || inactive) cancel()
      return state(reduced ? 'paused' : 'idle')
    }
    if (failed) return state('failed')
    if (job) return state('loading')
    if (!strip) return develop()
    state('playing')
    if (clock!==undefined || inspecting) paint()
    if (clock===undefined && !inspecting) play()
  }
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-motion','data-focus-room']})
  new MutationObserver(sync).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
  // A print or a catalogue refresh can replace the whole enlargement,
  // even during a held frame. Rebind after all synchronous redraws.
  for (const event of ['loft:print','loft:change']) window.addEventListener(event,()=>{
    if (root.dataset.focusRoom==='poster') queueMicrotask(sync)
  })
  document.addEventListener('visibilitychange',sync)
  navigator.connection?.addEventListener?.('change',sync)
  window.addEventListener('pagehide',()=>{away=true;sync()})
  window.addEventListener('pageshow',()=>{away=false;sync()})
  return (shot,preview)=>{
    // A print captured from a playing TV can be corrected in place by
    // the decoder. Invalidate any sheet based on its previous timestamp.
    if (shot!==still || shot?.token!==token || preview) {
      pause()
      cancel()
      strip?.dispose()
      strip=preview
      index=preview?.plan.focus
      failed=false
      still=shot
      token=shot?.token
    }
    sync()
  }
}
