import { brush, ease } from './paint.js'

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

// Fade each painted crescent into its own patch of sky. The sun and moon
// then have independent paths, both driven by the lamp's reversible clock.
function clearSky(ctx, portrait, night) {
  const { at, draw, grad, glow, oval } = brush(ctx, night)
  const [x, y] = portrait ? (night ? [478, 750] : [535, 713]) : night ? [1083, 116] : [1138, 79]
  const r = night ? (portrait ? 46 : 56) : portrait ? 32 : 38
  const colors = night
    ? portrait
      ? ['#03104c', '#041562', '#071972']
      : ['#021149', '#041455', '#0a1c68']
    : portrait
      ? ['#182f88', '#233695', '#2d3b9e']
      : ['#203595', '#263b9a', '#2d40a2']
  oval(x, y, r, r, grad(x, y - r, x, y + r, ...colors))
  ctx.globalCompositeOperation = 'destination-in'
  oval(x, y, r, r, glow(x, y, r, 'black', [0.6, 'black'], 'transparent'))
  ctx.globalCompositeOperation = 'source-over'
  if (night) {
    const [sx, sy, angle] = portrait ? [601, 764, -0.626] : [1269, 115, -0.662]
    at(sx, sy, angle, 1, 1, () => {
      draw(
        'M-14 0 Q41 -5 128 1',
        null,
        grad(
          0,
          0,
          126,
          0,
          ...(portrait ? ['#04155d', '#02104d', '#010d46'] : ['#02114d', '#020f46', '#010d40'])
        ),
        14
      )
    })
  }
}
function sky(ctx, m, portrait) {
  const { time: t, night: n } = m
  const b = brush(ctx, n)
  const { glow, oval, tone, at, draw, alpha, grad } = b
  const x = portrait ? 535 - 57 * n : 1138 - 55 * n
  const y = (portrait ? 713 : 79) + 37 * n - 17 * sin(PI * n)
  const r = (portrait ? 16.8 : 19.6) * (1 + n * 0.32)
  const cold = tone('#fff1ab', '#f3fbff')
  alpha(ease(0.28, 0.87, n), () =>
    at(x, y - 24 * (1 - n), -0.54 + 0.49 * n, 1, 1, () => {
      const halo = r * (1.99 + 0.84 * n + 0.1 * sin(t * 1.39))
      alpha(0.69, () =>
        oval(
          0,
          0,
          halo,
          halo,
          glow(
            0,
            0,
            halo,
            tone('#fff4af0d', '#5679ff61'),
            [0.41, tone('#ffc97346', '#527bff78')],
            '#6e96ff00'
          )
        )
      )
      const moon = new Path2D()
      moon.arc(0, 0, r, 0.82, -1.64)
      moon.bezierCurveTo(-0.76 * r, -0.68 * r, -0.64 * r, 0.65 * r, 0.68 * r, 0.73 * r)
      draw(moon, cold)
    })
  )
  const fixed = portrait
    ? [
        [465, 737, 7, 0],
        [628, 691, 8, 0],
        [378, 798, 7, 1],
        [569, 690, 5, 1],
        [333, 760, 4, 1],
        [534, 726, 5, 1],
        [413, 787, 4, 1],
        [586, 789, 3, 1],
        [494, 691, 3, 0],
      ]
    : [
        [1067, 112, 10, 0],
        [1248, 53, 9, 0],
        [969, 178, 8, 1],
        [1156, 78, 5, 1],
        [1202, 28, 5, 1],
        [1287, 68, 4, 1],
        [1111, 173, 3, 1],
        [1012, 134, 4, 1],
        [1179, 78, 4, 0],
        [1339, 104, 3, 1],
      ]
  fixed.forEach(([x, y, s, night], i) => {
    const pulse = (0.5 + 0.5 * sin(t * (1.2 + 0.31 * (i % 4)) + i * 2.47)) ** 4
    star(b, x, y, s * (0.52 + 1.28 * pulse), (0.31 + 0.66 * pulse) * (night ? n : 1 - n), '#fffdeb')
  })
  // A passing meteor at night, visible once near dusk, then infrequently.
  const cue = m.meteor
  if (n > 0.18 && cue >= 0 && cue < 1.06) {
    const k = ease(-0.09, 1.24, cue)
    const bx = portrait ? 709 : 1369
    const by = portrait ? 687 : 29
    const len = portrait ? 155 : 206
    alpha(ease(0, 0.17, cue) * (1 - ease(0.5, 1.04, cue)) * n, () => {
      at(bx - len * k, by + 0.72 * len * k - 0.108 * len * k * (1 - k), -0.67, 1, 1, () => {
        const d = Math.min(124, (k + 0.01) * len * 1.18)
        const mist = new Path2D()
        mist.moveTo(0, 0)
        mist.quadraticCurveTo(0.48 * d, -2, d, 4)
        draw(mist, null, grad(0, 0, d, 0, '#ffffff', '#b4cfffbb', '#7399ff00'), 1.8)
        star(b, 0, 0, 6.6, 1, '#fffdef')
      })
    })
  }
}

function water(ctx, m, portrait) {
  const { time: t, night: n } = m
  const b = brush(ctx, n)
  const { at, tone, draw, alpha, grad, oval, glow } = b
  at(portrait ? 300 : 888, portrait ? 956 : 390, -0.004, portrait ? 0.8 : 1, portrait ? 0.83 : 1, () => {
    const light = tone('#ffdf8b', '#edfaff')
    for (let i = 0; i < 61; i++) {
      const age = (t * (0.22 + 0.018 * (i % 4)) + i * 0.613) % 1
      const spot = sin(age * PI) ** 2
      const x = 53 * sin(i * 4.27) + ((i % 4) - 1.5) * 26 + 5 * sin(0.76 * t + 5 * i)
      const y = ((i * 11.919) % 64) + age * 2
      const w = (3 + 12 * spot) * (1 + 0.23 * cos(i * 3.42))
      alpha(spot * (0.35 + 0.53 * (1 - Math.min(1, Math.abs(x) * 0.01))), () => {
        oval(x, y, w, 0.45 + 0.48 * spot, grad(x - w, 0, x + w, 0, '#ffede900', light, '#ffede900'))
        if (i % 11 === 0) at(x, y, 0, 4 * spot, 3 * spot, () => draw(glitter, '#fcf6e5'))
      })
    }
    for (let i = 0; i < 12; i++) {
      const x = 92 + 17.5 * i
      const y = 19 + i * i * 0.103
      const h = 10 + 9 * (0.5 + 0.5 * cos(0.92 * t + i * 4))
      alpha(0.25 + 0.22 * sin(i * 1.36 + t * 1.46), () => {
        for (let a = 0; a < 5; a++)
          oval(x + 0.85 * sin(0.81 * t + a), y + h * a * 0.21, 1.2 - a * 0.13, 1.7 - 0.1 * a, '#ffdc8d')
      })
    }
  })
  const windows = portrait
    ? [
        [478, 965],
        [600, 943],
        [491, 967],
        [292, 1099],
        [327, 1086],
        [681, 954],
        [647, 965],
      ]
    : [
        [1068, 404],
        [1251, 367],
        [1111, 401],
        [887, 556],
        [1101, 535],
        [1177, 528],
        [1312, 399],
      ]
  windows.forEach(([x, y], i) => {
    const r = 5 + 3 * (0.5 + 0.5 * sin(t * 1.25 + i))
    alpha(0.28 + 0.34 * cos(0.89 * t + i * 3.392), () =>
      oval(x, y, r, r, glow(x, y, r, '#fff9cd', '#ffb34800'))
    )
  })
}

// The train runs behind the catenary and between the plant and the hillside.
// The track coordinates are local to the span; no viewport-specific keyframes.
function railway(ctx, m, portrait) {
  const b = brush(ctx, m.night)
  const { at, cut, grad, glow, draw, oval, alpha, tone } = b
  const scale = portrait ? 0.838 : 1
  const { pos, direction } = m.train
  at(portrait ? 423 : 1039, portrait ? 1037 : 484, -0.042, scale, scale, () => {
    const sea = grad(
      -75,
      -1,
      74,
      1,
      '#9775ba00',
      [0.12, tone('#9377b6', '#1b33a9')],
      tone('#8077be', '#1a34ab'),
      [0.885, tone('#707bc6', '#1831a4')],
      '#6d7bc800'
    )
    const wire = tone('#33315c', '#08144f')
    const rail = tone('#222748', '#081039')
    draw('M-75 -18 H74 V1 H-75Z', sea)
    draw('M-68 -14 L61 -16 M-54 -3 L59 -4', null, tone('#937fc159', '#1c36b166'), 1.1)
    draw('M-64 -21 L65 -22 M-64 -18 L65 -19', null, wire, 0.88)
    draw('M-3 -22 V0 M-2 -21 L5 -21 L4 -19', null, wire, 1.3)
    draw('M-76 1 L76 1', null, rail, 3)
    draw('M-85 2 L75 2', null, tone('#584965', '#324292'), 1.3)
    const span =
      'M-249 -23 L147 -23 L140 -16 Q136 -13 126 -9 L125 -6 L109 -3 L106 2 H-213 L-213 -6 L-221 -7 L-224 -13 L-222 -16 L-243 -17Z'
    cut(span, () => {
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
      // Front poles occlude the train as it passes.
      for (let x of [-175, -84, 73]) {
        draw(new Path2D('M' + x + ' 0v-24l9 3v21'), null, rail, 1.3)
      }
    })
  })
}
function sill(ctx, portrait, night) {
  const { tone, grad, draw, at } = brush(ctx, night)
  const x = portrait ? 447 : 1110,
    y = portrait ? 1206 : 635
  const top = portrait ? -87 : -68,
    base = portrait ? -57 : -30
  at(x, y, portrait ? -0.008 : -0.024, 1, 1, () => {
    const boards = grad(
      0,
      top + 7,
      0,
      0,
      tone('#633c42', '#1e2c77'),
      tone('#55323f', '#14205e'),
      tone('#643f4d', '#1e2e74')
    )
    ctx.fillStyle = boards
    ctx.fillRect(-34, top, 110, -top)
    ctx.fillStyle = grad(
      0,
      top,
      0,
      top + 9,
      tone('#ffda8c', '#eefbff'),
      tone('#f99446', '#779be1'),
      tone('#ffb269', '#b6d4ff')
    )
    ctx.fillRect(-34, top, 110, 8.6)
    ctx.fillStyle = grad(
      0,
      base,
      0,
      0,
      ...(portrait
        ? [tone('#87505a', '#283283'), tone('#9f5b5c', '#292e7d')]
        : [tone('#9b585a', '#384fb8'), tone('#a9686b', '#3c50ae')])
    )
    ctx.fillRect(-34, base, 110, -base)
    draw('M-34 ' + (base - 10) + ' H75', null, tone('#33192b', '#071039'), 1.7)
    if (!portrait || !night) {
      const patch = new Path2D()
      patch.moveTo(-34, base)
      patch.lineTo(portrait ? 15 : 34, base)
      patch.lineTo(-34, portrait ? -12 : -3)
      draw(patch, tone('#be665b', '#475cc1'))
    }
    for (const offset of portrait ? [-45, -29, -10] : [-22, -6]) {
      const line = new Path2D()
      line.moveTo(-34, offset + 0.6)
      line.lineTo(66, offset - 0.55)
      draw(line, null, tone('#59233195', '#081a5ab0'), 1.25)
    }
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = grad(-28, 0, 73, 0, 'transparent', [0.21, 'black'], [0.83, 'black'], 'transparent')
    ctx.fillRect(-36, top - 1, 116, 1 - top)
    ctx.fillStyle = grad(0, top - 1, 0, 0, 'transparent', [0.084, 'black'], [0.97, 'black'], 'transparent')
    ctx.fillRect(-36, top - 1, 116, 1 - top)
  })
}
function coffee(ctx, m, portrait) {
  const { time: t, night: n } = m
  const { tone, grad, draw, at, alpha } = brush(ctx, n)
  const x = portrait ? 447 : 1110,
    y = portrait ? 1207 : 636
  const height = portrait ? 1.17 : 1
  at(x, y, 0, portrait ? 0.9 : 1, height, () => {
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
function light(ctx, m, portrait) {
  const { at, alpha, glow, oval } = brush(ctx, m.night)
  const [x, y] = portrait ? [1063, 851] : [1906, 257]
  const heat = 1 - ease(0.015, 0.48, m.light)
  const r = portrait ? 112 : 146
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
function dust(ctx, m, portrait) {
  const { alpha, glow, oval, tone } = brush(ctx, m.night)
  const w = portrait ? 882 : 1110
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
export function outdoors(layer, portrait, under) {
  const skyBox = portrait ? [270, 640, 454, 197] : [892, 0, 505, 211]
  for (const night of [0, 1]) {
    under(night, skyBox, (ctx) => clearSky(ctx, portrait, night))
    under(night, portrait ? [401, 1105, 130, 108] : [1073, 559, 120, 82], (ctx) => sill(ctx, portrait, night))
  }
  layer('moon', skyBox, (ctx, m) => sky(ctx, m, portrait))
  layer('bay', portrait ? [194, 919, 513, 192] : [745, 341, 599, 225], (ctx, m) => water(ctx, m, portrait))
  layer(
    'train',
    portrait ? [202, 1008, 356, 51] : [779, 448, 426, 55],
    (ctx, m) => railway(ctx, m, portrait),
    1.7
  )
  layer('tea', portrait ? [396, 1090, 120, 126] : [1058, 529, 129, 116], (ctx, m) => coffee(ctx, m, portrait))
  layer('light', portrait ? [946, 734, 232, 230] : [1752, 105, 306, 305], (ctx, m) => light(ctx, m, portrait))
  layer(
    'pollen',
    portrait ? [105, 908, 978, 351] : [676, 306, 1234, 378],
    (ctx, m) => {
      ctx.translate(portrait ? 105 : 676, portrait ? 908 : 306)
      dust(ctx, m, portrait)
    },
    0.7
  )
}
