import { photographs, reelAt, slideIndex, winding } from './filmstrip.js?v=31'
import { hang, library, hideTag, presented, station, showTag } from './furniture.js?v=38'
import { loadingLibrary, journalForGame } from './welcome.js?v=14'
import { cue } from './sound.js?v=38'
import { number, photoLink } from './collection.js?v=31'
import { tapActions } from './tap.js?v=22'

// Place a real print over the projector gate. The transport underneath is
// held by the same temporary visibility gate as a hand on the video dial.
export function slides(room, view, face, tv, deck, changed) {
  const root = document.documentElement
  const controls = room.querySelector('.slide-controls')
  const auto = controls.querySelector('[data-slide-auto]')
  const status = controls.querySelector('[role=status]')
  const strip = document.createElement('div')
  strip.className = 'slide-reel'
  strip.innerHTML = '<header><b></b><time></time></header><section></section>' +
    '<footer><u></u><em></em><u></u><s></s></footer>'
  deck.append(strip)
  const frames = strip.querySelector('section')
  const legend = strip.querySelector('em')
  const progress = strip.querySelector('s')
  const gate = document.createElement('div')
  gate.className = 'slide-gate'
  gate.setAttribute('aria-hidden','true')
  view.append(gate)
  const motion = () => root.dataset.motion === 'on'
  let photos = [], index = -1, timer, playing = false, pending = '', wheelAt = -Infinity
  let savedId, savedStation, request, last, hand, meter, skipClick = false
  // Firefox can keep an undecodable HTTP 200 in its in-memory image cache.
  // Only bypass a failed URL on an explicit retry, and reuse it on the reel.
  const repaired = new Map()
  const source = shot => repaired.get(shot.url) || shot.url
  const active = () => index >= 0
  const ready = () => !!gate.dataset.ready && gate.dataset.ready === room.dataset.slide
  const blocked = () => document.hidden || room.inert || room.matches('[data-picking],[data-shelf-out]') ||
    !!document.querySelector('dialog[open]') || root.hasAttribute('data-exploring') || face.hidden
  function schedule() {
    clearTimeout(timer)
    meter?.cancel()
    if (!playing || !ready() || hand || blocked()) return
    meter = progress.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],6200)
    timer = setTimeout(() => {
      if (playing && ready() && !blocked()) advance(1, true)
    }, 6200)
  }
  function playback(on) {
    playing = on && motion() && photos.length > 1
    auto.setAttribute('aria-pressed', String(playing))
    legend.textContent = !motion() || photos.length === 1 ? '挂到墙上' : playing ? 'Ⅱ  暂停' : '▶  连放'
    auto.setAttribute('aria-label', !motion() || photos.length === 1 ? '把这张挂到墙上' : '自动换片')
    strip.toggleAttribute('data-playing', playing)
    schedule()
  }
  function pin() {
    const shot = photos[index]
    if (!ready() || !shot || !hang(shot.gameId,shot.id)) return
    playback(false)
    view.dispatchEvent(new Event('loft:hang'))
    status.textContent = '已挂到墙上，' + shot.title
  }
  function paint(direction) {
    const shot = photos[index]
    const id = shot.id
    room.dataset.slide = id
    face.href = photoLink(id)
    face.removeAttribute('data-recording')
    tv.inert = true
    controls.hidden = false
    const count = number(index+1) + ' / ' + number(photos.length)
    const date = shot.date.replaceAll('-','.')
    const name = [shot.title, date, count].join('　')
    face.setAttribute('aria-label', name+'，点开相册，左右换图，按 P 挂画')
    status.textContent = name
    strip.querySelector('b').textContent = shot.title
    strip.querySelector('time').textContent = date
    frames.replaceChildren(...reelAt(photos,index).map((item,n) => {
      const node = document.createElement('div')
      if (n===1 || !navigator.connection?.saveData) {
        const photo = new Image()
        photo.alt = ''
        photo.src = source(item)
        photo.onerror = () => photo.remove()
        node.append(photo)
      }
      if (n===1) {
        const tag = document.createElement('small')
        tag.textContent = count
        node.append(tag)
      }
      return node
    }))
    if (direction && motion() && !hand) {
      frames.animate([{ translate:direction*22+'% 0' },{translate:'0 0'}],
        {duration:345,easing:'cubic-bezier(.18,.82,.23,1)'})
    }
    for (const b of controls.querySelectorAll('[data-slide-step]')) b.disabled = photos.length < 2
    playback(playing)
    if (ready() && last === shot.url) return
    delete gate.dataset.ready
    delete gate.dataset.failed
    face.setAttribute('aria-busy','true')
    clearTimeout(timer)
    const img = request = new Image()
    img.alt = ''
    img.decoding = 'async'
    const note = document.createElement('span')
    note.textContent = '正在装片…'
    // Leave the old print in the gate until the next one has pixels. A slow
    // request cannot be pinned as the new photo or win a later selection.
    const previous = gate.querySelector('img')
    if (previous) gate.replaceChildren(previous,note)
    else gate.replaceChildren(note)
    img.onerror = () => {
      if (request !== img) return
      playback(false)
      gate.dataset.failed = id
      face.removeAttribute('aria-busy')
      status.textContent = note.textContent = '这张没装好，点幕布重试或左右换一张'
      face.setAttribute('aria-label', name+'，'+note.textContent)
      gate.replaceChildren(note)
      view.dispatchEvent(new Event('loft:slide-light'))
    }
    img.onload = () => {
      if (request !== img || !active()) return
      gate.replaceChildren(img)
      last = shot.url
      gate.dataset.ready = id
      face.removeAttribute('aria-busy')
      view.dispatchEvent(new Event('loft:slide-light'))
      if (direction && motion() && !hand) img.animate([
        {opacity:.26,translate:direction*8+'% 0'}, {opacity:1,translate:'0 0'}
      ], {duration:315,easing:'cubic-bezier(.16,.79,.28,1)'})
      schedule()
    }
    img.src = source(shot)
    if (direction && motion() && !hand) {
      cue('plastic',.21,-.39,0,direction>0?1.15:.97)
      cue('key',.14,.04,.085,1.12)
    }
  }
  function advance(direction, automatic = false) {
    if (!active() || hand || photos.length < 2 || room.hasAttribute('data-picking')) return
    if (!automatic) playback(false)
    index = (index + direction + photos.length) % photos.length
    paint(direction)
  }
  function stop() {
    if (!active() && !pending) return
    release(false)
    pending = ''
    request = null
    index = -1
    photos = []
    playback(false)
    gate.replaceChildren()
    frames.replaceChildren()
    delete gate.dataset.ready
    delete gate.dataset.failed
    face.removeAttribute('aria-busy')
    delete room.dataset.slide
    view.dispatchEvent(new Event('loft:slide-light'))
    controls.hidden = true
    tv.inert = false
    face.href = '#tv'
    hideTag()
    changed(false)
  }
  function select(id, defer = false) {
    const list = photographs(library())
    const pos = slideIndex(list,id)
    if (pos < 0) {
      if (defer && loadingLibrary() && journalForGame()?.mode !== 'live') {
        pending = id
        savedStation = view.hasAttribute('data-looking-up') ? -1 : station()
        return true
      }
      if (pending) {
        stop()
        showTag(room.querySelector('.camera-roll'), '相册里暂时没找到这张，已退回影片')
        setTimeout(hideTag,2600)
      }
      return false
    }
    release(false)
    const refresh = id === room.dataset.slide
    if (!refresh) playback(false)
    pending = ''
    savedId = presented()?.id
    savedStation = station()
    photos = list
    index = pos
    paint(0)
    if (!refresh) changed(true)
    return true
  }
  function wheel(e) {
    if (!active() || e.ctrlKey || e.metaKey || Math.abs(e.deltaY)<4) return
    e.preventDefault()
    if (performance.now()-wheelAt<340) return
    wheelAt = performance.now()
    advance(Math.sign(e.deltaY))
  }
  function wind(e) {
    if (hand?.id !== e.pointerId) return
    const distance = hand.x - e.clientX
    if (!hand.moved) {
      if (Math.abs(distance) <= 10) return
      hand.moved = true
      controls.setAttribute('data-winding','')
      frames.getAnimations().forEach(a => a.cancel())
      playback(false)
    }
    const { count, offset } = winding(hand.width, distance, hand.count)
    if (motion()) frames.style.translate = (offset * 101).toFixed(1)+'px 0'
    if (count === hand.count) return
    const direction = Math.sign(count-hand.count)
    hand.count = count
    cue('key', .14, -.36, 0, direction > 0 ? 1.17 : .99)
    // With Data Saver enabled, only fetch the sheet the visitor settles on.
    if (navigator.connection?.saveData) return
    index = (hand.start + count % photos.length + photos.length) % photos.length
    paint(direction)
  }
  function release(cancel) {
    if (!hand) return
    const {button, id, moved, start, count, wasPlaying, refresh} = hand
    hand = null
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id)
    controls.removeAttribute('data-winding')
    // A new journal can finish loading halfway through a drag. Apply it
    // after this gesture settles so the finger never jumps to a new index.
    if (refresh) queueMicrotask(refreshAlbum)
    if (!moved) return schedule()
    skipClick = true
    const translate = frames.style.translate
    frames.style.removeProperty('translate')
    if (translate && motion()) frames.animate([{translate},{translate:'0 0'}],
      {duration:210,easing:'cubic-bezier(.2,.84,.3,1)'})
    const end = cancel ? start : (start + count % photos.length + photos.length) % photos.length
    if (index !== end) {
      index = end
      paint(0)
    }
    if (cancel) playback(wasPlaying)
    else cue('catch',.16,-.36,0,1.11)
  }
  controls.addEventListener('pointerdown', e => {
    const button = e.target.closest('button')
    if (!button || !active() || hand || !e.isPrimary || e.button || photos.length<2 || blocked()) return
    skipClick = false
    hand = { id:e.pointerId, x:e.clientX, width:controls.clientWidth, button, count:0, start:index, wasPlaying:playing }
    button.setPointerCapture(e.pointerId)
    schedule()
  })
  controls.addEventListener('pointermove',wind)
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    controls.addEventListener(type,e=>{
      if (hand?.id !== e.pointerId) return
      if (type==='pointerup') wind(e)
      release(type!=='pointerup')
    })
  }
  for (const type of ['blur','resize','pagehide']) window.addEventListener(type,()=>release(true))
  face.addEventListener('click', e => {
    if (!active() || ready()) return
    // Nothing on the old sheet should open the next photo mid-load.
    e.preventDefault()
    if (gate.dataset.failed) {
      const url = photos[index].url
      const fresh = new URL(url,document.baseURI)
      fresh.searchParams.set('retry',Date.now().toString(36))
      repaired.set(url,fresh.href)
      paint(0)
    }
  })
  controls.addEventListener('wheel',wheel,{passive:false})
  tapActions(controls,'button')
  controls.addEventListener('click', e => {
    if (skipClick && e.detail) { skipClick = false; return }
    const step = e.target.closest('[data-slide-step]')
    if (step) advance(Number(step.dataset.slideStep))
    else if (e.target === auto) {
      if (!motion() || photos.length < 2) pin()
      else {
        cue('click',.22,-.35)
        playback(!playing)
      }
    }
  })
  document.addEventListener('keydown', e => {
    if (!active() || blocked() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey ||
        e.isComposing || e.target.matches('input,textarea,select,[contenteditable]')) return
    if (hand && e.key==='Escape') release(true)
    else if (hand) return
    else if (['ArrowRight','ArrowLeft'].includes(e.key)) advance(e.key === 'ArrowRight'?1:-1)
    else if (e.key.toLowerCase()==='p' && !e.repeat) pin()
    else return
    e.preventDefault()
  })
  function refreshAlbum() {
    if (hand) hand.refresh = true
    else if (pending) select(pending,true)
    else if (active() && !select(room.dataset.slide)) stop()
  }
  window.addEventListener('loft:library', refreshAlbum)
  window.addEventListener('loft:change', () => {
    // Tuning a station while a shared album is being fetched cancels
    // the pending print, even if it arrives after the new film starts.
    if ((active() || pending) && savedStation !== station()) stop()
    else if (active() && savedId !== presented()?.id) stop()
  })
  view.addEventListener('loft:cartridge', e => { if (e.detail?.insert) stop() })
  document.addEventListener('visibilitychange',()=>{ release(true); schedule() })
  new MutationObserver(() => { if (active()) playback(playing) }).observe(root,{attributeFilter:['data-motion']})
  const hold = new MutationObserver(() => {
    if (!active() && !pending) return
    if (hand && blocked()) release(true)
    if (document.querySelector('dialog[open][data-inside=tv]')) stop()
    else schedule()
  })
  hold.observe(document.body,{subtree:true,attributeFilter:['open','data-inside']})
  hold.observe(room,{attributeFilter:['data-picking','data-shelf-out','inert']})
  hold.observe(root,{attributeFilter:['data-exploring']})
  hold.observe(face,{attributeFilter:['hidden']})
  return {select, advance, stop, wheel, get active() { return active() }, get held() { return active() || !!pending }}
}
