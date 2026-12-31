import { cue } from './sound.js?v=38'
import { library, presented, onWall, wallStill, hideTag, showTag } from './furniture.js?v=39'
import { takePicture } from './trailer.js?v=39'
import { photos, sendPrint, wrap } from './postage.js?v=35'
import { tapActions } from './tap.js?v=22'

// Catching the ferry stops only its crossing. Lay real prints out over the
// water, away from the hand. Never retune the television to preview a print.
export function harbor(room, view, open, friend) {
  const root = document.documentElement
  const boat = room.querySelector('.mail-boat')
  const remote = room.querySelector('[data-slow]')
  remote.addEventListener('loft:print-beat',e=>{
    if (e.detail?.token) sendPrint(open,e.detail,remote)
  })
  const line = document.createElement('div')
  line.className = 'harbor-line'
  line.hidden = true
  line.setAttribute('role','status')
  line.innerHTML = '<div aria-hidden="true"></div><p><b></b><span></span></p>'
  room.append(line)
  const rope = line.firstElementChild
  const name = line.querySelector('b')
  const info = line.querySelector('span')
  const blocked = () => room.matches('[inert],[data-picking],[data-theater],[data-shelf-out],[data-departing]') ||
    root.matches('[data-writing],[data-exploring]') || !!document.querySelector('dialog[open]')
  let hand, chosen, last, suppress, hover, coast, notice
  function anchor() {
    const call = !!(hover || hand || chosen || boat.matches(':focus-visible,[data-pointed]') ||
      (root.hasAttribute('data-exploring') && !room.hasAttribute('data-theater')))
    if (call===boat.hasAttribute('data-calling')) return
    boat.toggleAttribute('data-calling',call)
    view.dispatchEvent(new Event('loft:repaint'))
  }
  function preferred(list) {
    const wanted = onWall()?.id || last || presented()?.shots[0]?.id
    return Math.max(0,list.findIndex(s=>s.id===wanted))
  }
  function post(picture) {
    hideTag()
    if (!picture) {
      showTag(boat,'还在找相片，稍后再试')
      clearTimeout(notice)
      notice = setTimeout(hideTag,1800)
      return
    }
    if (picture.id) last = picture.id
    cue('ferry',.11,-.24)
    sendPrint(open,picture,boat)
  }
  function layout() {
    const r = boat.getBoundingClientRect()
    const w = line.offsetWidth
    const h = line.offsetHeight
    const left = Math.min(innerWidth-w-6,Math.max(6,r.left+r.width/2-w/2))
    const top = Math.max(7,Math.min(innerHeight-h-5,r.top-h-11))
    line.style.left = left+'px'
    line.style.top = top+'px'
    if (hand && !hand.touch) friend?.carry('rail')
  }
  function show(list,i) {
    if (!list.length) return
    const at = wrap(i,list.length)
    if (chosen?.at===at && chosen.list===list) return
    const picture = list[at]
    const first = !chosen
    chosen = {picture,at,list}
    hideTag()
    line.dataset.shot = picture.id
    // Reuse neighbouring prints. A held swipe only brings in the new edge.
    const spread = navigator.connection?.saveData || list.length<3 ? 0 : innerWidth<620 || list.length<5 ? 1 : 2
    const keep = new Set()
    for (let step=-spread; step<=spread; step++) {
      const image = list[wrap(at+step,list.length)]
      let card = [...rope.children].find(el=>el.dataset.print===image.id)
      if (!card) {
        card = document.createElement('div')
        const photo = new Image()
        photo.alt = ''
        photo.draggable = false
        photo.onerror = ()=>{ photo.hidden=true; card.dataset.missing='相片未送达' }
        photo.src = image.url
        card.dataset.print = image.id
        card.append(photo)
        rope.append(card)
      }
      card.dataset.place = step
      keep.add(card)
    }
    for (const card of [...rope.children]) if (!keep.has(card)) card.remove()
    name.textContent = picture.title
    info.textContent = (picture.date?.replaceAll('-','.') || '游戏相册')+'　·　'+(at+1)+' / '+list.length+'　·　'+(hand?'松开做明信片':'回车做明信片')
    if (first) {
      room.dataset.sorting = ''
      line.hidden = false
      layout()
      anchor()
      cue('card',.19,-.09)
    } else cue('flap',.15,0,0,.97+at%5*.045)
  }
  function pick(x) {
    if (!hand || blocked()) return finish()
    const units = (x-hand.x)/hand.stride
    if (Math.abs(units-hand.turn)>.58) hand.turn=Math.round(units)
    show(hand.list, hand.start+hand.turn+hand.extra)
    const direction = x<18 ? -1 : x>innerWidth-18 ? 1 : 0
    if (direction===hand.edge) return
    hand.edge = direction
    clearTimeout(coast)
    function again() {
      if (!hand || !hand.edge || blocked()) return
      hand.extra += hand.edge
      show(hand.list, hand.start+hand.turn+hand.extra)
      coast = setTimeout(again,285)
    }
    if (direction) coast = setTimeout(again,500)
  }
  function finish(accept=false) {
    if (!hand && !chosen) return
    const held = hand, print = chosen?.picture
    hand = chosen = null
    clearTimeout(coast)
    if (held) {
      clearTimeout(held.hold)
      suppress = !accept || !!print
      if (boat.hasPointerCapture(held.id)) boat.releasePointerCapture(held.id)
      if (print && !held.touch) friend?.carry(false)
    }
    line.hidden = true
    delete line.dataset.shot
    delete room.dataset.sorting
    rope.replaceChildren()
    anchor()
    if (accept && print) post(print)
  }
  const cancel = () => finish()
  const tap = () => {
    if (chosen) return finish(true)
    const list = photos(library())
    post(list[preferred(list)] || wallStill() || takePicture())
  }
  boat.onpointerenter = e=>{ if (e.pointerType!=='touch') { hover=true; anchor() } }
  boat.onpointerleave = ()=>{ hover=false; anchor() }
  boat.onfocus = anchor
  boat.onblur = ()=>{ if (!hand) cancel(); anchor() }
  boat.onpointerdown = e=>{
    if (!e.isPrimary || e.button || e.altKey || e.ctrlKey || e.metaKey || blocked()) return
    const list = chosen?.list || photos(library())
    const start = chosen?.at ?? preferred(list)
    suppress = false
    const touch = e.pointerType==='touch'
    hand = {id:e.pointerId,x:e.clientX,y:e.clientY,touch,list,start,turn:0,extra:0,edge:0,
      stride:Math.max(22,Math.min(53,innerWidth/21))}
    boat.setPointerCapture(hand.id)
    anchor()
    hand.hold = setTimeout(()=>pick(e.clientX),305)
  }
  boat.onpointermove = e=>{
    if (hand?.id!==e.pointerId || (!chosen && Math.hypot(e.clientX-hand.x,e.clientY-hand.y)<(hand.touch?10:5))) return
    clearTimeout(hand.hold)
    pick(e.clientX)
  }
  boat.onpointerup = e=>{
    if (hand?.id!==e.pointerId) return
    // Preserve the last visible selection, even when the OS rounds the
    // final finger position across the nearest detent on release.
    finish(!blocked())
  }
  boat.addEventListener('click',e=>{
    if (blocked() || (suppress && e.detail)) {e.preventDefault();e.stopImmediatePropagation();return}
    tap()
  },true)
  boat.addEventListener('touchend',e=>{ if (suppress && e.cancelable) e.preventDefault() },{passive:false})
  tapActions(boat,'.mail-boat')
  boat.oncontextmenu = e=>{ if (hand?.touch) e.preventDefault() }
  for (const event of ['pointercancel','lostpointercapture'])
    boat.addEventListener(event,e=>{ if (hand?.id===e.pointerId) cancel() })
  boat.onkeydown = e=>{
    if (blocked() || e.ctrlKey || e.metaKey || e.altKey || hand || !['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    const list = chosen?.list || photos(library())
    show(list,(chosen?.at ?? preferred(list)) + (e.key==='ArrowLeft'?-1:1))
  }
  document.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.target.closest('input,select,textarea,[contenteditable]')) return
    if (e.key==='Escape' && (hand || chosen)) {
      e.preventDefault()
      cancel()
    } else if (!e.repeat && !hand && !blocked() && e.key.toLowerCase()==='m') {
      e.preventDefault()
      if (chosen) return finish(true)
      const frame = takePicture()
      if (frame) post(frame)
      else tap()
    } else if (chosen && !['Enter',' ','ArrowLeft','ArrowRight'].includes(e.key)) cancel()
  })
  document.addEventListener('pointerdown',e=>{ if (!boat.contains(e.target) || !e.isPrimary) cancel() },true)
  for (const event of ['resize','blur','popstate','hashchange','pagehide']) window.addEventListener(event,cancel)
  document.addEventListener('visibilitychange',cancel)
  const change = new MutationObserver(()=>{
    if (blocked()) cancel()
    anchor()
  })
  change.observe(room,{attributeFilter:['data-picking','data-theater','data-shelf-out','inert','data-departing']})
  change.observe(root,{attributeFilter:['data-exploring','data-writing','data-rain']})
  change.observe(boat,{attributeFilter:['data-pointed']})
  for (const dialog of document.querySelectorAll('dialog')) change.observe(dialog,{attributeFilter:['open']})
}
