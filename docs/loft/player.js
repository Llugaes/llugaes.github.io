import { clips, contactPoint, impactFrame, tumble } from './tabby.js?v=15'
import { fetchPose, frameAt, renderPose, liveModel, continuous } from './sprites.js?v=15'

const root = document.documentElement
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const systemZones =
  'dialog,[role="dialog"],.review-copy,.bench-field,.case-stage,.viewer,input,select,textarea,[contenteditable="true"],video,iframe,[data-native-cursor]'
const links = 'a[href],button:not([disabled]),summary,[role="button"]'
const clicks = ['left', 'both', 'right']
const warm = ['idle', 'left', 'right', 'both', 'walk', 'run', 'roll']
const pointerBox = 296
const eighth = Math.PI / 4
const angleDistance = (target, now) => {
  const delta = target - now
  // A reversal retraces the arc through the front instead of adding half a spin.
  return Math.abs(delta) <= 4 ? delta : delta - Math.sign(delta) * 8
}
const wrapHeading = (heading) => angleDistance(heading, 0)
const gaits = ['walk', 'run', 'push']
const pawViews = [-2, -1, 1, 2]
const pounceViews = [-1, 1]

export function playmate(canvas, button, voice = () => {}) {
  const pixel = canvas.getContext('2d')
  if (!pixel) return
  const fine = matchMedia('(any-pointer: fine)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const contrast = matchMedia('(forced-colors: active)')
  let enabled = true,
    suspended = false,
    keyboard = false,
    active = false,
    ready = false,
    reduceMode = reduced.matches
  let starting = false,
    retry = 0,
    retries = 0,
    waitForPage = false,
    face = 0
  const inDrawing = (e) =>
    !!e.target.closest?.('.vista,.scene') && !e.target.closest?.('a,button,img,video,summary')
  let x = 0,
    y = 0,
    speed = 0,
    since = 0,
    clock = 0,
    lastMove = 0,
    previous = 0,
    raf = 0
  let task = '',
    actionId = 0,
    start = 0,
    shown = '',
    hot = false,
    carrying = false
  let lastX = 0,
    lastY = 0,
    aimX = 0,
    aimY = 0,
    turnX = 0,
    turnY = 0,
    sign = 0,
    flips = 0,
    changed = 0
  let destX = 0,
    destY = 0,
    size = 0,
    painted = '',
    pendingWake = 0,
    rising = false
  let heading = -2,
    desired = -2,
    walkCycle = 0,
    travel = 0,
    carryStep = 0,
    rollHeading = 0,
    rolling
  let anchoredUntil = 0, movingSince = 0, strikeX = 0, strikeY = 0
  let sounded = -1, turnSound = -1, stepSound = -1
  function contactSound() {
    if (sounded === actionId || !clicks.includes(task) || !ready) return
    sounded = actionId
    voice(task, strikeX)
  }
  function resetGesture(px, py) {
    turnX = aimX = px
    turnY = aimY = py
    sign = flips = 0
  }
  const poseState = {}
  const allowed = () => !contrast.matches && fine.matches
  const show = () => enabled && allowed() && !suspended && !document.hidden
  function clear() {
    if (raf) cancelAnimationFrame(raf)
    raf = previous = lastMove = speed = sign = flips = 0
    anchoredUntil = movingSince = 0
    carrying = active = hot = false
    travel = carryStep = walkCycle = 0
    poseState.last = poseState.start = poseState.kind = null
    rolling = null
    task = shown = painted = ''
    waitForPage = false
    canvas.hidden = true
    root.removeAttribute('data-player')
  }
  async function firstTouch() {
    if ((await liveModel) && continuous()) return true
    if (await fetchPose('first')) return true
    // A mirror can temporarily be missing the new atlas. Preserve the system
    // cursor until every mouse button works with the individual files.
    if (!show()) return false
    return (await Promise.all(warm.map(fetchPose))).every(Boolean)
  }
  function change() {
    if (button) {
      button.hidden = !allowed()
      const label = enabled ? '切换到普通鼠标' : '切换到蛋白鼠标'
      button.title = label
      button.setAttribute('aria-label', label)
      button.setAttribute('aria-pressed', String(enabled))
    }
    if (!show()) return clear()
    if (!ready && !starting && !retry) {
      starting = true
      firstTouch().then((sheet) => {
        starting = false
        if (ready || !show()) return
        if (!sheet) {
          const delay = Math.min(60000, 2500 * 2 ** Math.min(5, retries++))
          retry = setTimeout(() => {
            retry = 0
            if (show() && active) change()
          }, delay)
          return
        }
        ready = true
        if (active) tick()
        if (!continuous()) for (const clip of warm) fetchPose(clip)
      })
    }
  }
  const memory = new Map()
  function preference(key) {
    if (memory.has(key)) return memory.get(key)
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  }
  function restore() {
    reduceMode = reduced.matches
    const standard = preference('loft-player') !== 'off'
    const choice = preference('loft-player-reduced')
    // A deliberate cursor choice always wins over the room's default.
    enabled = !reduceMode
      ? standard
      : choice !== null
        ? choice === 'on'
        : standard && root.hasAttribute('data-motion-opt-in')
    change()
  }
  function tick() {
    if (ready && active && show() && !raf) raf = requestAnimationFrame(frame)
  }
  const cursorSize = () => innerWidth < 800 ? 131 : 171
  function pawFacing(name, direction) {
    const target = cursorSize()
    const pad = target * 0.335
    const side = Math.abs(heading) > 0.02 && Math.abs(heading) < 3.98
      ? Math.sign(heading)
      : x < innerWidth / 2 ? -1 : 1
    const views = name === 'both' ? pounceViews : pawViews
    let best = Infinity
    let selected = side
    for (const view of views) {
      const body = name === 'push' ? x : x - target * contactPoint(name, view)[0]
      const overflow = name === 'push' ? 0 : Math.max(0, pad - body, body + pad - innerWidth)
      const cost = Math.abs(angleDistance(view, direction)) + overflow / (target * 0.12)
      if (cost < best || (cost === best && Math.sign(view) === side)) {
        best = cost
        selected = view
      }
    }
    return selected
  }
  function action(name) {
    if (clicks.includes(name)) {
      // During a burst it is the target that moves. The leading paw stays
      // on the same side, even if an edge forces the body away from the toe.
      const now = performance.now()
      if (now > anchoredUntil) face = pawFacing(name, desired)
      else if (name === 'both') face = Math.sign(face)
      desired = face
      anchoredUntil = now + 520
      movingSince = 0
      strikeX = x
      strikeY = y
      resetGesture(x, y)
      speed = 0
      // A faster click than the wind-up redirects this swat; restarting it
      // here would keep the paw in the air indefinitely.
      if (task === name && frameAt(task, clock - start) < impactFrame[task]) return false
    } else {
      anchoredUntil = 0
    }
    task = name
    actionId++
    turnSound = -1
    rising = false
    if (name === 'roll' || name === 'call') {
      lastMove = performance.now()
      speed = 0
    }
    start = clock
    painted = ''
    tick()
    return true
  }
  function respond(name) {
    if (!action(name) || !raf || !ready) return
    // Start on the actual input event, even if a slow frame preceded it.
    cancelAnimationFrame(raf)
    previous = 0
    frame(performance.now())
  }
  function notice(e) {
    if (reduceMode !== reduced.matches) restore()
    if (
      !show() ||
      e.pointerType !== 'mouse' ||
      e.target.closest?.(systemZones) ||
      document.querySelector('dialog[open]')
    ) {
      if (active) clear()
      return false
    }
    if (!active) {
      const style = getComputedStyle(canvas)
      if (style.position !== 'fixed' || style.pointerEvents !== 'none') return false
      const ratio = Math.min(2, devicePixelRatio || 1)
      canvas.width = canvas.height = Math.round(pointerBox * ratio)
      pixel.imageSmoothingQuality = 'high'
      clock = start = since = 0
      lastX = aimX = turnX = x = e.clientX
      lastY = aimY = turnY = y = e.clientY
      heading = desired = x < innerWidth / 2 ? -2 : 2
      active = true
      size = 0
      if (!ready) change()
      else fetchPose('sit')
    }
    hot = !!e.target.closest?.(links)
    return true
  }
  function move(e) {
    // A released pointer capture can synthesize pointerover at the exact
    // same coordinates after Escape. Wait for actual mouse input.
    if (keyboard && e.type === 'pointerover') return
    if (e.pointerType === 'mouse') keyboard = false
    if (!notice(e)) return
    waitForPage = false
    const now = performance.now(),
      dt = clamp(now - lastMove, 7, 67)
    const dx = e.clientX - lastX,
      dy = e.clientY - lastY,
      d = Math.hypot(dx, dy)
    if (lastMove && d >= 0.75) {
      if (now - lastMove < 166) travel += Math.min(d, 51)
      if (shown === 'sleep' || shown === 'lie') action('wake')
      else if (task === 'wake') rising = true
      const fast = d / dt
      speed = clamp(speed * 0.38 + fast * 0.62, 0, 4)
      let anchored = now <= anchoredUntil && !carrying
      if (anchored) {
        if (!movingSince || now - lastMove > 85) movingSince = now
        const distance = Math.hypot(e.clientX - strikeX, e.clientY - strikeY)
        const held = e.buttons && e.type !== 'pointerdown'
        // A sustained drag or stride can take over before the click window ends.
        if (distance > (held ? 30 : 82) && now - movingSince >= (held ? 70 : 175)) {
          anchoredUntil = 0
          anchored = false
          if (clicks.includes(task)) task = ''
        } else resetGesture(e.clientX, e.clientY)
      }
      const ax = e.clientX - aimX,
        ay = e.clientY - aimY
      const reversing = ax * Math.sin(desired * eighth) + ay * Math.cos(desired * eighth) < 0
      if (Math.hypot(ax, ay) >= (reversing ? 16 : 6)) {
        desired = Math.atan2(ax, ay) / eighth
        aimX = e.clientX
        aimY = e.clientY
      }
      lastX = e.clientX
      lastY = e.clientY
      const vx = e.clientX - turnX,
        vy = e.clientY - turnY
      const delta = Math.abs(vx) > Math.abs(vy) ? vx : vy
      if (!anchored && Math.abs(delta) > 33) {
        if (clock - changed > 0.298) flips = 0
        if (sign && sign !== Math.sign(delta) && !e.buttons && speed > 0.48) {
          flips++
          if (flips === 1) fetchPose('purr')
          if (flips === 3) fetchPose('dizzy')
          if (flips >= 6 && task !== 'dizzy') {
            action('dizzy')
            flips = 0
          } else if (flips === 3 && !task) action('purr')
        }
        sign = Math.sign(delta)
        changed = clock
        turnX = e.clientX
        turnY = e.clientY
      }
      if (!anchored && clicks.includes(task) && d > 4 && frameAt(task, clock - start) > impactFrame[task]) task = ''
    }
    x = e.clientX
    y = e.clientY
    lastMove = now
    canvas.style.transform = 'translate3d(' + (x - pointerBox / 2) + 'px,' + (y - pointerBox / 2) + 'px,0)'
    tick()
  }

  function frame(now) {
    raf = 0
    if (!active || !show()) return clear()
    const dt = previous ? clamp((now - previous) / 1000, 0, 0.11) : 0
    previous = Math.max(previous, now)
    clock += dt
    const idle = Math.max(0, (now - lastMove) / 1000)
    const motion = idle < 0.114 && speed > 0.006
    // A small nudge plays the full stretch. On continued movement, finish
    // lifting the head before the first stride, instead of cutting from sleep.
    if (task === 'wake' && rising && motion) {
      start -= dt * 2.5
      if (clock - start >= 1.18) task = ''
    }
    const roll = task === 'roll' ? rolling.step(dt) : null
    if (roll?.done || (task && !roll && clock - start >= clips[task][1])) task = ''
    if (idle > 0.082) speed *= Math.exp(-dt * 23)
    let next = carrying ? 'push' : task
    if (!next) {
      if (waitForPage) next = 'load'
      else if (motion) next = speed > (shown === 'run' ? 0.495 : 0.74) ? 'run' : 'walk'
      else if (idle > 19.1) next = 'sleep'
      else if (idle > 17) next = 'lie'
      else if (idle > 10.9 && idle < 13.7) next = 'stretch'
      else if (idle > 6.6 && idle < 7.7) next = 'call'
      else if (idle > 2.25 && idle < 10.9) next = 'sit'
      else next = 'idle'
    }
    if (next !== shown) {
      if (['sleep', 'lie'].includes(next)) fetchPose('wake')
      if (next === 'sit') fetchPose('call')
      if (next === 'call') fetchPose('stretch')
      if (next === 'stretch') fetchPose('lie')
      if (next === 'lie') fetchPose('sleep')
      if (next === 'walk' || next === 'run') fetchPose('push')
      if (!gaits.includes(shown) && gaits.includes(next)) walkCycle = stepSound = 0
      if (next === 'call' || next === 'purr') voice(next, x)
      since = task && !carrying ? start : clock
      shown = next
    }
    let duration = clock - since
    if (task && !carrying) duration = clock - start
    if (!task || carrying) duration %= clips[next][1]
    if (next === 'roll') duration = roll.at * clips.roll[1]
    if (gaits.includes(next)) {
      // Stride length follows distance. Cap the cadence on a fast flick,
      // and use fractional phases for slow, sub-pixel movement.
      const run = next === 'run'
      const span = (size || 165) * (run ? 0.94 : 0.31)
      const step = Math.min(travel / span, dt * (run ? 3.14 : 2.21))
      carryStep += (step - carryStep) * (1 - Math.exp(-dt * 38))
      walkCycle = (walkCycle + carryStep) % 1
      duration = walkCycle * clips[next][1]
    } else carryStep = 0
    travel = 0
    // A slow render can jump over the paw's contact pose. Show it for this
    // draw so the toe and its sound land together, without slowing the clip.
    const contact = impactFrame[next]
    if (contact && frameAt(next, duration) > contact && frameAt(next, duration - dt) < contact) {
      duration = (clips[next][1] * contact) / (clips[next][2] - 1)
    }
    const index = frameAt(next, duration)
    // The toe lands at the physical event coordinate. The canvas transform
    // tracks raw pointer events while the torso is free to turn around it.
    const target = cursorSize()
    const rate = 1 - Math.exp(-dt * 25)
    const hit = clicks.includes(next)
    let goal = desired
    if (hit) goal = face
    else if (carrying) goal = pawFacing('push', desired)
    else if (next === 'roll') goal = rollHeading
    else if (!motion && idle > 1.18 && Math.abs(desired) > 1) {
      const side = desired === 4 || desired === -4 ? Math.sign(heading) : Math.sign(desired)
      goal = side * Math.max(1, Math.abs(desired) - 1 - Math.floor((idle - 1.18) / 0.086))
    }
    const turn = angleDistance(goal, heading)
    const turnRate = hit ? 41 : motion ? 26 : 17
    const step = turn * (1 - Math.exp(-dt * turnRate))
    heading = wrapHeading(heading + clamp(step, -18 * dt, 18 * dt))
    const vector = continuous()
    const compass = Math.round(heading)
    const look = hit ? face : carrying ? goal : compass === -4 ? 4 : compass
    const view = vector ? heading : look
    const angle = view * eighth
    const reach = carrying ? 0.309 : next === 'roll' ? 0.247 : 0.321
    const at = duration / clips[next][1]
    const impact = hit && index === impactFrame[next]
    const aim = hit
      ? contactPoint(next, view, vector && impact ? at : undefined, vector)
      : [reach * Math.sin(angle), 0.206 + 0.079 * Math.cos(angle)]
    const initialSize = !size
    size = initialSize ? target : size + (target - size) * rate
    const bodyX = -size * aim[0],
      bodyY = -size * aim[1]
    const pad = size * 0.335
    const cx = clamp(bodyX, pad - x, innerWidth - pad - x)
    // Ease underneath the top navigation across its full width, including
    // gaps between links. A change in hit testing must never move the cat.
    const below = carrying === 'rail' ? 1 : clamp((112 - y) / 53, 0, 1)
    const cy = clamp(bodyY + (target * 0.419 - bodyY) * below, pad - y, innerHeight - pad - y)
    if (initialSize) {
      destX = cx
      destY = cy
    } else {
      const lean = hit ? (index >= impactFrame[next] ? 1 : Math.max(rate, 0.47)) : rate
      destX += (cx - destX) * lean
      destY += (cy - destY) * lean
    }
    const stamp = [
      next,
      index,
      look,
      vector ? Math.floor(duration * (next === 'idle' || next === 'sleep' ? 36 : 240)) : 0,
      Math.round(view * 200),
      Math.round(size),
      Math.round(destX * 2),
      Math.round(destY * 2),
      hot,
    ].join(',')
    if (stamp !== painted) {
      // Re-establish the input coordinate system even if the fallback was
      // selected after a failed first vector draw.
      const unit = canvas.width / pointerBox
      pixel.setTransform(unit, 0, 0, unit, canvas.width / 2, canvas.height / 2)
      pixel.clearRect(-pointerBox / 2, -pointerBox / 2, pointerBox, pointerBox)
      pixel.save()
      pixel.translate(destX, destY)
      const complete = renderPose(pixel, next, index, view, size, false, {
        at,
        periodic: true,
        windup: roll?.windup,
        remaining: roll?.remaining,
        state: poseState,
        elapsed: task && !carrying ? clock - start : clock - since,
        actionId: task && !carrying ? actionId : null,
      })
      const visible = complete || renderPose(pixel, 'idle', 0, look, size)
      pixel.restore()
      if (!visible) {
        // Only hide the system pointer after a replacement is painted.
        root.removeAttribute('data-player')
        canvas.hidden = true
        ready = false
        painted = ''
        change()
        return
      }
      if (complete) painted = stamp
      else {
        painted = ''
        if (task && !pendingWake) {
          pendingWake = 1
          const key = task
          fetchPose(key).then((img) => {
            if (img && task === key) start = clock
            pendingWake = 0
          })
        }
      }
      // A tiny four-point glint marks the target only on real controls.
      if (carrying === 'rail' || hot && !carrying && (!hit || cy !== bodyY || cx !== bodyX)) {
        pixel.save()
        pixel.beginPath()
        for (let k = 0; k < 8; k++) {
          const r = k % 2 ? 1.79 : 4.75
          pixel.lineTo(r * Math.sin((k * Math.PI) / 4), r * Math.cos((k * Math.PI) / 4))
        }
        pixel.closePath()
        pixel.strokeStyle = '#301e32'
        pixel.lineWidth = 2.2
        pixel.stroke()
        pixel.fillStyle = '#ffdb7c'
        pixel.fill()
        pixel.restore()
      }
      if (hit && index >= impactFrame[next] - 1) {
        const q = clamp(
          (duration - ((impactFrame[next] - 1) * clips[next][1]) / clips[next][2]) / 0.194,
          0,
          1
        )
        pixel.save()
        pixel.globalAlpha = Math.sin(Math.PI * q)
        pixel.lineCap = 'round'
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI * 0.35 + i * 1.01 + (look < 0 ? Math.PI : 0)
          pixel.beginPath()
          pixel.moveTo(Math.cos(a) * (2 + q * 8), Math.sin(a) * (2 + q * 8))
          pixel.lineTo(Math.cos(a) * (7 + q * 12), Math.sin(a) * (7 + q * 12))
          pixel.strokeStyle = '#392c3c'
          pixel.lineWidth = 3.8
          pixel.stroke()
          pixel.strokeStyle = '#fff4c9'
          pixel.lineWidth = 2
          pixel.stroke()
        }
        pixel.restore()
      }
      canvas.dataset.action = complete ? next : 'idle'
      canvas.dataset.facing = String(Math.round(look))
      canvas.dataset.frame = String(complete ? index : 0)
      // The painted pose owns the sound, including clicks on furniture.
      // One wheel gesture can carry the cat through several full turns.
      if (complete && impact) contactSound()
      if (complete && next === 'roll' && Math.floor(roll.windup) !== turnSound) {
        turnSound = Math.floor(roll.windup)
        voice('roll', x)
      }
      if (complete && (next === 'walk' || next === 'run') && Math.floor(walkCycle * 2) !== stepSound) {
        stepSound = Math.floor(walkCycle * 2)
        voice(next, x)
      }
      if (canvas.hidden) {
        canvas.hidden = false
        root.dataset.player = 'active'
      }
    }
    tick()
  }
  document.addEventListener('pointermove', move, { passive: true, capture: true })
  document.addEventListener(
    'pointerover',
    (e) => {
      if (!active && e.pointerType === 'mouse') move(e)
    },
    { capture: true, passive: true }
  )
  document.addEventListener(
    'pointerdown',
    (e) => {
      move(e)
      if (!active || e.pointerType !== 'mouse') return
      if (clicks[e.button]) respond(clicks[e.button])
      if (ready && e.button === 1 && !hot && inDrawing(e)) e.preventDefault()
    },
    { capture: true }
  )
  document.addEventListener('contextmenu', (e) => {
    if (
      ready &&
      active &&
      !hot &&
      inDrawing(e) &&
      task === 'right' &&
      !e.shiftKey &&
      !getSelection()?.toString()
    )
      e.preventDefault()
  })
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]')
    if (
      !active ||
      !link ||
      e.defaultPrevented ||
      e.button ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.metaKey ||
      link.hasAttribute('download') ||
      link.target
    )
      return
    if (link.origin === location.origin && link.pathname !== location.pathname) waitForPage = true
  })
  window.addEventListener(
    'wheel',
    (e) => {
      if (!active || e.defaultPrevented || e.ctrlKey || carrying || !e.deltaY || e.target.closest?.(systemZones)) return
      if (task === 'roll') {
        rolling.input(e.deltaY)
        if (!continuous()) fetchPose('roll-loop')
        lastMove = performance.now()
        return
      }
      rolling = tumble(e.deltaY)
      rollHeading = heading
      respond('roll')
    },
    { passive: true }
  )
  window.addEventListener(
    'scroll',
    () => {
      if (!active) return
      const el = document.elementFromPoint(x, y)
      if (el?.closest(systemZones)) return clear()
      hot = !!el?.closest(links)
    },
    { passive: true }
  )
  for (const ev of ['blur', 'pagehide', 'resize', 'pointercancel', 'dragstart'])
    window.addEventListener(ev, clear)
  document.addEventListener('visibilitychange', change)
  window.addEventListener('pageshow', restore)
  root.addEventListener('pointerleave', clear)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' || e.key === 'Escape') {
      keyboard = true
      clear()
    }
    if (active && !e.repeat && ['AudioVolumeUp', 'AudioVolumeDown', 'AudioVolumeMute'].includes(e.key))
      action('call')
  })
  // Opening a native dialog or entering a full-size viewer is immediate,
  // even if the user has not moved the mouse since the activating click.
  new MutationObserver(() => {
    if (active && document.querySelector('dialog[open]')) {
      // Native dialogs remove the pointer before the wind-up can finish.
      if (hot && !carrying) contactSound()
      clear()
    }
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] })
  for (const query of [fine, contrast]) query.addEventListener('change', change)
  reduced.addEventListener('change', restore)
  new MutationObserver(restore).observe(root, { attributes: true, attributeFilter: ['data-motion-opt-in'] })
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === 'loft-player' || e.key === 'loft-player-reduced') restore()
  })
  button?.addEventListener('click', (e) => {
    enabled = !enabled
    const key = reduced.matches ? 'loft-player-reduced' : 'loft-player'
    const value = enabled ? 'on' : 'off'
    try {
      localStorage.setItem(key, value)
      memory.delete(key)
    } catch {
      memory.set(key, value)
    }
    change()
    if (enabled && e.detail && e.pointerType === 'mouse') move(e)
  })
  restore()
  // The target may have changed since the first paint. Never replay a click.
  const point = window.takeLoftPointer?.()
  if (point && show()) {
    const target = document.elementFromPoint(point.clientX, point.clientY)
    if (target) move({ ...point, pointerType: 'mouse', target })
  }
  return {
    carry(value) {
      carrying = value
      anchoredUntil = 0
      if (!value) task = ''
      tick()
    },
    suspend(value) {
      suspended = value
      change()
    },
  }
}
