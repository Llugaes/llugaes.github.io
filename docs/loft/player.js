import { kitten } from './kitten.js'
import { actions } from './puppet.js'

const root = document.documentElement
const limit = (x, min, max) => Math.max(min, Math.min(max, x))

export function playmate(canvas, button) {
  const fine = matchMedia('(any-pointer: fine)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const contrast = matchMedia('(forced-colors: active)')
  const pixel = canvas.getContext('2d')
  if (!pixel) return
  let enabled = true,
    active = false,
    raf = 0,
    previous = 0,
    clock = 0,
    lastDraw = 0
  let width = 0,
    height = 0,
    dx = -0.56,
    dy = 1,
    x = 0,
    y = 0,
    last = -1,
    speed = 0
  let task = '',
    since = 0,
    held = false,
    suspended = false,
    special = '',
    over = ''
  let shake = 0,
    ahead = 0,
    sign = 0,
    turnX = 0,
    turnY = 0,
    lastSign = -10
  let offsetX = 37,
    offsetY = 28,
    sideX = 1,
    sideY = 1,
    size = 0.61,
    shown = ''
  const allowed = () =>
    !reduced.matches && !contrast.matches && root.dataset.motion !== 'off' && !document.hidden
  const show = () => enabled && allowed() && !suspended && fine.matches
  const permanent = (value) => {
    try {
      localStorage.setItem('loft-player', value ? 'on' : 'off')
    } catch {}
  }
  const change = () => {
    const base = enabled ? '切换到普通鼠标' : '切换到蛋白鼠标'
    button.hidden = !allowed() || !fine.matches
    button.title = base
    button.setAttribute('aria-label', base)
    button.setAttribute('aria-pressed', String(enabled))
    if (!show()) clear()
  }
  function reset() {
    try {
      enabled = localStorage.getItem('loft-player') !== 'off'
    } catch {}
    change()
  }
  function setTask(key) {
    task = key
    since = clock
    tick()
  }
  function clear() {
    if (raf) cancelAnimationFrame(raf)
    raf = previous = 0
    active = held = false
    last = -1
    over = task = special = ''
    speed = shake = 0
    root.removeAttribute('data-player')
    canvas.hidden = true
  }
  function tick() {
    if (!raf && active && show()) raf = requestAnimationFrame(frame)
  }
  function begin(e) {
    if (
      e.pointerType !== 'mouse' ||
      !show() ||
      e.target.closest?.('input,textarea,select,[contenteditable="true"],dialog')
    ) {
      if (active) clear()
      return false
    }
    if (!active) {
      width = innerWidth
      height = innerHeight
      const ratio = Math.min(devicePixelRatio || 1, 2.5)
      canvas.width = canvas.height = Math.round(228 * ratio)
      pixel.setTransform(
        canvas.width / 228,
        0,
        0,
        canvas.height / 228,
        (114 * canvas.width) / 228,
        (114 * canvas.width) / 228
      )
      clock = lastDraw = 0
      last = -1
      sideX = e.clientX > width - 80 ? -1 : 1
      sideY = e.clientY > height - 80 ? -1 : 1
      offsetX = sideX * 32
      offsetY = sideY * 27
      active = true
    }
    return true
  }
  function notice(target) {
    const el = target?.closest?.('a,button,[data-play],#calendar')
    if (!el) {
      over = ''
      return
    }
    if (el.matches('.photo,[href*="#album"],[data-step]')) over = 'camera'
    else if (el.matches('.post,[href*="#journey"]')) over = 'book'
    else if (el.closest('#calendar')) over = 'calendar'
    else if (el.matches('[data-pet]')) over = 'purr'
    else if (el.matches('[data-lamp],[data-switch-light]')) over = 'lamp'
    else if (el.matches('[data-play]')) over = 'carry'
    else over = 'sit'
  }
  function aim(e) {
    const now = performance.now()
    const delta = Math.max(6, now - last)
    const vx = e.clientX - x,
      vy = e.clientY - y
    const length = Math.hypot(vx, vy)
    if (last >= 0 && length > 0.5) {
      if (shown === 'sleep' || shown === 'lie') setTask('wake')
      speed = Math.min(2, speed * Math.exp(-delta / 36) * 0.36 + (0.72 * length) / delta)
      const blend = length > 11 || delta > 50 ? 1 : 0.56
      dx += (vx / length - dx) * blend
      dy += (vy / length - dy) * blend
      const a =
        Math.abs(e.clientX - turnX) > Math.abs(e.clientY - turnY) ? e.clientX - turnX : e.clientY - turnY
      if (Math.abs(a) > 30) {
        const direction = Math.sign(a)
        if (clock - lastSign > 0.36) shake = 0
        if (sign && sign !== direction && !held && speed > 0.42) {
          shake++
          if (shake >= 6 && task !== 'dizzy') {
            setTask('dizzy')
            shake = 0
          } else if (shake === 3 && task !== 'dizzy') setTask('purr')
        }
        sign = direction
        lastSign = clock
        turnX = e.clientX
        turnY = e.clientY
      }
    } else if (last < 0) {
      turnX = e.clientX
      turnY = e.clientY
      lastSign = -10
      sign = 0
    }
    x = e.clientX
    y = e.clientY
    last = now
    if (x > width - 80) sideX = -1
    else if (x < width - 128) sideX = 1
    if (y > height - 83) sideY = -1
    else if (y < height - 126) sideY = 1
    notice(e.target)
    // The little arrow is exactly at the DOM event coordinate. Only the pet
    // has inertia, so a fast click never activates the previous target.
    canvas.style.transform = 'translate3d(' + (x - 114) + 'px,' + (y - 114) + 'px,0)'
    tick()
  }
  function frame(now) {
    raf = 0
    if (!active || !show()) {
      clear()
      return
    }
    const dt = previous ? Math.min(0.07, (now - previous) * 0.001) : 0
    previous = now
    clock += dt
    const idle = Math.max(0, (now - last) * 0.001)
    if (idle > 0.07) speed *= Math.exp(-dt * 20)
    const dark = root.dataset.light === 'off'
    if (task && !held && clock - since >= actions[task][1]) task = ''
    const walking = idle < 0.119 && speed > 0.026
    let next = special || task
    if (!next) {
      if (walking) next = speed > 0.49 ? 'run' : 'walk'
      else if (idle > (dark ? 4 : 15.6)) next = 'sleep'
      else if (idle > (dark ? 2.45 : 14)) next = 'lie'
      else if (over && over !== 'lamp' && (idle < 2.7 || !['purr', 'carry'].includes(over))) next = over
      else if (idle > 5.85 && idle < 6.95) next = 'call'
      else if (idle > 9.5 && idle < 11.34) next = 'stretch'
      else if (idle > 1.65 || over === 'lamp') next = 'sit'
      else next = 'idle'
    }
    if (next !== shown) {
      shown = next
      ahead = clock
      canvas.dataset.action = shown
    }
    const limitFrames = walking || task || special || clock - ahead < 0.3 ? 60 : shown === 'sleep' ? 12 : 24
    if (!lastDraw || clock - lastDraw >= 1 / limitFrames - 0.0016 || (!canvas.hidden && clock === ahead)) {
      lastDraw = clock
      let beat = clock - ahead
      if (
        !task &&
        !special &&
        ['walk', 'run', 'carry', 'camera', 'book', 'sit', 'calendar', 'ride', 'sleep', 'idle'].includes(next)
      )
        beat %= actions[next][1]
      else if (!task && next === 'purr') beat = Math.min(beat, actions.purr[1])
      else if (task && !special) beat = Math.min(clock - since, actions[task][1] * 0.99)
      if (held && !special) beat = Math.min(beat, 0.118)
      const compact = over && !special
      const target = special ? 0.78 : compact ? 0.47 : 0.64
      const rate = 1 - Math.exp(-dt * 19)
      size += (target - size) * rate
      offsetX += (sideX * (compact ? 27 : 38) - offsetX) * rate
      offsetY += (sideY * (compact ? 24 : 34) - offsetY) * rate
      try {
        pixel.clearRect(-114, -114, 228, 228)
        pixel.save()
        const sl = walking && !special ? 1 : 0.33
        pixel.translate(limit(offsetX, 32 - x, width - x - 32), limit(offsetY, 35 - y, height - y - 32))
        pixel.scale(size, size)
        const px = walking || special ? dx : dx * sl
        kitten(pixel, next, beat, px, walking || special ? dy : 1, clock)
        pixel.restore()
        // A two-tone game selector stays legible on the sky and on cream paper.
        pixel.lineJoin = 'round'
        pixel.beginPath()
        pixel.moveTo(0, 0)
        pixel.lineTo(4.8, 15)
        pixel.lineTo(8.2, 9)
        pixel.lineTo(15.8, 7.6)
        pixel.closePath()
        pixel.strokeStyle = '#211731'
        pixel.lineWidth = 4
        pixel.stroke()
        pixel.strokeStyle = '#fffbee'
        pixel.lineWidth = 1.25
        pixel.stroke()
        pixel.fillStyle = held ? '#ff7777' : over ? '#90f4e6' : '#ffca62'
        pixel.fill()
        canvas.hidden = false
        root.dataset.player = 'active'
      } catch {
        clear()
        button.hidden = true
        enabled = false
        return
      }
    }
    tick()
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!begin(e)) return
      aim(e)
      if (document.readyState !== 'complete' && !task) setTask('load')
    },
    { passive: true }
  )
  window.addEventListener(
    'load',
    () => {
      if (task === 'load') task = ''
    },
    { once: true }
  )
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!begin(e)) return
      aim(e)
      held = true
      setTask(e.button === 1 || (e.buttons & 3) === 3 ? 'both' : e.button === 2 ? 'right' : 'left')
    },
    { passive: true }
  )
  window.addEventListener(
    'pointerup',
    (e) => {
      if (!active || e.pointerType !== 'mouse') return
      if (held) since = clock - Math.min(0.12, clock - since)
      held = false
      if (e.target.closest?.('[data-pet]')) setTask('purr')
      if (e.target.closest?.('[data-pad]')) setTask('both')
      if (e.target.closest?.('[data-switch-light],[data-lamp]'))
        setTask(root.dataset.light === 'off' ? 'wake' : 'lie')
    },
    { passive: true }
  )
  window.addEventListener(
    'contextmenu',
    () => {
      held = false
      if (active) setTask('right')
    },
    { passive: true }
  )
  window.addEventListener(
    'wheel',
    (e) => {
      if (!active || e.ctrlKey || special) return
      if (task !== 'roll') setTask('roll')
    },
    { passive: true }
  )
  window.addEventListener(
    'scroll',
    () => {
      if (active) notice(document.elementFromPoint(x, y))
    },
    { passive: true }
  )
  window.addEventListener('pointercancel', clear)
  window.addEventListener('blur', clear)
  window.addEventListener('pagehide', clear)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' || e.key === 'Escape') clear()
  })
  document.addEventListener('dragstart', clear)
  root.addEventListener('pointerleave', clear)
  window.addEventListener('resize', clear)
  document.addEventListener('visibilitychange', change)
  new MutationObserver(change).observe(root, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-light'],
  })
  for (const query of [reduced, contrast, fine]) query.addEventListener('change', change)
  window.addEventListener('storage', (e) => {
    if (e.key === 'loft-player' || e.key === null) reset()
  })
  button.addEventListener('click', () => {
    enabled = !enabled
    permanent(enabled)
    change()
  })
  reset()
  return {
    carry(value) {
      special = value ? 'carry' : ''
      if (!value) {
        held = false
        task = ''
      }
      tick()
    },
    suspend(value) {
      suspended = value
      change()
    },
  }
}
