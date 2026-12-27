import { brush, ease } from './paint.js'
const { sin, cos, PI } = Math

// Small changes use the same clock as the train and the controller.
// Both compositions have a clear strip of sky between the two mullions.
function crossing(ctx, m, portrait) {
  const b = brush(ctx, m.night),
    { at, draw, alpha, tone, glow, oval } = b
  const t = m.time
  const [x, y, w] = portrait ? [160, 846, 577] : [744, 281, 631]
  const ink = tone('#442a53', '#b6cfff')
  const age = ((t + 1.23) % 19) / 12.6
  if (age > 1.1) return
  for (let i = 0; i < 4; i++) {
    const progress = age - i * 0.056
    if (progress < 0 || progress > 1) continue
    const air = ease(0, 0.09, progress) * (1 - ease(0.88, 1, progress))
    const bx = x + w * progress,
      by = y - 26 * sin(PI * progress) + 9 * sin(4.4 * progress + i * 0.97) - i * 9
    alpha(0.82 * air * (1 - m.night), () => {
      const size = 1.14 - 0.097 * i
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

function ferry(ctx, m, portrait) {
  const { at, alpha, tone, draw, glow, oval } = brush(ctx, m.night)
  const t = m.time
  const progress = ((t + 4.25) % 28) / 23
  if (progress > 1) return
  const x = (portrait ? 222 : 776) + progress * (portrait ? 273 : 307)
  const y = (portrait ? 995 : 434) + 4 * progress + 0.67 * sin(t * 3.35)
  const s = portrait ? 0.86 : 1.02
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
      draw('M-2 -8 V-14 L5 -13 M-12 -2 H13', null, edge, 1.29)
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

function sunset(ctx, m, portrait) {
  const { oval, glow, grad, at, alpha, cut } = brush(ctx, m.night)
  const t = m.time,
    n = m.night
  if (n > 0.72) return
  const [x, y, r] = portrait ? [303, 872, 19] : [890, 277, 22]
  const drift = 2.2 * sin(t * 0.21),
    drop = 36 * ease(0, 0.8, n)
  const disk = y + drop
  const light = (1 - ease(0.11, 0.72, n)) * (0.959 + 0.041 * cos(t * 1.74))
  const falloff = portrait ? 108 : 131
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
export function tide(layer, portrait) {
  layer(
    'sun',
    portrait ? [172, 742, 256, 276] : [747, 138, 292, 324],
    (ctx, m) => sunset(ctx, m, portrait),
    1.4
  )
  layer(
    'swallows',
    portrait ? [152, 740, 586, 140] : [732, 162, 652, 156],
    (ctx, m) => crossing(ctx, m, portrait),
    1.45
  )
  layer(
    'ferry',
    portrait ? [201, 965, 338, 62] : [748, 406, 390, 55],
    (ctx, m) => ferry(ctx, m, portrait),
    1.5
  )
  layer(
    'screen',
    portrait ? [382, 1010, 605, 362] : [898, 374, 836, 410],
    (ctx, m) => {
      const { at, alpha, glow, oval } = brush(ctx, m.night)
      const scale = portrait ? 0.8 : 1
      at(portrait ? 607 : 1250, portrait ? 1192 : 594, 0, scale, scale, () => {
        const pulse = 0.076 + 0.118 * m.night
        const total = (0.27 + m.screen) * pulse
        ctx.globalCompositeOperation = 'screen'
        alpha(total, () => {
          oval(0, 0, 265, 185, glow(0, 0, 271, m.warm > 0.55 ? '#ffb8d2' : '#87dcff', '#7589ff00'))
          oval(167, 106, 199, 74, glow(161, 104, 181, '#5dafff', '#4862ee00'))
        })
      })
    },
    0.75
  )
}
