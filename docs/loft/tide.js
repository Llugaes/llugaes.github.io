import { brush, ease } from './paint.js'
const { sin, cos, PI } = Math

// Small changes use the same clock as the train and the controller.
// Both compositions have a clear strip of sky between the two mullions.
function crossing(ctx, m, plan) {
  const b = brush(ctx, m.night),
    { at, draw, alpha, tone, glow, oval } = b
  const t = m.time
  const [x, , w] = plan.bounds
  const y = plan.sun[1] - 60
  const ink = tone('#442a53', '#b6cfff')
  const age = ((t + 2.44) % 17) / 10.6
  if (age > 1.1) return
  for (let i = 0; i < 4; i++) {
    const progress = age - i * 0.056
    if (progress < 0 || progress > 1) continue
    const air = ease(0, 0.09, progress) * (1 - ease(0.88, 1, progress))
    const bx = x + w * progress,
      by = y - 26 * sin(PI * progress) + 9 * sin(4.4 * progress + i * 0.97) - i * 9
    alpha(0.82 * air * (1 - m.night), () => {
      const size = 1.37 - 0.112 * i
      at(bx, by, -0.11 + 0.13 * sin(t * 0.84 + 1.8 * i), size, size, () => {
        const flap = sin(t * 5.2 + i * 2.43) * (1 - ease(0.62, 0.94, sin(t * 1.12 + i)))
        for (const d of [-1, 1])
          at(0, 0, 0.034 * d, d, 0.9, () => {
            const wing = new Path2D()
            wing.moveTo(-0.4, 1.5)
            wing.quadraticCurveTo(4, flap * 5 - 2, 12, flap * 10 - 4.5)
            wing.quadraticCurveTo(5, flap * 4 - 6, -0.6, -0.3)
            draw(wing, ink)
          })
        oval(0, 0.23, 1.56, 1.52, ink)
      })
    })
  }
  // The aircraft crosses on a shallower path after dark.
  if (age <= 1 && m.night > 0.025) {
    const x0 = x + w * (1 - age),
      y0 = y - 24 - 59 * age
    alpha(ease(0, 0.094, age) * (1 - ease(0.88, 1, age)) * m.night, () => {
      const r = 3 + sin(t * 5.71) ** 10 * 6
      oval(x0, y0, r, r, glow(x0, y0, r, '#ffc284', '#ffa77900'))
      oval(x0, y0, 1.9, 1.1, '#fffef4')
      oval(x0 + 6, y0 + 1, 1 + sin(t * 5.71) ** 8, 0.87, '#ff887d')
    })
  }
}

function ferry(ctx, m, plan) {
  const { at, alpha, tone, draw, glow, oval } = brush(ctx, m.night)
  const t = m.time
  const {x, y, pos:progress} = m.ferry
  if (progress > 1) return
  const s = 1.14
  alpha(0.94 * ease(0, 0.1, progress) * (1 - ease(0.87, 1, progress)), () => {
    at(x, y, 0.024 * sin(t * 2.1), s, s, () => {
      const lit = tone('#ffe7ac', '#fff9b6')
      const edge = tone('#482f58', '#080f41')
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.54 + i * 0.333) % 1
        alpha(0.51 * (1 - u), () => oval(-20 - u * 26, 3 + 3 * u, 5 + u * 13, 0.62, lit))
      }
      draw('M-17 -2 L-13 2 L11 2 Q16 2 19 -4 L5 -2Z', edge)
      draw('M-11 -3 V-7 L6 -8 L12 -3Z M-12 -7 H8 L6 -9 H-10Z', edge)
      draw('M-2 -8 V-15 M-12 -2 H13', null, edge, 1.29)
      // A red pennant marks the mail run above the cabin.
      draw('M-2 -16L'+(7+sin(t*3.5))+' -14L-2 -12Z', tone('#dd4936','#ff9664'))
      draw('M-17 -3 H12 L17 -4', null, tone('#ffffd9', '#6da9ff'), 0.79)
      for (let i = 0; i < 5; i++) oval(i * 3.04 - 8, -5.28, 1.16, 1.05, lit)
      oval(7, -6, 12, 9, glow(7, -6, 11, '#ffd686ac', '#ffbf6400'))
      oval(-2, -14, 1.04, 1.04, '#ff8c70')
      for (let j = 0; j < 4; j++) {
        const fy = j * 2.4 + 4.58
        alpha((5 - j) * 0.114, () =>
          oval(4 + sin(t * 3 + j * 3) * 2, fy, 3.3 + 1.1 * sin(t * 4 + j), 0.77, lit)
        )
      }
    })
  })
}

function sunset(ctx, m, plan) {
  const { oval, glow, grad, at, alpha, cut } = brush(ctx, m.night)
  const t = m.time,
    n = m.night
  if (n > 0.6) return
  const [x, y] = plan.sun
  const r = 17
  const drift = 2.2 * sin(t * 0.21),
    drop = 31 * ease(0, 0.57, n)
  const disk = y + drop
  const light = (1 - ease(0.12, 0.56, n)) * (0.959 + 0.041 * cos(t * 1.74))
  const falloff = 129
  at(x + drift, disk, 0, 1, 1, () => {
    alpha(light, () => {
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      oval(
        0,
        0,
        falloff,
        falloff,
        glow(0, 0, falloff, '#ffe596db', [0.24, '#ffab56a6'], [0.64, '#ff704837'], '#ff552200')
      )
      ctx.restore()
      const disc = oval(0, 0, r, r, grad(0, -r, 0, r, '#fffbe5', '#ffffbe', '#ffcc71'))
      for (let i = 0; i < 4; i++) {
        const h = [-12, 2.7, 8, 13.8][i]
        const dx = 26 * sin(i * 2.8 + t * 0.069)
        alpha(i ? 0.64 : 0.25, () => {
          const col = grad(dx - 62, h, dx + 62, h, '#ffae6b00', '#ffd897', '#ffc88700')
          oval(dx, h, 57, i === 1 ? 1 : 0.65, col)
          cut(disc, () => oval(dx, h, 41, 0.92, '#ffac69bd'))
        })
      }
      const beam = 0.5 + 0.5 * sin(t * 0.83)
      alpha(0.41 + beam * 0.21, () =>
        oval(0, 4, 88 + beam * 11, 1.8, grad(-105, 0, 105, 0, '#ffe6b200', '#fff9b9', '#ffe2bf00'))
      )
    })
  })
}
export function tide(layer, plan) {
  const [x, y] = plan.sun
  const [left, , width] = plan.bounds
  const [a, b, len] = plan.boat
  layer('sun', [x - 130, y - 132, 264, 307], (ctx, m) => sunset(ctx, m, plan))
  layer(
    'swallows',
    [left, y - 190, width, 199],
    (ctx, m) => {
      ctx.clip(new Path2D(plan.sky))
      crossing(ctx, m, plan)
    },
    1.35
  )
  layer(
    'ferry',
    [a - 51, b - 24, len + 94, 52],
    (ctx, m) => {
      ctx.clip(new Path2D(plan.sea))
      ferry(ctx, m, plan)
    },
    1.3
  )
  const [l, t, s] = plan.cat
  const sx = l + 736 * s,
    sy = t + 397 * s
  layer(
    'screen',
    [sx - 291, sy - 198, 674, 421],
    (ctx, m) => {
      const { at, alpha, glow, oval } = brush(ctx, m.night)
      at(sx, sy, 0, 1, 1, () => {
        ctx.globalCompositeOperation = 'screen'
        alpha((0.26 + m.screen) * (0.086 + 0.143 * m.night), () => {
          oval(0, 0, 274, 185, glow(0, 0, 272, '#92deff', '#7589ff00'))
          oval(73, 99, 183, 74, glow(83, 96, 181, '#62cfff', '#4862ee00'))
        })
      })
    },
    0.65
  )
}
