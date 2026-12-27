import { brush } from './paint.js'
import { pose } from './puppet.js'

const { sin, cos, PI } = Math
const ink = '#2a2039'
const white = '#fff9e9'
const shade = '#aaa0b9'
const tabby = '#837991'
const paw = '#fff3e3'
const squareStar = 'M0 -11 Q1 -2 10 0 Q1 2 0 11 Q-1 2 -10 0 Q-1 -2 0 -11'
function curve(nodes) {
  const line = new Path2D()
  line.moveTo(...nodes[0])
  for (let i = 1; i < nodes.length - 1; i++) {
    const [x, y] = nodes[i],
      [a, b] = nodes[i + 1]
    line.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2)
  }
  line.lineTo(...nodes.at(-1))
  return line
}
function face(b, m, rim) {
  const { at, draw, oval, grad, cut, alpha, ctx } = b
  const { dx, away, close, clock, ears, purr, sleep, dazed, action, t } = m
  const mask = 'M-32 -9 C-30 -25 -9 -28 2 -27 C24 -27 35 -16 35 1 Q38 25 1 26 Q-38 25 -35 -1Z'
  const coat = grad(-4, -26, 4, 28, '#fff9ec', '#eee1e5', '#cdbed1')
  for (const [base, tip, inner] of ears) {
    const p = new Path2D()
    const side = Math.sign(base[0])
    p.moveTo(33 * side, -3)
    p.quadraticCurveTo(tip[0] + 10 * side, tip[1] - 6, tip[0], tip[1])
    p.quadraticCurveTo(15 * side, tip[1] + 7, inner[0], inner[1] + 5)
    p.lineTo(base[0], -5)
    p.closePath()
    draw(p, rim ? white : coat, rim ? white : ink, rim ? 9 : 3.7)
    if (!rim) {
      const hue = away > 0.55 ? '#91829c' : '#f28f92'
      const inner = new Path2D()
      inner.moveTo(29 * side, -11)
      inner.lineTo(tip[0] - side * 1.6, tip[1] + 7.4)
      inner.lineTo(14 * side, -20)
      inner.lineTo(21 * side, -19)
      inner.lineTo(20 * side, -15)
      draw(inner, hue)
    }
  }
  if (rim) return draw(mask, white, white, 9)
  draw(mask, coat)
  cut(mask, () => {
    at(dx * 10 * (1 - away), 0, 0, 1, 1, () => {
      draw(
        'M-6 -30 L0 -11 L6 -31 Q0 -32 -6 -30 M-19 -28 Q-17 -17 -6 -13 L-11 -29 M10 -29 L6 -14 Q16 -18 19 -28Z',
        tabby
      )
    })
    for (const k of [-1, 1])
      at(0, 0, 0, k, 1, () =>
        draw('M35 -10 L24 -5 L36 -4 L40 -12 M36 0 L25 3 L35 7 L39 2 M35 8 L26 11 L33 15Z', '#9789a2')
      )
    if (away > 0) alpha(away, () => draw('M-12 -29 Q-8 -9 0 -7 Q8 -13 9 -30Z', tabby))
    if (away > 0.98) return
    alpha(1 - away, () =>
      at(dx * 11.4, 1.7 + m.dy * 2, m.roll * 0.14, 1 - 0.16 * Math.abs(dx), 1, () => {
        oval(0, 13, 20, 11.5, '#fff8ed')
        for (const k of [-1, 1]) {
          const x = k * 15.2 + dx * 2.2
          oval(k * 22, 7, 5.9, 3.1 + 1.2 * purr, '#f59a95')
          at(x, -3, -0.09 * k, 1, 1, () => {
            if (dazed > 0.56) {
              draw('M5 -4 Q-2 -10 -6 -3 C-10 6 4 9 5 2 Q6 -4 -1 -3 L-1 1', null, ink, 3.3)
            } else if (close > 0.73 || (action === 'right' && k === -1 && m.press > 0.38)) {
              draw(sleep ? 'M-6 2 Q0 6.5 6 2' : 'M-6 2 Q0 -5.5 6 2', null, ink, 3.9)
            } else {
              const h = (1 - close) * (1 + 0.1 * m.wake)
              ctx.scale(1, h)
              oval(0, 0, 7.4, 8.5, grad(0, -3, 0, 7, '#27172c', '#633041', '#ffb634'), ink, 1.5)
              oval(dx * 1.2, -1.2, 4.8, 5.8, '#251627')
              oval(-2.2 + dx, -3.4, 2.65, 2.65, '#ffffff')
              oval(3.3, 2.6, 1.35, 1.4, '#fff2b1')
            }
          })
        }
        if (action === 'cheer' || action === 'call' || purr || action === 'run' || m.press) {
          const open = action === 'call' ? 0.5 + 0.5 * sin(PI * t) : 0.8
          at(0, 9, 0, 1, open, () => {
            draw('M-5 0 Q0 -3 5 0 Q4 10 0 10 Q-5 9 -5 0Z', '#8e3446', ink, 2)
            oval(0, 6, 3.5, 2.8, '#fa9092')
          })
        }
        draw('M-7 7 Q-5 11.5 0 7 Q5 11.5 7 7', null, ink, 2.45)
        draw('M-3 3 Q0 1 3 3 Q2 6 0 6 Q-2 6 -3 3', '#dc797d', '#702b46', 1)
      })
    )
  })
  draw('M-34 -10 Q-44 24 0 26 Q44 25 34 -10 M-14 -25 Q0 -29 14 -25', null, ink, 3.7)
  if (away < 0.56)
    for (const k of [-1, 1]) at(k * 28, 7, 0, k, 1, () => draw('M0 0 L11 -1 M-2 4 L10 7', null, ink, 1.65))
  const shine = 0.78 + 0.15 * sin(clock * 2)
  alpha(shine, () => draw('M-30 -10 L-28 -14 M-11 -22 L-8 -23', null, '#fffdf6', 2.9))
}

const padShape =
  'M-25 -6 Q-23 -14 -13 -12 Q0 -10 13 -12 Q23 -14 25 -6 L29 9 C29 18 20 18 15 10 L10 6 H-10 L-15 11 C-21 19 -30 17 -29 9Z'
export function joypad(b, flash = 0, large = false) {
  const { draw, grad, oval, at } = b
  draw(padShape, grad(0, -11, 0, 13, '#697197', '#39395c', '#252344'), ink, 3.3)
  draw('M-9 -8 Q0 -6 9 -8', null, flash ? '#99fff9' : '#ffcf66', 3.3)
  at(-15, -2, 0, 1, 1, () => draw('M-2 -6 H2 V-2 H6 V2 H2 V6 H-2 V2 H-6 V-2 H-2Z', '#ffefdc'))
  for (const [x, y, c] of [
    [15, -5, '#ffbc44'],
    [20, 0, '#ff7f91'],
    [10, 0, '#6ce1fa'],
    [15, 5, '#92f9cc'],
  ])
    oval(x, y, large ? 2.5 : 2.35, 2.35, c)
  if (large) {
    for (const k of [-1, 1]) oval(k * 6.5, 1, 3.1, 3.1, '#171736', '#a8acce', 0.8)
  }
}
export function cartridge(b, gold = true) {
  const { draw, grad } = b
  draw(
    'M-16 -21 H11 L18 -14 V21 H-18 V-18Z',
    grad(0, -21, 0, 20, ...(gold ? ['#ffe9a3', '#ffb54f', '#e4793f'] : ['#a8d4ff', '#688ae4', '#4955a4'])),
    ink,
    3.2
  )
  draw('M-13 -13 H13 V6 H-13Z', '#333063', ink, 1.7)
  draw('M0 -12 L2 -6 L9 -5 L4 -1 L5 5 L0 2 L-5 5 L-4 -1 L-9 -5 L-2 -6Z', '#ffed95')
  draw('M-12 12 H12 V20 H-12Z', '#682e39')
  draw('M-8 15 V20 M-3 15 V20 M3 15 V20 M8 15 V20', null, '#ffdc8a', 2.7)
  draw('M-11 -18 H6', null, '#fff6bc', 1.9)
}
function item(b, m) {
  const { draw, oval, at } = b
  const { prop, clock, press, action, t } = m
  at(...m.pad, 0.1 * sin(clock * 3) + (action === 'right' ? -1 : 1) * press * 0.16, 1, 1, () => {
    if (prop === 'pad') joypad(b, press)
    if (prop === 'cart') at(0, 0, 0, 1.07, 0.84, () => cartridge(b))
    if (prop === 'book') {
      draw('M0 -11 Q-13 -17 -26 -12 V11 Q-14 9 0 14 Q13 9 26 11 V-12 Q13 -17 0 -11Z', '#ef895b', ink, 3)
      draw('M-22 -10 Q-12 -14 0 -8 Q12 -14 22 -10 V7 Q12 6 0 10 Q-12 6 -22 7Z', '#fff1bd')
      draw('M0 -8 V9 M-17 -4 L-6 -3 M-17 1 L-9 2 M7 -2 L18 -4', null, '#96505a', 2.4)
    }
    if (prop === 'calendar') {
      draw('M-20 -14 H20 V14 H-20Z', '#fff7d6', ink, 3.1)
      draw('M-18 -12 H18 V-5 H-18Z', '#ff765d')
      draw('M-11 -17 V-10 M11 -17 V-10', null, ink, 3.2)
      draw('M0 0 Q6 -6 8 0 Q8 5 0 10 Q-10 4 -8 0 Q-6 -6 0 0', '#f0656c')
    }
    if (prop === 'camera') {
      draw('M-24 -10 H-9 L-5 -15 H8 L11 -10 H24 V12 H-24Z', '#7784a8', ink, 3)
      oval(1, 1, 10, 10, '#284064', '#e6effa', 2)
      oval(4, -2, 4, 4, '#72d6ed')
      oval(-16, -5, 2.8, 2.8, '#ffce67')
      if (t < 0.28) at(-17, -6, 0, 1.35, 1.35, () => draw(squareStar, white))
    }
  })
}
function paint(b, m, rim) {
  const { draw, at, grad, oval, alpha } = b
  const chain = curve(m.tail)
  draw(chain, null, rim ? white : ink, rim ? 23 : 18)
  if (!rim) {
    draw(chain, null, '#d7c9da', 12)
    for (let j = 1; j <= 10; j += 4) draw(curve(m.tail.slice(j, j + 2)), null, tabby, 11.6)
    draw(curve(m.tail.slice(-2)), null, white, 11.6)
  }
  const limb = ({ chain, far, front }) => {
    const path = curve(chain)
    const p = chain[3]
    const shoe = far && m.side ? '#d4bdcb' : paw
    draw(path, null, rim ? white : ink, rim ? 25 : 19)
    if (!rim) draw(path, null, far && m.side ? shade : '#e2d3da', 13)
    oval(...p, front ? 8.5 : 9.7, 7.4, rim ? white : shoe, rim ? white : ink, rim ? 8.4 : 2.8)
  }
  for (const leg of m.paws) if (leg.far || (!leg.front && !m.side)) limb(leg)
  const body = curve([m.base, m.spine, m.shoulder, m.neck])
  draw(body, null, rim ? white : ink, rim ? 51 : 46)
  if (!rim) {
    draw(body, null, grad(...m.neck, ...m.base, white, '#e8deeb', '#b8a9c6'), 39)
    if (m.side)
      for (let k = 1; k <= 2; k++) {
        const [x, y] = k === 1 ? m.base : m.spine
        at(x, y - 14, 0.35 * m.dx, 1, 1, () => draw('M-6 -2 Q0 15 4 -2Z', tabby))
      }
    else oval(m.spine[0], m.spine[1] + 4, 15, 19, white)
  }
  for (const leg of m.paws) if (!leg.far && ((leg.front && !m.prop) || (!leg.front && m.side))) limb(leg)
  at(...m.head, m.roll, 1, 1 - 0.09 * m.belly, () => face(b, m, rim))
  if (m.prop && m.prop !== 'star') {
    if (!rim) item(b, m)
    for (const leg of m.paws)
      if (leg.front) oval(...leg.chain[3], 8.5, 7.8, rim ? white : paw, rim ? white : ink, rim ? 8 : 3.2)
  } else if (m.prop === 'star') for (const leg of m.paws) if (leg.front) limb(leg)
  if (m.ride)
    at(0, 35 + m.rise, -0.026, 1.3, 0.96, () =>
      rim ? draw(padShape, white, white, 9) : joypad(b, true, true)
    )
  if (rim) return
  if (m.sleep > 0.65 || m.dazed > 0.43 || m.action === 'load') {
    if (m.sleep > 0.65) {
      for (let i = 0; i < 2; i++) {
        const a = (m.clock * 0.67 + i * 0.5) % 1
        alpha(sin(a * PI), () =>
          at(m.head[0] + 26 + 8 * a, m.head[1] - 31 - 24 * a, -0.12, 0.66 + a * 0.36, 0.66 + a * 0.36, () => {
            draw('M-5 -6 H5 L-5 6 H5', null, white, 7)
            draw('M-5 -6 H5 L-5 6 H5', null, ink, 3.6)
          })
        )
      }
    } else
      for (let i = 0; i < 6; i++) {
        const a = m.clock * 5 + (i * PI) / 3
        at(m.head[0] + cos(a) * 22, m.head[1] - 36 + sin(a) * 6, 0, 0.52, 0.52, () =>
          draw(squareStar, i % 2 ? '#ffbb43' : white, ink, 2.3)
        )
      }
  }
  if (m.purr > 0.1 || m.leap > 0.08)
    at(m.head[0] + 31, m.head[1] - 33 - 6 * m.purr, 0.33, 1, 1, () => {
      draw('M0 -5 C12 -18 19 -2 0 11 C-19 -2 -12 -18 0 -5Z', '#fc7584', white, 2.9)
    })
}
function bones(b, m) {
  const { at, oval, draw } = b
  function chain(nodes, color) {
    const path = new Path2D()
    nodes.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
    draw(path, null, '#151734', 1.9)
    draw(path, null, color, 1.14)
    for (const p of nodes) oval(...p, 1.55, 1.55, 'white', '#161b30', 0.65)
  }
  chain(m.tail, '#b098ff')
  for (const paw of m.paws) chain(paw.chain, paw.far ? '#ffc078' : '#5dffff')
  chain([m.base, m.spine, m.shoulder, m.neck, m.head], '#ffd942')
  at(...m.head, m.roll, 1, 1 - 0.09 * m.belly, () => {
    for (const ear of m.ears) chain([[0, 0], ...ear], '#40ffaf')
  })
}
export function kitten(ctx, action, seconds, dx, dy, time = seconds, debug = false) {
  const b = brush(ctx, 0),
    m = pose(action, seconds, dx, dy, time)
  const { at, oval, glow, draw } = b
  oval(0, 48, 47, 6, glow(0, 48, 48, '#10132e47', '#10132e00'))
  at(0, -10 * m.dive, m.angle, 1 - 0.17 * m.dive, 1 - 0.19 * m.dive, () => {
    paint(b, m, true)
    paint(b, m, false)
    if (debug) bones(b, m)
  })
  if (m.press > 0.05) {
    const k = action === 'right' ? 1 : -1
    at(k * 37, -9 - 8 * m.press, 0.2, m.press, m.press, () => draw(squareStar, '#ffdd70', white, 2.2))
  }
}
