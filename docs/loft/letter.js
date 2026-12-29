import { letterBox, readMist, writeMist, WindowPen, projectInk } from './mist.js?v=20'
import { cue, wipe } from './sound.js?v=20'

// Only the explicit writing surface collects strokes. An ordinary room link
// never includes them. A fragment stays out of the HTTP request and referrer.
export function rainLetter(room, view, active, prepare) {
  const root = document.documentElement
  const moving = () => root.dataset.motion === 'on'
  const incoming = root.hasAttribute('data-rain') ? readMist(location.hash) : []
  if (location.hash.startsWith('#mist=')) {
    try { history.replaceState(history.state, '', location.pathname + location.search) } catch {}
  }
  let pen = new WindowPen(incoming)
  let box, overlay, guide, status, share, preview, undo, reset, link, finger
  let nibX = .5, nibY = .5, writing = false, lastTip
  let position = -.6, playing = !!incoming.length, version = 0
  const editing = () => !!overlay && !overlay.hidden
  const hasNote = () => !!pen.points.length
  const duration = () => (pen.points.at(-1)?.time || 0) / 40
  const label = '点出爪印，按住画线'
  function interrupted() {
    if (editing()) return
    playing = false
    position = Infinity
    pen = new WindowPen()
    delete view.dataset.letter
  }
  function update(message = '') {
    if (!editing()) return
    for (const button of [undo, reset, share, preview]) button.disabled = !hasNote() || !!finger
    preview.textContent = playing ? '停下' : '回放'
    status.textContent = message || (playing ? '正在回放' : hasNote() ? '拿到链接的人能看到这幅画' : label)
    overlay.style.setProperty('--used',pen.used)
  }
  function change() {
    writing = false
    guide.removeAttribute('data-nib')
    delete view.dataset.letter
    overlay.querySelector('input')?.remove()
    version++
    share.textContent = '复制带画链接'
    playing = false
    position = Infinity
  }
  function release() {
    if (!finger) return
    const id = finger.id
    finger = null
    if (overlay.hasPointerCapture(id)) overlay.releasePointerCapture(id)
    update(pen.used >= 1 ? '这扇窗画满了，可以撤销上一笔' : '')
  }
  function finish() {
    if (!editing()) return
    release()
    change()
    overlay.hidden = true
    guide.hidden = true
    root.removeAttribute('data-writing')
    // Let the finished note mist over on the actual window.
    position = duration()
    room.querySelector('[data-explore]')?.focus({ preventScroll: true })
    cue('sheet', .12)
  }
  function locate(event) {
    const rect = guide.getBoundingClientRect()
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height, performance.now()]
  }
  function create() {
    guide = document.createElement('i')
    guide.className = 'mist-pane'
    guide.setAttribute('aria-hidden','true')
    view.append(guide)
    overlay = document.createElement('section')
    overlay.className = 'mist-editor'
    overlay.setAttribute('aria-label','雨窗留画，方向键移动，空格留爪印，按住 Shift 用方向键画线，Esc 返回')
    overlay.tabIndex = -1
    overlay.innerHTML = '<div class="mist-legend"><b>雨窗留画</b><span role="status"></span><i></i></div>' +
      '<div class="map-tools"><button type="button" data-undo>撤销</button><button type="button" data-clear>重画</button>' +
      '<button type="button" data-replay>回放</button><button type="button" data-inklink>复制带画链接</button>' +
      '<button type="button" data-done aria-label="退出留画，回到客厅">×</button></div>'
    status = overlay.querySelector('[role=status]')
    share = overlay.querySelector('[data-inklink]')
    undo = overlay.querySelector('[data-undo]')
    reset = overlay.querySelector('[data-clear]')
    preview = overlay.querySelector('[data-replay]')
    overlay.querySelector('[data-done]').onclick = finish
    undo.onclick = () => { change(); pen.undo(); update(); cue('key',.15) }
    reset.onclick = () => { change(); pen = new WindowPen(); update(); cue('splash',.12) }
    preview.onclick = () => {
      playing = !playing
      position = playing ? -.16 : Infinity
      lastTip = null
      cue('press',.2)
      update()
    }
    share.onclick = async () => {
      const v = ++version
      const href = link() + writeMist(pen.points)
      try {
        await navigator.clipboard.writeText(href)
        if (v !== version) return
        share.textContent = '已复制'
        update('链接里有这幅画和当前客厅')
        cue('stamp',.26)
      } catch {
        if (v !== version) return
        const field = overlay.querySelector('input') || document.createElement('input')
        field.readOnly = true
        field.value = href
        field.setAttribute('aria-label','带雨窗画的客厅链接，可直接复制')
        share.parentElement.append(field)
        field.select()
        update('长按或按 Ctrl + C 复制链接')
      }
    }
    overlay.onpointerdown = (ev) => {
      if (ev.target !== overlay || ev.button || !ev.isPrimary || finger || !active()) return
      const p = locate(ev)
      if (p[0]<0 || p[0]>1 || p[1]<0 || p[1]>1) return update('在窗户的四个角标之间画')
      if (!pen.begin(...p)) return update('这扇窗画满了，可以撤销上一笔')
      change()
      finger = { id: ev.pointerId, last: p }
      overlay.setPointerCapture(ev.pointerId)
      update('松开手就能回放')
    }
    overlay.onpointermove = (ev) => {
      if (finger?.id !== ev.pointerId || !active()) return
      const p = locate(ev)
      if (!pen.full) wipe(Math.hypot(p[0]-finger.last[0],(p[1]-finger.last[1])*.5),p[0])
      finger.last = p
      pen.move(...p)
      overlay.style.setProperty('--used',pen.used)
      if (p[0]<0 || p[0]>1 || p[1]<0 || p[1]>1) release()
    }
    overlay.onpointerup = (ev) => {
      if (finger?.id !== ev.pointerId) return
      pen.move(...locate(ev), true)
      if (pen.points.at(-1)?.kind === 2)
        cue(pen.points.filter(pt => pt.kind === 2).length % 2 ? 'left' : 'right', .16, finger.last[0]-.5)
      release()
    }
    overlay.onpointercancel = overlay.onlostpointercapture = (ev) => {
      if (finger?.id === ev.pointerId) release()
    }
    window.addEventListener('blur', release)
    overlay.onkeydown = (ev) => {
      if (ev.target.matches('input') || finger || !editing()) return
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase()==='z') {
        ev.preventDefault()
        undo.click()
        return
      }
      if (ev.ctrlKey || ev.altKey || ev.metaKey || !active()) return
      const stamp = ev.key === ' ' && ev.target === overlay
      if (!stamp && !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)) return
      ev.preventDefault()
      const oldX = nibX, oldY = nibY, time = performance.now()
      const clamp = v => Math.max(.035, Math.min(.965, v))
      nibX = clamp(nibX + ((ev.key==='ArrowRight') - (ev.key==='ArrowLeft')) * .035)
      nibY = clamp(nibY + ((ev.key==='ArrowDown') - (ev.key==='ArrowUp')) * .07)
      overlay.focus({preventScroll:true})
      if (stamp || ev.shiftKey) {
        const connected = writing && !stamp
        change()
        if (!connected && !pen.begin(oldX, oldY, time)) return update('这扇窗画满了，可以撤销上一笔')
        if (stamp) cue('left', .14, nibX - .5)
        else {
          pen.move(nibX, nibY, time, true)
          writing = true
        }
        update()
      } else {
        writing = false
        if (ev.isTrusted) update('空格留爪印，按住 Shift 用方向键画线')
      }
      guide.setAttribute('data-nib','')
      guide.style.setProperty('--pen-x',nibX*100+'%')
      guide.style.setProperty('--pen-y',nibY*100+'%')
    }
    overlay.onkeyup = (ev) => {
      if (ev.key === 'Shift') writing = false
    }
    room.append(overlay)
    new MutationObserver(() => { if (!moving()) finish() }).observe(root, { attributeFilter:['data-motion'] })
    new MutationObserver(() => { if (document.querySelector('dialog[open]')) finish() })
      .observe(document.body, { subtree:true, attributeFilter:['open'] })
  }
  let frame
  function layout(next) {
    frame = next
    box = letterBox(next.plan)
    if (!editing()) return
    release()
    const [l,t,w,h] = box
    const { x,y,scale } = frame
    const width = view.clientWidth, height = view.clientHeight
    const zoom = Math.min(1.92, room.clientWidth * .85 / (w * scale), room.clientHeight * .6 / (h * scale))
    const dx = (width / 2 - x - (l+w/2) * scale) * zoom
    const dy = room.clientHeight * .48 - view.offsetTop - height / 2 + (height / 2 - y - (t+h/2) * scale) * zoom
    view.style.setProperty('--pane-view','translate('+dx+'px,'+dy+'px) scale('+zoom+')')
    Object.assign(guide.style, { left: (x+l*scale)+'px', top: (y+t*scale)+'px', width: w*scale+'px', height: h*scale+'px' })
  }
  room.addEventListener('loft:write', (event) => {
    if (!active() || !box || !moving()) return
    link = event.detail.roomLink
    prepare()
    if (!overlay) create()
    guide.hidden = overlay.hidden = false
    root.setAttribute('data-writing','')
    layout(frame)
    change()
    update(event.detail.keys ? '空格留爪印，Shift 加方向键画线' : '')
    overlay.focus({preventScroll:true})
    cue('sheet', .15)
  })
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || document.querySelector('dialog[open]') || root.hasAttribute('data-exploring')) return
    if (editing()) {
      event.preventDefault()
      finish()
    } else if (playing) interrupted()
  })
  function sample(dt, wet) {
    if (!hasNote() || !box || (!editing() && position === Infinity)) return null
    const still = !moving()
    const previous = position
    if (!still && wet >= .99 && (playing || !editing())) position += dt
    if (playing && position >= duration() + .28) {
      playing = false
      update()
    }
    const frozen = still || (editing() && !playing)
    const at = frozen ? Infinity : position
    const age = frozen ? 0 : Math.max(0,position-duration()-2.6)
    if (age > 3.6) {
      position = Infinity
      delete view.dataset.letter
      return null
    }
    const state = frozen ? 'still' : at < 0 ? 'waiting' : playing ? 'drawing' : 'drying'
    if (view.dataset.letter !== state) view.dataset.letter = state
    if (at < 0) return null
    const ink = projectInk(pen.points, box, at)
    if (ink.tip && lastTip && ink.tip.at - lastTip.at < .55)
      wipe(Math.hypot(ink.tip.x-lastTip.x, ink.tip.y-lastTip.y)/box[2], (ink.tip.x-box[0])/box[2])
    lastTip = ink.tip
    for (const print of ink.prints) {
      if (print.at > previous && print.at <= at && !frozen)
        cue(print.side<0 ? 'left' : 'right', .14, (print.x - box[0]) / box[2] - .5)
      print.at = -Math.min(1.8, at-print.at) - age
    }
    return { ...ink, age, width: box[2] }
  }
  return { layout, sample, interrupted, editing, still: () => hasNote() && position !== Infinity }
}
