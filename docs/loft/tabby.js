// Fractional poses drive the pointer, printed poses and the skeleton in the action book.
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
export const elevation = 0.278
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
const rotateX = ([x, y, z], angle) =>
  [x, y * cos(angle) + z * sin(angle), z * cos(angle) - y * sin(angle)]
export const rotateYaw = ([x, y, z], angle) =>
  [x * cos(angle) + z * sin(angle), y, z * cos(angle) - x * sin(angle)]
const rotateZ = ([x, y, z], angle) =>
  [x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle), z]
const turnHead = (point, nod, tilt, twist) => rotateYaw(rotateX(rotateZ(point, tilt), nod), twist)
export function headAxes([yaw, arc, tiltBody, nod, tilt, twist]) {
  return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((axis) =>
    rotateYaw(rotateZ(rotateX(turnHead(axis, nod, tilt, twist), -arc), tiltBody), yaw)
  )
}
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
// One signed position per wheel gesture. Trackpad events can extend the next
// landing once without building a queue. Reversals brake in a few frames at
// the current pose and retrace the exact same arc.
export function tumble(delta) {
  let position = 0,
    distance = 0,
    direction = Math.sign(delta) || 1
  let velocity = direction,
    offset = 0,
    blendTime = 0,
    blendLeft = 0,
    landing = direction
  const remainingTurn = () => (landing - position) * direction
  const keptShape = () => remainingTurn() + offset * (blendTime ? smooth(0, blendTime, blendLeft) : 0)
  function input(dy) {
    const sign = Math.sign(dy)
    if (!sign) return
    const shape = keptShape()
    if (sign !== direction) {
      direction = sign
      landing = direction * Math.ceil(position * direction + 0.21)
    } else if (remainingTurn() < 0.52) landing += direction
    else return
    // Wheel input changes the landing immediately. Keep the same tuck and
    // pitch until the cat has had a few frames to settle into the new arc.
    const remaining = remainingTurn()
    offset = shape - remaining
    blendLeft = blendTime = Math.min(0.13, remaining * clips.roll[1] * 0.8)
  }
  function step(dt) {
    const previous = velocity
    velocity += (direction - velocity) * (1 - Math.exp(-dt * 40))
    const travel = (direction * dt + (previous - velocity) / 40) / clips.roll[1]
    position += travel
    distance += Math.abs(travel)
    blendLeft = Math.max(0, blendLeft - dt)
    const done = remainingTurn() <= 1e-7
    const at = done ? +(direction > 0) : position - Math.floor(position)
    return {
      at: position === 0 && !distance && direction < 0 ? 1 : at,
      windup: distance,
      remaining: done ? 0 : Math.max(0, keptShape()),
      done,
    }
  }
  return { input, step }
}
// Symmetric clips use five camera azimuths and three mirrored views.
export function rig(name, frame, dir = 0, phase = {}) {
  const n = clips[name][2],
    looping = ['idle', 'walk', 'run', 'push', 'sit', 'load', 'sleep'].includes(name)
  const t = phase.at ?? frame / (looping ? n : n - 1),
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
  // The spine folds first. The toes and the last few tail joints tuck
  // a beat later. Hold the tuck through consecutive wheel events.
  const windup = phase.windup ?? t,
    remaining = phase.remaining ?? 1 - t
  const wrap = (a, b, c, d) => roll * smooth(a, b, windup) * smooth(1 - d, 1 - c, remaining)
  const ball = wrap(0, 0.123, 0.878, 1)
  const tuck = wrap(0, 0.095, 0.858, 0.994)
  const paws = wrap(0.024, 0.152, 0.868, 0.985)
  const tail = wrap(0.034, 0.177, 0.854, 0.992)
  // Ease into and out of the roll. A second turn carries its speed
  // across the seam. The face appears a little later than the back.
  const edge = 1 - smooth(0.2, 0.56, min(windup, remaining))
  const pitch = a - 0.36 * edge * sin(a) - 0.386 * (1 - cos(a))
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
    0.711 + breath + rise - 0.34 * bend - 0.369 * sleep + 0.033 * sit + (0.142 + 0.263 * both) * high,
    0.341 + stride + 0.155 * bend - 0.15 * sit - 0.12 * high,
  ]
  let rump = [
    -shift * 0.87,
    0.723 +
      0.033 * walk * sin(2 * a + 2.2) +
      run * (0.13 + 0.108 * sin(2 * a + 2.7)) -
      0.337 * max(sit, sleep) +
      0.11 * stretch,
    -0.432 - stride + 0.18 * sit - 0.11 * stretch,
  ]
  let head = [
    shift * 1.32,
    1.236 + breath + rise * 0.84 - 0.47 * bend + 0.125 * sit - 0.619 * sleep + (0.162 + 0.177 * both) * high,
    0.526 + stride + 0.203 * bend - 0.24 * sit + 0.03 * sleep - 0.3 * high,
  ]
  if (hit) {
    head[0] += (both ? 0 : name === 'left' ? -1 : 1) * (0.086 * swat + 0.14 * high)
    rump[1] += 0.06 * swat + 0.067 * high
    rump[2] += 0.049 * swat
  }
  const waist = blend(front, rump, 0.53)
  waist[1] += 0.01 + 0.045 * run * cos(a + 0.8)
  head = blend(head, [0.025, 0.699 + 0.044 * cos(tau * t), 0.283 - 0.044 * sin(tau * t)], tuck)
  front = blend(front, [0, 0.565, 0.041], ball)
  rump = blend(rump, [0, 0.72, -0.242], ball)
  waist[1] = mix(waist[1], 0.87, ball)
  waist[2] = mix(waist[2], -0.155, ball)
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
    let step = (phase < contact ? 1 - (2 * phase) / contact : -cos(PI * swing)) * (0.332 * walk + 0.621 * run)
    let lift = sin(PI * swing) * (0.232 * walk + 0.373 * run)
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
    paw = blend(paw, [sign * 0.211, rear ? 0.292 : 0.336, rear ? -0.051 : 0.133], paws)
    const d = Math.hypot(paw[1] - point[1], paw[2] - point[2])
    const bendKnee = sqrt(max(0.0007, 0.34 * 0.34 - 0.25 * d * d))
    let joint = blend(point, paw, rear ? 0.415 : 0.49)
    joint[2] += (rear ? 0.64 : -0.58) * bendKnee
    joint[0] += sign * (rear ? 0.058 : 0.017)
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
    joint = blend(joint, [sign * 0.251, rear ? 0.485 : 0.451, rear ? -0.288 : 0.065], paws)
    ankle = blend(ankle, [sign * 0.234, 0.37, rear ? -0.25 : 0.242], paws)
    pts.push(point, joint, ankle, paw)
  }
  const sway = 0.19 * sin(a - 0.7) + 0.17 * sin(a * 2 + 0.47)
  const p0 = [rump[0], rump[1] + 0.055, rump[2] - 0.24]
  let p1 = [0.1, 1.084, -1.035],
    p2 = [0.42 + 0.19 * sway, 1.715, -1.218],
    p3 = [0.594 + 0.226 * sway, 1.826 + 0.084 * cos(a), -0.787 + 0.16 * sin(a)]
  const stream = run + 0.084 * walk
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
  p1 = blend(p1, [0.13, 0.264, -0.632], tail)
  p2 = blend(p2, [0.31, 0.128, -0.135], tail)
  p3 = blend(p3, [0.317, 0.338, 0.217 + sin(a) * 0.042], tail)
  for (let i = 0; i < 12; i++) pts.push(curved(p0, p1, p2, p3, i / 11))
  const ear = gate(t, 0.565, 0.632, 0.647, 0.73) * (1 - gait) * (1 - ball) + ball * 0.66
  const heading = (dir * PI) / 4
  const yaw =
    heading - (phase.periodic ? Math.asin(sin(heading)) : heading) * high * (both ? 0.19 : 0.15) +
    spin * tau +
    (name === 'purr' ? tau * smooth(0, 0.99, t) : 0)
  const nod =
    0.09 +
    0.074 * walk * sin(a) +
    0.085 * run * sin(a) -
    0.167 * bend +
    0.058 * sit +
    0.138 * high -
    0.246 * sleep -
    0.69 * tuck
  const tilt =
    0.035 * sin(a) * walk +
    0.097 * dance +
    0.07 * sin(2 * a) * sit +
    0.065 * sleep -
    0.075 * swat * (name === 'left' ? 1 : -1)
  const twist =
    -(0.465 + 0.085 * (1 - gait) + 0.035 * tuck) * sin((dir * PI) / 4) * (1 - 0.47 * high) +
    0.07 * sin(a) * (1 - gait) +
    0.38 * sleep
  for (const s of [-1, 1])
    pts.push(turnHead([s * (0.476 + 0.057 * ear), 0.763 - 0.133 * ear, -0.027], nod, tilt, twist)
      .map((v, i) => v + head[i]))
  const turnAngle = flop * 1.61
  const spinCenter = 0.687
  const arc = pitch * roll
  const bounce = 0.114 * ball * Math.sin(PI * t) ** 2
  const jump = bounce - flop * 0.19
  const orient = ([x, y, z]) => {
    // Rotate in the sagittal plane before choosing the camera azimuth.
    const point = rotateZ(rotateX([x, y - spinCenter, z], -arc), turnAngle)
    point[1] += spinCenter + jump
    return rotateYaw(point, yaw)
  }
  const blink = gait || hit ? 0 : gate(t, 0.59, 0.62, 0.637, 0.68)
  const lid = max(
    blink * (1 - roll),
    turn,
    flop,
    sleep,
    stretch * 0.78,
    roll * gate(t, 0.057, 0.12, 0.24, 0.37)
  )
  const open = name === 'call' ? gate(t, 0, 0.31, 0.56, 0.96) : 0.36 * run + 0.72 * high
  const points = pts.map((p) => orient(p))
  const angles = [yaw, arc, turnAngle, nod, tilt, twist]
  return { points, axes: headAxes(angles), angles, lid, open, ear, ball, flop, yaw, arc, crouch: sleep, high, swat, gait, sit }
}
// The sprite is centred on its body, while the pointer is anchored to a toe.
// For a pounce, the two paws enclose the point, so use their midpoint.
const targets = new Map()
export function contactPoint(key, dir, at, periodic = false) {
  const token = key + '/' + dir
  const cache = Number.isInteger(dir) && at === undefined && !periodic
  if (cache && targets.has(token)) return targets.get(token)
  const { points } = rig(key, impactFrame[key], dir, { at, periodic })
  const toe = key === 'both' ? blend(points[7], points[11], 0.5) : points[key === 'right' ? 11 : 7]
  const [x, y] = project(toe)
  const anchor = [x - 0.5, y - 0.5]
  if (cache) targets.set(token, anchor)
  return anchor
}

export function project([x, y, z]) {
  return [0.5 + x / span, 0.5 - ((y - center) * cos(elevation) - z * sin(elevation)) / span]
}
