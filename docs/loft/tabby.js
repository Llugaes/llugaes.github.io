// The same rig is used by the offline renderer and the skeleton in the action book.
// Coordinates are in cat units. Y is up, +Z is the cat's nose, +X its left paw.
export const clips = {
  idle: ['站着等你', 4, 32],
  walk: ['走路', 0.72, 16],
  run: ['快跑', 0.44, 12],
  sit: ['坐下', 4, 32],
  load: ['等待读盘', 3.2, 32],
  lie: ['趴下', 2.1, 32],
  sleep: ['打盹', 3.6, 32],
  wake: ['睡醒', 2.8, 42],
  left: ['左爪', 0.42, 16],
  right: ['右爪', 0.42, 16],
  both: ['两只前爪', 0.52, 20],
  dizzy: ['转晕了', 3.6, 48],
  purr: ['蹭蹭', 2.6, 40],
  stretch: ['伸懒腰', 2.8, 24],
  call: ['喵', 1.1, 28],
  roll: ['打滚', 0.64, 24],
  push: ['推游戏盒', 0.72, 16],
}
export const span = 3.92
export const elevation = 0.242
export const center = 0.96
const { PI, sin, cos, max, min, abs, sqrt } = Math
const tau = PI * 2,
  mix = (a, b, u) => a + (b - a) * u,
  sat = (x) => min(1, max(0, x))
const smooth = (a, b, t) => {
  let f = sat((t - a) / (b - a))
  return f * f * (3 - 2 * f)
}
const gate = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t))
const blend = (a, b, q) => a.map((v, i) => mix(v, b[i], q))
const curved = (a, b, c, d, t) =>
  blend(blend(blend(a, b, t), blend(b, c, t), t), blend(blend(b, c, t), blend(c, d, t), t), t)
// A left jab and a high right swat have different timing. Render those from
// both sides to keep the same paw active even when the cat turns around.
export const viewsFor = (name) => (name === 'left' || name === 'right' ? 8 : 5)
export const impactFrame = { left: 4, right: 8, both: 10 }
export const bones = [
  [0, 1, 2, 3],
  [1, 4, 5, 6, 7],
  [1, 8, 9, 10, 11],
  [3, 12, 13, 14, 15],
  [3, 16, 17, 18, 19],
  [3, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
  [32, 0, 33],
]
// Symmetric clips use five camera azimuths and three mirrored views.
export function rig(name, frame, dir = 0) {
  const n = clips[name][2],
    looping = ['idle', 'walk', 'run', 'push', 'sit', 'load', 'sleep'].includes(name)
  const t = frame / (looping ? n : n - 1),
    a = t * tau
  const run = +(name === 'run'),
    walk = +(name === 'walk' || name === 'push')
  const gait = walk + run,
    push = +(name === 'push')
  const hit = ['left', 'right', 'both'].includes(name)
  const both = +(name === 'both')
  const contact = hit ? impactFrame[name] / (n - 1) : 0
  const swat = hit ? gate(t, contact - 0.221, contact, contact + 0.105, 1) : 0
  const high = hit && name !== 'left' ? gate(t, 0, 0.188, 0.292, contact) : 0
  const reach = hit ? gate(t, contact - 0.23, contact, contact + 0.101, 0.95) : 0
  const roll = +(name === 'roll'),
    dizzy = +(name === 'dizzy')
  const turn = name === 'purr' ? gate(t, 0.05, 0.39, 0.55, 0.98) : 0
  const flop = dizzy * gate(t, 0.29, 0.47, 0.72, 1)
  const spin = dizzy * smooth(0.02, 0.39, t)
  const ball = roll * gate(t, 0.01, 0.21, 0.82, 1)
  const waking = name === 'wake'
  const sleep =
    name === 'sleep' ? 1 : name === 'lie' ? smooth(0.36, 0.91, t) : waking ? 1 - smooth(0.06, 0.39, t) : 0
  const sit =
    name === 'sit' || name === 'load'
      ? 1
      : name === 'lie'
        ? gate(t, 0, 0.32, 0.48, 0.92)
        : waking
          ? gate(t, 0.1, 0.33, 0.47, 0.7)
          : 0
  const stretch = name === 'stretch' ? gate(t, 0, 0.4, 0.7, 1) : waking ? gate(t, 0.49, 0.67, 0.86, 1) : 0
  const bend = stretch + (0.73 + 0.09 * both) * swat + 0.65 * push
  const breath = (gait ? 0 : 1) * (0.022 * sin(a) + 0.007 * sin(2 * a))
  const dance = turn * sin(a * 3)
  const shift = dance * 0.115 + 0.028 * walk * sin(a)
  const rise = 0.039 * walk * sin(2 * a + 0.7) + 0.097 * run * sin(2 * a - 0.25) + 0.115 * run
  const stride = run * 0.117 * cos(a - 0.4)
  let front = [
    shift,
    0.735 + breath + rise - 0.34 * bend - 0.369 * sleep + 0.033 * sit + (0.142 + 0.263 * both) * high,
    0.32 + stride + 0.155 * bend - 0.15 * sit - 0.12 * high,
  ]
  let rump = [
    -shift * 0.87,
    0.723 +
      0.033 * walk * sin(2 * a + 2.2) +
      run * (0.13 + 0.108 * sin(2 * a + 2.7)) -
      0.337 * max(sit, sleep) +
      0.11 * stretch,
    -0.435 - stride + 0.18 * sit - 0.11 * stretch,
  ]
  let head = [
    shift * 1.32,
    1.184 + breath + rise * 0.84 - 0.47 * bend + 0.125 * sit - 0.619 * sleep + (0.162 + 0.177 * both) * high,
    0.605 + stride + 0.203 * bend - 0.24 * sit + 0.03 * sleep - 0.3 * high,
  ]
  if (hit) {
    head[0] += (both ? 0 : name === 'left' ? -1 : 1) * (0.086 * swat + 0.14 * high)
    rump[1] += 0.06 * swat + 0.067 * high
    rump[2] += 0.049 * swat
  }
  const waist = blend(front, rump, 0.53)
  waist[1] += 0.01 + 0.045 * run * cos(a + 0.8)
  head = blend(head, [0.04, 0.62, 0.355], ball)
  front = blend(front, [0, 0.64, 0.21], ball)
  rump = blend(rump, [0, 0.71, -0.205], ball)
  let pts = [head, front, waist, rump]
  for (let i = 0; i < 4; i++) {
    const sign = i % 2 ? -1 : 1,
      rear = i > 1
    const root = rear ? rump : front
    const point = [root[0] + sign * (rear ? 0.19 : 0.183), root[1], root[2]]
    // A lateral walk and a gathered double-suspension gallop have different
    // contact times. The feet move backwards at constant speed during stance.
    let phase = (t + (rear ? (run ? 0.535 : 0.265) : 0) + (i % 2 ? (run ? 0.125 : 0.5) : 0)) % 1
    let contact = run ? 0.32 : 0.603
    let swing = sat((phase - contact) / (1 - contact))
    let step = (phase < contact ? 1 - (2 * phase) / contact : -cos(PI * swing)) * (0.304 * walk + 0.592 * run)
    let lift = sin(PI * swing) * (0.212 * walk + 0.362 * run)
    let paw = [sign * (rear ? 0.218 : 0.195), 0.126 + lift, (rear ? -0.398 : 0.418) + step]
    if (rear) {
      paw = blend(paw, [sign * 0.295, 0.119, 0.057], max(sit, sleep))
      paw[2] -= stretch * 0.185
      paw[2] -= swat * 0.14
    } else {
      paw = blend(paw, [sign * 0.172, 0.125, 0.36], sit)
      paw = blend(paw, [sign * 0.14, 0.129, 0.61], sleep)
      paw = blend(paw, [sign * 0.238, 0.118, 1.115], max(stretch, push * 0.8))
      const active = both || (name === 'left') === (sign === 1)
      if (hit && active) {
        if (name === 'left') {
          const cock = gate(t, 0, 0.091, 0.114, contact)
          paw = blend(paw, [0.329, 0.49, 0.565], cock)
        } else {
          const apex = both ? [sign * 0.893, 1.6, 0.616] : [-0.898, 1.375, 0.813]
          paw = blend(paw, apex, high)
        }
        paw = blend(paw, [sign * (both ? 0.192 : 0.269), 0.135, 1.426], reach)
        paw[1] += 0.076 * gate(t, contact + 0.15, contact + 0.228, 0.785, 0.95)
      } else if (hit) {
        paw[2] += 0.239 * swat + 0.146 * high
        paw[0] += sign * 0.076 * swat
      }
    }
    paw = blend(paw, [sign * 0.17, 0.315, rear ? -0.18 : 0.1], ball)
    const d = Math.hypot(paw[1] - point[1], paw[2] - point[2])
    const bendKnee = sqrt(max(0.0007, 0.34 * 0.34 - 0.25 * d * d))
    let joint = blend(point, paw, rear ? 0.415 : 0.49)
    joint[2] += (rear ? 0.64 : -0.58) * bendKnee
    joint[0] += sign * (rear ? 0.048 : 0.015)
    let ankle = blend(joint, paw, rear ? 0.57 : 0.66)
    ankle[2] -= (rear ? 0.19 : 0.038) * (1 - 0.7 * ball)
    ankle[1] += rear ? 0.002 : 0.008
    if (rear) {
      joint[2] += 0.084
      joint[1] += 0.033
    }
    if ((swat || push || stretch) && !rear) {
      joint[1] += 0.051 * swat
      ankle[1] += 0.021 * (stretch + push)
    }
    pts.push(point, joint, ankle, paw)
  }
  const sway = 0.19 * sin(a - 0.7) + 0.17 * sin(a * 2 + 0.47)
  const p0 = [rump[0], rump[1] + 0.055, rump[2] - 0.24]
  let p1 = [0.065, 1.01, -1.07],
    p2 = [0.56 + 0.385 * sway, 1.73, -1.02],
    p3 = [0.739 + 0.476 * sway, 1.838 + 0.086 * cos(a), -0.85 + 0.148 * sin(a)]
  const stream = run + 0.37 * walk
  p1 = blend(p1, [0, 0.79 + 0.08 * sin(a), -1.065], stream)
  p2 = blend(p2, [0.15 + 0.12 * cos(a), 0.75 + 0.18 * sin(a - 0.9), -1.304], stream)
  p3 = blend(p3, [-0.07 + 0.22 * sin(a), 0.905 + 0.233 * sin(a - 1.36), -1.702], stream)
  const rest = max(sit, sleep)
  p1 = blend(p1, [0.34, 0.15, -0.888], rest)
  p2 = blend(p2, [0.895, 0.12, -0.25], rest)
  p3 = blend(
    p3,
    [
      mix(1.08, 0.472, sleep) + 0.092 * sin(a),
      0.12 + 0.045 * sin(2 * a),
      0.18 + 0.35 * sleep + 0.12 * sin(a),
    ],
    rest
  )
  p1 = blend(p1, [0.21, 0.65, -0.84], ball)
  p2 = blend(p2, [0.29, 0.16, -0.49], ball)
  p3 = blend(p3, [0.33, 0.176, 0.28], ball)
  for (let i = 0; i < 12; i++) pts.push(curved(p0, p1, p2, p3, i / 11))
  const ear = gate(t, 0.565, 0.632, 0.647, 0.73) * (1 - gait)
  const yaw =
    ((dir * PI) / 4) * (1 - high * (both ? 0.85 : dir > 0 ? 0.94 : 0.46)) +
    spin * tau +
    (name === 'purr' ? tau * smooth(0, 0.99, t) : 0)
  const nod =
    0.09 +
    0.074 * walk * sin(a) +
    0.085 * run * sin(a) -
    0.167 * bend +
    0.058 * sit +
    0.138 * high -
    0.246 * sleep
  const tilt =
    0.035 * sin(a) * walk +
    0.097 * dance +
    0.07 * sin(2 * a) * sit +
    0.065 * sleep -
    0.075 * swat * (name === 'left' ? 1 : -1)
  const twist =
    -0.415 * sin((dir * PI) / 4) * (1 - 0.25 * gait) * (1 - 0.67 * high) +
    0.07 * sin(a) * (1 - gait) +
    0.38 * sleep
  const headTurn = (p) => {
    let [x, y, z] = p
    ;[x, y] = [x * cos(tilt) - y * sin(tilt), x * sin(tilt) + y * cos(tilt)]
    ;[y, z] = [y * cos(nod) + z * sin(nod), -y * sin(nod) + z * cos(nod)]
    return [x * cos(twist) + z * sin(twist), y, z * cos(twist) - x * sin(twist)]
  }
  for (const s of [-1, 1])
    pts.push(headTurn([s * (0.495 + 0.07 * ear), 0.706 - 0.052 * ear, -0.025]).map((v, i) => v + head[i]))
  const turnAngle = roll * (smooth(0.075, 0.94, t) * tau) + flop * 1.61
  const spinCenter = 0.72
  const jump = ball * 0.103 - flop * 0.19
  const orient = ([x, y, z], point = true) => {
    const cy = point ? spinCenter : 0
    const ax = x * cos(turnAngle) - (y - cy) * sin(turnAngle)
    const ay = x * sin(turnAngle) + (y - cy) * cos(turnAngle) + cy + (point ? jump : 0)
    return [ax * cos(yaw) + z * sin(yaw), ay, z * cos(yaw) - ax * sin(yaw)]
  }
  const blink = gait || hit ? 0 : gate(t, 0.59, 0.62, 0.637, 0.68)
  const lid = max(blink, turn, flop, sleep, stretch * 0.78, ball)
  const open = name === 'call' ? gate(t, 0, 0.31, 0.56, 0.96) : 0.36 * run + 0.72 * high
  const points = pts.map((p) => orient(p))
  const axes = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ].map((v) => orient(headTurn(v), false))
  return { points, axes, lid, open, ear, ball, flop }
}
// The sprite is centred on its body, while the pointer is anchored to a toe.
// For a pounce, the two paws enclose the point, so use their midpoint.
const targets = new Map()
export function contactPoint(key, dir) {
  const token = key + '/' + dir
  if (!targets.has(token)) {
    const { points } = rig(key, impactFrame[key], dir)
    const toe = key === 'both' ? blend(points[7], points[11], 0.5) : points[key === 'right' ? 11 : 7]
    const [x, y] = project(toe)
    targets.set(token, [x - 0.5, y - 0.5])
  }
  return targets.get(token)
}

export function project([x, y, z]) {
  return [0.5 + x / span, 0.5 - ((y - center) * cos(elevation) - z * sin(elevation)) / span]
}
