import { brush, ease, shape } from './paint.js'

const { sin, cos, PI } = Math
const stars =
  'M0 -1 Q.07 -.09 .21 -.08 L.81 0 L.2 .075 Q.07 .095 0 1 Q-.07 .095 -.21 .08 L-.81 0 L-.19 -.075 Q-.06 -.1 0 -1'
const glitter = 'M-1 0 Q-.2 -.11 0 -.89 Q.12 -.11 1 0 Q.15 .1 0 .93 Q-.15 .11 -1 0'
function star(b, x, y, size, brightness, color) {
  const { alpha, at, draw, oval, glow } = b
  alpha(brightness, () =>
    at(x, y, 0.09, size, size, () => {
      oval(0, 0, 1.65, 1.65, glow(0, 0, 1.6, '#fcfeffa1', '#c0ccff32', '#dbedff00'))
      draw(stars, color)
    })
  )
}

// A soft cut-out is shared across all frames and both light settings. Its
// sloping edges follow the timber, so wind cannot carry a beam into the sky.
const cloudMasks = new WeakMap()
function cloudMask(plan) {
  if (cloudMasks.has(plan)) return cloudMasks.get(plan)
  const [x, y, w, h] = plan.bounds
  const mask = document.createElement('canvas')
  mask.width = w
  mask.height = h
  const ctx = mask.getContext('2d')
  ctx.translate(-x, -y)
  const fade = ctx.createLinearGradient(0, y, 0, y + h)
  for (const [p, o] of [
    [0, 0],
    [0.2, 0],
    [0.35, 0.96],
    [0.6, 1],
    [0.795, 0],
    [1, 0],
  ])
    fade.addColorStop(p, 'rgba(0,0,0,' + o + ')')
  ctx.fillStyle = fade
  ctx.fill(shape(plan.sky))
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 8
  ctx.stroke(shape(plan.sky))
  for (let i = 0; i < 15; i++) {
    ctx.lineWidth = 12 + 5 * i
    ctx.globalAlpha = 0.165
    ctx.stroke(shape(plan.sky))
  }
  cloudMasks.set(plan, mask)
  return mask
}
// A <picture> may still contain the last orientation's decoded image.
// Only paint its pixels when the crop matches the current projection.
export function fitsBay(img, plan) {
  return img.complete && img.naturalWidth > 0 && Math.abs(img.naturalWidth / img.naturalHeight - plan.w / plan.h) < .01
}
function clouds(ctx, m, plan, images) {
  const [x, y, w, h] = plan.bounds
  const speed = 22 * sin(m.time * 0.144) + 9 * sin(m.time * 0.32)
  const dark = ease(0.2, 0.84, m.light)
  const margin = 65
  for (const [i, img] of images.entries()) {
    if ((i === 1 && !dark) || (i === 0 && dark === 1) || !fitsBay(img, plan)) continue
    ctx.globalAlpha = i === 1 ? dark : 1
    const offset = speed * (i ? 1.12 : 1) + 24 * sin(m.light * PI)
    const rx = img.naturalWidth / plan.w,
      ry = img.naturalHeight / plan.h
    ctx.drawImage(
      img,
      (x + margin + offset) * rx,
      (y + 0.19 * h) * ry,
      (w - 2 * margin) * rx,
      0.61 * h * ry,
      x,
      y + 0.19 * h,
      w,
      h * 0.61
    )
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(cloudMask(plan), x, y)
}

let sparkle
function sparkleMap() {
  if (sparkle) return sparkle
  sparkle = document.createElement('canvas')
  sparkle.width = sparkle.height = 56
  const ctx = sparkle.getContext('2d')
  ctx.translate(28, 28)
  star(brush(ctx, 1), 0, 0, 16, 1, '#fffdf3')
  return sparkle
}
function moonlight(plan, n) {
  const rise = ease(0.59, 0.998, n)
  const [x, y] = plan.moon
  return { rise, x: x + (1 - rise) * 134, y: y + (1 - rise) ** 1.32 * (plan.horizon - y - 15) }
}

function sky(ctx, m, plan) {
  const { time: t, night: n } = m
  const b = brush(ctx, n)
  const { alpha, at, draw, glow, oval, grad } = b
  const [x, y, w, h] = plan.bounds
  const { rise, x: mx, y: my } = moonlight(plan, n)
  ctx.clip(shape(plan.sky))
  const dusk = Math.sin(n * PI) ** 1.5
  if (dusk > 0) {
    const light = grad(
      0,
      y,
      0,
      y + h,
      '#35266377',
      [0.4, '#b24095aa'],
      [0.72, '#fc67487c'],
      [0.86, '#ffb05238'],
      '#ffbf4914'
    )
    alpha(dusk, () => {
      ctx.fillStyle = light
      ctx.fillRect(x, y, w, h)
      ctx.save()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#000'
      ctx.globalAlpha = .155
      for (let j = 0; j < 16; j++) {
        ctx.lineWidth = 4 + j * 5
        ctx.stroke(shape(plan.sky))
      }
      ctx.restore()
    })
  }
  // Two long, narrow cirrus layers move at different speeds.
  for (let j = 0; j < 9; j++) {
    const u = (t * (0.0097 + 0.0015 * (j % 4)) + 0.3819 * j) % 1
    const cx = x + w * (1.25 - u * 1.5),
      cy = y + h * (0.25 + 0.051 * (j % 6)) + 0.045 * (x - cx)
    const r = 63 + 27 * (j % 4)
    alpha((0.21 - 0.14 * n) * sin(PI * u), () =>
      at(cx, cy, -0.185, 1, 0.6, () => {
        const sky = grad(-r, 0, r, 0, '#fff5fc00', '#fff6ee', '#fff2e700')
        oval(0, 0, r, 3.1, sky)
        oval(42, -5, r * 0.55, 0.94, sky)
        oval(-39, 8, r * 0.6, 1.2, sky)
      })
    )
  }
  if (!n) return
  for (let i = 0; i < 71; i++) {
    const sx = x + ((i * 0.618033) % 1) * w,
      sy = y + h * (0.035 + ((i * 0.7316) % 1) * 0.68)
    const pulse = (0.5 + 0.5 * sin(t * (0.92 + 0.37 * (i % 4)) + i * 2.47)) ** 5
    const size = (i % 6 === 0 ? 5.7 : 1.7) * (0.46 + 1.23 * pulse)
    const r = size * 1.75
    ctx.globalAlpha = (0.2 + 0.78 * pulse) * ease(0.34, 0.95, n)
    ctx.drawImage(sparkleMap(), sx - r, sy + 17 * (1 - n) - r, 2 * r, 2 * r)
  }
  ctx.globalAlpha = 1
  if (rise > 0)
    alpha(rise, () => {
      const r = 27
      const height = my + sin(t * 0.37) * 2
      at(mx, height, -0.55 + (1 - rise) * 0.98, 1, 1, () => {
        const spread = 87 + 3.4 * sin(t * 1.31)
        oval(0, 0, spread, spread, glow(0, 0, spread, '#d2f7ffbd', [0.36, '#7faeff6b'], '#748bff00'))
        const crescent = new Path2D()
        crescent.arc(0, 0, r, 0.77, -1.55)
        crescent.bezierCurveTo(-0.72 * r, -0.68 * r, -0.59 * r, 0.74 * r, 0.72 * r, 0.69 * r)
        draw(crescent, '#ffffef')
      })
      star(b, mx + 41, height - 24, 7 + 2 * sin(t * 2.7), 0.9, '#fffbee')
    })
  for (let i = 0; i < 3; i++) {
    const age = m.meteor - 0.19 * i
    if (age < 0 || age > 1.07) continue
    const u = ease(-0.05, 1.2, age)
    const length = w * (0.354 - 0.052 * i)
    const start = x + w * (0.975 - 0.14 * i)
    const sx = start - u * length,
      sy = y + h * (0.16 + 0.024 * i) + u * length * 0.58
    alpha(ease(0, 0.15, age) * (1 - ease(0.55, 1.06, age)) * n * (1 - 0.27 * i), () =>
      at(sx, sy, -0.54, 1, 1, () => {
        const len = Math.min(157, (u + 0.021) * length)
        const p = new Path2D()
        p.moveTo(-2, 0)
        p.quadraticCurveTo(20, -3, len, 0)
        p.closePath()
        draw(p, grad(0, 0, len, 0, '#fff', '#bbeeff00'))
        star(b, 0, 0, 8 - i * 2, 1, '#fffdec')
      })
    )
  }
}

function water(ctx, m, plan) {
  const { time: t, night: n } = m
  const { oval, alpha, at, glow, tone } = brush(ctx, n)
  const {
    sun: [sunX],
    horizon,
    track: [, trackY],
    bounds: [x, , w],
  } = plan
  const { rise, x: moonX } = moonlight(plan, n)
  const sx = sunX + (moonX - sunX) * ease(0.48, 0.75, n)
  const shimmer = 1 - 0.76 * ease(0.19, 0.58, n) * (1 - rise)
  ctx.save()
  ctx.clip(shape(plan.sea))
  const h = trackY - horizon
  const light = tone('#fff9bb', '#abedff')
  const dark = tone('#4059a4', '#071f7b')
  // Ripples travel from the horizon. The sun's path goes amber and shrinks
  // as the sky darkens, then a longer pearl-blue reflection appears.
  const pulse = sin(t * 1.07)
  const width = 52 + 16 * pulse + 10 * n
  at(sx, horizon + 22, 0, width / 97, 0.98, () => {
    alpha(0.55 * shimmer, () => oval(0, 0, 98, 98, glow(0, 0, 98, tone('#ffe560', '#b2eaff'), '#ffdc7700')))
  })
  for (let i = 0; i < 246; i++) {
    const age = (0.617 * i + t * (0.11 + 0.028 * (i % 5))) % 1
    const phase = i % 5 === 0 ? 1 : sin(age * PI) ** 2
    const d = (i * 0.43751) % 1
    const y = horizon + (age * age * 0.41 + 0.59 * d) * h
    const gleam = i % 3 === 1
    const dx = gleam
      ? sx + (d - 0.5) * width * 2 + 9 * sin(t * 0.67 + i)
      : x + w * (0.1 + 0.7 * ((i * 0.6937) % 1)) + 13 * cos(t * 0.67 + i)
    const len = (3 + 14 * phase) * (0.45 + age * 0.86)
    alpha((gleam ? 0.79 * shimmer : 0.51) * phase, () =>
      oval(dx, y, len, 0.33 + phase * 0.6, i % 3 === 0 ? dark : light)
    )
    if (gleam && i % 5 === 1 && phase > 0.57)
      star(brush(ctx, n), dx, y, 4.9 * phase, (phase - 0.57) * 1.9, '#ffffef')
  }
  ctx.restore()
  for (let [i, [px, py]] of plan.city.entries()) {
    const r = (0.4 + 0.6 * n) * (7 + 4 * sin(t * 1.05 + i))
    alpha(0.47 + 0.31 * cos(0.89 * t + i * 3.39), () =>
      oval(px, py, r, r, glow(px, py, r, '#fffcbb', '#ff9b2600'))
    )
  }
}

// The train runs behind the catenary and between the plant and the hillside.
// The track coordinates are local to the span; no viewport-specific keyframes.
function railway(ctx, m, plan) {
  const b = brush(ctx, m.night)
  const { at, cut, grad, glow, draw, oval, alpha, tone } = b
  const [x, y, w, theta] = plan.track
  const scale = Math.max(0.72, w / 319)
  const { pos, direction } = m.train
  at(x, y, theta, scale, Math.min(1.25, scale * 1.08), () => {
    const rail = tone('#222748', '#081039')
    const span = w / scale
    const tunnel = new Path2D()
    tunnel.rect(-span * 0.5, -36, span, 37)
    cut(tunnel, () => {
      draw('M-242 0 H216', null, tone('#4923399d', '#a4ccff9e'), 1.4)
      at(pos, -1.23, 0, direction, 1, () => {
        for (let k = -1; k <= 1; k += 2) {
          at(k * 28, 0, 0, -k, 1, () => {
            draw(
              'M-27 -1 L-27 -15 L20 -15 Q25 -15 27 -5 L26 -1Z',
              grad(0, -15, 0, 0, '#271e3e', '#653944', '#1e1d33'),
              rail,
              1
            )
            draw('M-27 -13 L21 -13 M-27 -5.4 H26', null, tone('#b45336', '#91464a'), 1.2)
            for (let i = 0; i < 6; i++) {
              const lamp = i === 5 ? '#fffcd6' : i % 2 ? '#ffed94' : '#ffbd4c'
              const x = -24 + i * 8
              ctx.fillStyle = lamp
              ctx.fillRect(x, -11.5, i === 5 ? 6.2 : 5.6, 4.1)
              oval(x + 3, -9.7, 7, 6, glow(x + 3, -10, 6, '#ffe98592', '#ffd35800'))
            }
            draw('M-26 -15 H19', null, tone('#c89c8d', '#a8a8d0'), 1)
            for (const x of [-17, 17]) oval(x, -0.46, 3, 1, rail)
          })
        }
        oval(-54, -5, 11, 8, glow(-54, -5, 9, '#fff9b5', '#ffb44600'))
        oval(54, -5, 3.7, 2.5, glow(54, -5, 3.4, '#ff714c', '#fb775500'))
        alpha(0.55, () => draw('M-54 -7 L-75 -2 L-53 -3Z', grad(-75, 0, -54, 0, '#ffe06100', '#fff7b8')))
      })
    })
  })
}
function coffee(ctx, m, plan) {
  const { time: t, night: n } = m
  const { tone, grad, draw, at, alpha } = brush(ctx, n)
  const [x, y, r] = plan.cup
  at(x, y, 0, r, 1.28 * r, () => {
    for (const [phase, width] of [
      [0, 1],
      [1.37, 0.5],
    ]) {
      const w = sin(t * 1.36 + phase)
      const f = sin(t * 0.95 + phase)
      const smoke = new Path2D()
      smoke.moveTo(4, 4)
      smoke.bezierCurveTo(-19 + 13 * w, -22, 42 + 13 * f, -24, 23 + 9 * w, -42)
      smoke.bezierCurveTo(9 + 7 * w, -58, -7 + 15 * f, -68, 33 + 24 * f, -95)
      smoke.bezierCurveTo(4 + 11 * f, -63, 22 + 10 * w, -62, 38 + 13 * w, -45)
      smoke.bezierCurveTo(58 + 10 * f, -20, -7 + 15 * w, -17, 12, 4)
      alpha((0.69 + 0.21 * f) * width, () =>
        draw(
          smoke,
          grad(
            0,
            4,
            0,
            -93,
            '#ffefda00',
            tone('#fff7e061', '#e4ebff67'),
            tone('#ffecce57', '#e3e9ff54'),
            '#fff0eb00'
          )
        )
      )
    }
  })
}
function light(ctx, m, plan) {
  const { at, alpha, glow, oval } = brush(ctx, m.night)
  const [x, y] = plan.lamp
  const heat = 1 - ease(0.015, 0.48, m.light)
  const r = 127
  const light = 0.94 + 0.058 * sin(m.time * 1.63)
  at(x, y, 0, 1, 1, () => {
    alpha(0.52 * light * heat + 0.12, () => {
      oval(0, 0, r, r, glow(0, 0, r, '#ffe875ba', '#ffa63278', '#ff682400'))
    })
    alpha(0.68 * heat * (1 - heat) * 4, () =>
      oval(0, 0, r, r, glow(0, 0, r, '#fff5bd', '#f999332a', '#ff842400'))
    )
  })
}
function dust(ctx, m, plan) {
  const { alpha, glow, oval, tone } = brush(ctx, m.night)
  const w = plan.bounds[2]
  for (let i = 0; i < 21; i++) {
    const a = (m.time * (0.048 + 0.009 * (i % 6)) + 0.0601 * i) % 1
    const x = 47 + ((i * 237.72) % w) + sin(a * PI * 2 + i * 2.4) * 22
    const y = 245 - 177 * a + 77 * cos(i * 2.54)
    const r = 1.1 + 0.57 * (i % 4)
    alpha((0.32 + 0.21 * sin(5 * a + i)) * sin(PI * a) ** 2 * (1 - 0.47 * m.night), () => {
      oval(x, y, r * 1.6, r * 1.6, glow(x, y, r * 1.6, tone('#ffefab', '#d0e4ff'), '#fffec200'))
      oval(x, y, 0.44 * r, 0.44 * r, '#fff9d6')
    })
  }
}
export function outdoors(layer, plan, images) {
  const [x, y, w, h] = plan.bounds
  const [tx, ty, tw] = plan.track
  const [lx, ly] = plan.lamp
  const [cx, cy] = plan.cup
  layer('clouds', plan.bounds, (ctx, m) => clouds(ctx, m, plan, images), 0.71)
  layer('moon', plan.bounds, (ctx, m) => sky(ctx, m, plan))
  layer('bay', [x, plan.horizon - 63, w, ty - plan.horizon + 160], (ctx, m) => water(ctx, m, plan))
  layer('train', [tx - tw * 0.5 - 11, ty - 52, tw + 22, 70], (ctx, m) => railway(ctx, m, plan), 1.6)
  layer('tea', [cx - 45, cy - 130, 146, 149], (ctx, m) => coffee(ctx, m, plan))
  layer('light', [lx - 134, ly - 135, 270, 270], (ctx, m) => light(ctx, m, plan))
  layer(
    'pollen',
    [x, ty - 118, w + 90, 366],
    (ctx, m) => {
      ctx.translate(x, ty - 118)
      dust(ctx, m, plan)
    },
    0.7
  )
}
