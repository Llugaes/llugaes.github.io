import { glassMatrix } from './compositions.js?v=25'
import { fitTelevision } from './trailer.js?v=34'
import { fly } from './seaplane.js?v=7'
import { brush, ease, clamp } from './paint.js'
const { sin, cos, PI } = Math
const scenery = new Image()
scenery.decoding = 'async'
scenery.src = new URL('./bay/skyline.webp', import.meta.url).href
const W = 720,
  H = 405
let preview
function lens(ctx, r, t, fade, near) {
  const { oval, at, alpha, draw } = brush(ctx, 0)
  const light = near ? '#fffdf1' : '#ffd16a'
  alpha(fade, () => {
    oval(0, 0, r, r, null, '#184677b0', 6.8)
    oval(0, 0, r, r, null, light, 4)
    oval(0, 0, r * 0.956, r * 0.956, null, '#fff9c5', 1.2)
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3 + t * 0.32
      const s = clamp(r / 72) * 1.13
      at(r * cos(a), r * sin(a), a, s, s, () => {
        draw('M-11 0 0 -6 12 0 0 6Z', '#fff6ac', '#986629', 1.3)
        draw('M-6 0 0 -3 6 0 0 3Z', '#fff')
      })
    }
  })
}
function stratus(ctx, t, boost) {
  const { draw, at, alpha, glow, oval } = brush(ctx, 0)
  for (let i = 0; i < 32; i++) {
    const q = (i * 0.618033 + t * (0.18 + (i % 4) * 0.026)) % 1
    const angle = i * 2.31
    const d = 47 + 404 * q * q
    const x = 360 + cos(angle) * d * 1.32
    const y = 172 + sin(angle) * d * 0.84
    const depth = q * q
    alpha(depth * (0.52 + boost * 0.45), () =>
      at(x, y, angle, 1, 1, () => {
        const u = (14 + boost * 71) * depth
        const p = new Path2D()
        p.moveTo(-u, 0)
        p.quadraticCurveTo(0, 1.8, 6, 0)
        p.quadraticCurveTo(0, -1.8, -u, 0)
        draw(p, 'white')
      })
    )
  }
  for (let i = 0; i < 16; i++) {
    const q = (i * 0.38 + t * 0.124) % 1
    const d = 68 + 370 * q * q
    const x = 360 + (i % 2 ? 1 : -1) * d * (0.6 + (i % 5) * 0.32)
    const y = 177 + d * (0.3 + (i % 3) * 0.27)
    const size = 9 + d * 0.22
    alpha(ease(0.16, 0.7, q) * 0.71, () =>
      at(x, y, -0.17, size, size * 0.36, () => {
        oval(0, 0, 1, 1, glow(0, 0, 1, 'white', '#ebfaff88', '#ebffff00'))
      })
    )
  }
}
function display(ctx, m, t) {
  const { time, leap, buttons, rally, anticipation, bankX, bankY } = m
  const b = brush(ctx, 0),
    { alpha, at, draw, grad, oval, glow } = b
  const boost = Math.max(leap, rally * 0.68)
  const steer = sin(time * 0.93 + 0.6 * sin(time * 0.62)) * (1 - 0.45 * Math.abs(bankX))
  const bank =
    0.345 * cos(time * 0.93 + 0.6 * sin(time * 0.62)) - 0.24 * leap + 0.042 * buttons + 0.29 * bankX
  const px = 353 + steer * 76 + 19 * sin(time * 1.62) + 132 * bankX
  const py = 251 + 22 * sin(time * 1.47) - 46 * leap + 9 * anticipation + 63 * bankY
  ctx.lineJoin = 'round'
  // The horizon turns with the chase camera, less than the plane itself.
  at(360, 205, -bank * 0.14, 1.17, 1.17, () => {
    const x = -417 - 17 * steer - 14 * bankX,
      y = -229 + 7 * sin(time * 0.63) - 8 * bankY
    ctx.drawImage(scenery, x, y, 829, 467)
    for (const [dx, dy, ht] of [
      [0.22, 0.5, 155],
      [0.815, 0.309, 82],
      [0.92, 0.304, 65],
      [0.452, 0.393, 26],
    ]) {
      for (let i = 0; i < 15; i++) {
        const phase = (i * 0.67 + t * 0.86) % 1
        const xx = x + 829 * dx + 8 * sin(i * 2.31)
        const yy = y + 467 * dy + phase * ht
        alpha(sin(phase * PI) ** 2 * 0.52, () => oval(xx, yy, 0.73, 3.3 + ht * 0.039, '#edffff'))
      }
    }
  })
  stratus(ctx, t, boost)
  for (let i = 2; i >= 0; i--) {
    const distance = ((i + t * 0.76) % 3) / 3
    const depth = 1 / (1.08 - distance)
    const r = 21.5 * depth
    const x =
      360 + (px - 360) * Math.min(depth * 0.2, 1.4) + 36 * sin(i * 2.17 + time * 0.93) * (1 - distance)
    const y = 172 + (py - 172) * depth * 0.217
    if (distance < 0.16 || distance > 0.999) continue
    at(x, y, 0, 1, 1, () =>
      lens(ctx, r, t, ease(0.17, 0.42, distance) * (1 - ease(0.925, 1, distance)) * 0.91, distance > 0.85)
    )
  }
  for (const sign of [-1, 1]) {
    const sx = px + sign * 92 * cos(bank)
    const sy = py + sign * 92 * sin(bank) - 10
    const trail = new Path2D()
    trail.moveTo(sx, sy)
    trail.quadraticCurveTo(sx + 16 * sign - bank * 65, sy + 79, sx + 140 * sign - bank * 339, 443)
    trail.lineTo(sx + 129 * sign - bank * 339, 443)
    trail.quadraticCurveTo(sx + 10 * sign - bank * 65, sy + 79, sx, sy)
    draw(trail, grad(0, sy, 0, 412, '#fffdf1db', '#d8fcff9a', '#fcffff00'))
  }
  at(px, py, 0, 1.15 - 0.105 * boost, 1.15 - 0.105 * boost, () => {
    fly(ctx, t, bank, 0.37 + sin(time * 1.6) * 0.038 + 0.22 * leap, bank * 0.59 + 0.12, boost)
  })
  // Three hearts and a throttle gauge never act as independent controls.
  for (let i = 0; i < 3; i++)
    at(30 + 29 * i, 24, 0, 1, 1, () => {
      draw('M0 10C-27 -8 -8 -18 0 -8C8 -18 27 -8 0 10Z', '#f9434b', '#512c49', 4)
      draw('M0 9C-23 -7 -8 -16 0 -7C8 -16 23 -7 0 9Z', '#ec3343', '#fff0bd', 1.7)
      oval(-5, -5, 3, 1.8, '#fff5ca')
    })
  draw('M19 44H152L144 54H19Z', '#202e48cc', '#fff9db', 1.6)
  const bar = 122 - 23 * anticipation - 44 * boost - 9 * (1 + sin(time * 0.92))
  ctx.fillStyle = grad(20, 0, 141, 0, '#4cfcd7', '#f2ffe1')
  ctx.fillRect(21, 46, bar, 6)
  alpha(0.2 + 0.16 * boost, () => oval(119, 32, 121, 109, glow(119, 32, 120, '#fffbed', '#f7fff400')))
  // Cool edge reflection and a very faint diagonal strip of window light.
  ctx.fillStyle = grad(
    0,
    0,
    240,
    391,
    '#e4eeff06',
    '#ffffff00',
    [0.7, '#ffffff0e'],
    [0.708, '#ffffff00'],
    '#1649950c'
  )
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#081a5466'
  ctx.lineWidth = 7
  ctx.strokeRect(0, 0, W, H)
}
export function television(fragment, frame, repaint) {
  const { plan } = frame
  const screen = document.createElement('canvas')
  screen.dataset.detail = 'flight'
  screen.setAttribute('aria-hidden', 'true')
  const m = glassMatrix(frame)
  // This mask is specified in glass pixels, before applying perspective.
  const edge = plan.plant.map(([x, y]) => x / 7.2 + '% ' + y / 7.2 + '%').join(',')
  Object.assign(screen.style, {
    left: 0,
    top: 0,
    width: W + 'px',
    height: H + 'px',
    transformOrigin: '0 0',
    transform: 'matrix3d(' + m.join(',') + ')',
    clipPath: 'polygon(0 0,100% 0,100% 100%,' + edge + ')',
  })
  screen.width = W
  screen.height = H
  const ctx = screen.getContext('2d')
  if (!ctx) return () => {}
  fragment.append(screen)
  // A few 2D-only WebKit ports parse matrix3d but drop its perspective
  // divide. Check the painted width, then clip an affine image to the glass.
  const view = document.querySelector('.panorama')
  const rect = fitTelevision(view, screen)
  const [[ax, ay], [bx, by], [, cy], [, dy]] = plan.tv
  const width = (bx - ax) * frame.scale
  if (Math.abs(rect.width - width) > 2) {
    const slope = (by + cy - ay - dy) / 2
    const cut = 50 * (1 - (cy - by) / (dy - ay))
    screen.style.transform =
      'matrix(' +
      [width / W, (slope * frame.scale) / W, 0, ((dy - ay) * frame.scale) / H, m[12], m[13]].join(',') +
      ')'
    screen.style.clipPath = 'polygon(0 0,100% ' + cut + '%,100% ' + (100 - cut) + '%,' + edge + ')'
    fitTelevision(view, screen)
  }
  if (!scenery.complete) scenery.addEventListener('load', repaint, { once: true })
  let prev,
    track,
    onScreen = '',
    album = '',
    stills = [],
    origin = 0
  return (state, background) => {
    if (!background) return
    if (screen.hasAttribute('data-video')) {
      onScreen = ''
      prev = state.time
      return
    }
    const list = screen.parentElement?.dataset.stills || ''
    if (album !== list) {
      album = list
      stills = list ? JSON.parse(list) : []
      origin = state.time
    }
    const edition = screen.parentElement?.dataset.edition ||
      (stills.length ? stills[Math.floor((state.time - origin) / 6) % stills.length] : '')
    if (edition && preview?.getAttribute('src') !== edition) {
      preview = new Image()
      preview.decoding = 'async'
      preview.onload = repaint
      preview.onerror = repaint
      preview.src = edition
    }
    if (edition && preview?.complete && preview.naturalWidth) {
      if (onScreen !== edition) {
        const w = preview.naturalWidth, h = preview.naturalHeight
        const ratio = Math.min(W / w, H / h)
        ctx.fillStyle = '#080e21'
        ctx.fillRect(0, 0, W, H)
        if (w / h < 1.5) {
          ctx.save()
          ctx.globalAlpha = 0.4
          ctx.filter = 'blur(16px)'
          ctx.drawImage(preview, -24, (H - (W + 48) * h / w) / 2, W + 48, (W + 48) * h / w)
          ctx.restore()
        }
        ctx.drawImage(preview, (W - w * ratio) / 2, (H - h * ratio) / 2, w * ratio, h * ratio)
        screen.dataset.program = 'album'
        onScreen = edition
      }
      prev = state.time
      return
    }
    if (edition || view.hasAttribute('data-looking-up')) {
      // Never flash the previous game's image or the old demo while a
      // jacket is decoding. The same cover remains usable if video fails.
      const signal = edition && preview.complete ? 'unavailable' : 'loading'
      if (screen.dataset.program !== signal) {
        ctx.fillStyle = '#0c1328'
        ctx.fillRect(0, 0, W, H)
        ctx.fillStyle = '#bbcae0'
        ctx.textAlign = 'center'
        ctx.font = '20px sans-serif'
        ctx.fillText(signal === 'unavailable' ? '画面暂时不可用' : '正在调台…', W / 2, H / 2)
        screen.dataset.program = signal
      }
      onScreen = ''
      prev = state.time
      return
    }
    if (!scenery.naturalWidth) return
    if (onScreen || screen.dataset.program !== 'flight') screen.dataset.program = 'flight'
    onScreen = ''
    track ??= state.time
    track += (state.time - (prev ?? state.time)) * (1 + state.leap * 2.65 + state.rally * 0.58)
    prev = state.time
    ctx.save()
    display(ctx, state, track)
    ctx.restore()
  }
}
