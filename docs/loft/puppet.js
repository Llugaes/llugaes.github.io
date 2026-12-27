// Screen-space rig for the small silver tabby. All lengths are in drawing units.
// A paw has an anchor, a bent joint, a wrist and a toe. The far pair is drawn
// behind the body. The same pose works at cursor scale and in the little game.
const { PI, sin, cos, max, min, hypot } = Math
const tau = 2 * PI
const sat = (x) => max(0, min(1, x))
const mix = (a, b, u) => a + (b - a) * u
const point = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)]
const ease = (n) => ((n = sat(n)), n * n * (3 - 2 * n))
const bump = (n) => sin(PI * sat(n)) ** 2
const hold = (u, a, b, c, d) => ease((u - a) / (b - a)) * (1 - ease((u - c) / (d - c)))

// These are beats in the player's own performance, not sampled image frames.
export const actions = {
  idle: ['等你', 4],
  walk: ['慢走', 0.72],
  run: ['快跑', 0.44],
  sit: ['坐下打游戏', 4],
  load: ['读盘', 3.2],
  lie: ['趴下', 2.1],
  sleep: ['打盹', 3.6],
  wake: ['睡醒', 1.24],
  left: ['左爪连按', 0.42],
  right: ['右爪格挡', 0.42],
  both: ['双爪举手柄', 0.52],
  dizzy: ['转晕了', 2.36],
  purr: ['开心蹭蹭', 1.48],
  stretch: ['伸懒腰', 1.84],
  call: ['喵！', 1.1],
  roll: ['翻滚', 0.64],
  carry: ['送游戏盒', 0.76],
  book: ['翻游历', 2.8],
  camera: ['拍照', 2.4],
  calendar: ['看日历', 2.6],
  ride: ['接卡带', 1.6],
  cheer: ['过关', 1.32],
}

export function pose(action, seconds, x = -0.45, y = 1, clock = seconds) {
  const t = seconds / actions[action][1]
  const q = (name) => Number(action === name)
  const stride = q('walk') + q('run')
  const running = q('run')
  const moving = stride + q('carry')
  const ride = q('ride')
  const stretch = q('stretch') * hold(t, 0.02, 0.29, 0.72, 0.99)
  const shake = q('dizzy')
  const dazed = shake * hold(t, 0.2, 0.46, 0.8, 1)
  const sleep = q('sleep') + q('lie') * ease(t * 2) + q('wake') * (1 - ease(t * 2.2))
  const purr = q('purr') * bump(t)
  const wake = q('wake') * bump((t - 0.19) * 1.45)
  const leap = q('cheer') * (bump(t * 2) + 0.82 * bump(t * 2 - 1))
  const press = (q('left') + q('right') + q('both')) * hold(t, 0, 0.18, 0.37, 0.98)
  const belly = max(sleep, dazed)
  const breathing = sin(clock * (sleep ? 1.74 : 2.88))
  const phase = (t % 1) * tau
  const distance = hypot(x, y) || 1
  const faceX = x / distance,
    faceY = y / distance
  const side = moving + (1 - moving) * stretch
  const dx = mix(faceX * 0.36, faceX, side)
  const dy = mix(0.86, faceY, side)
  const away = ease((-dy - 0.15) / 0.59)
  const dive = q('roll') * sin(PI * sat(t))
  const angle = (q('roll') * ease(t) + shake * ease(t * 2.54)) * tau * (x < 0 ? -1 : 1)
  const rise =
    -leap * 18 - wake * 6 - 4 * running * sin(phase * 2) - 3 * stride * (0.5 + 0.5 * cos(phase * 2))
  const bounce = -press * (q('both') ? 12 : -3) - purr * 2.5 - ride * cos(phase) * 1.8
  const torsoY = 17 + rise + bounce + 11 * belly - 2 * breathing + 7 * dive - 8 * stride
  const base = [
    -(22 * dx * side + 6 * dx) + 8 * sleep,
    torsoY + 4 - 7 * stretch - 8 * side * dy + 6 * (1 - side),
  ]
  const shoulder = [18 * dx * side, torsoY - 12 + 20 * side * dy * 0.42 + stretch * 19 + belly * 10]
  const spine = point(base, shoulder, 0.52)
  spine[1] -= 3 + 3.5 * running * cos(phase * 2)
  const neck = [shoulder[0] + dx * 6, shoulder[1] - 7 + side * 5]
  const head = [
    neck[0] + dx * 7 + 7 * sin(phase) * purr - 7 * belly,
    neck[1] - 13 + 7 * side + 8 * belly + 5 * stretch + 2 * breathing - 4 * wake,
  ]
  const roll =
    sin(clock * 2) * 0.036 +
    0.22 * purr * sin(phase * 1.8) +
    0.16 * leap +
    0.14 * dx * running +
    0.19 * belly +
    (q('right') - q('left')) * press * 0.21 +
    0.11 * sin(phase * 2) * dazed
  const ear = 0.27 * bump(((clock + 0.18) % 3.72) * 3.8) + 0.31 * purr - 0.11 * leap + 0.32 * sleep
  const ears = [-1, 1].map((k) => {
    const root = [k * 21, -15]
    const tilt = ear * (k === 1 ? 1 : 0.6) + 0.29 * running
    return [root, [k * (28 + 14 * tilt), -39 + 21 * tilt + k * 2], [k * 7, -23]]
  })
  const tail = [base]
  const wag = 0.6 * sin(clock * 3.9) + 0.2 * sin(clock * 6.13)
  // Rotate successive links with a delayed phase. A sprint lifts the tip,
  // while a sleeping cat tucks the tail across the cushion.
  for (let i = 0; i < 14; i++) {
    const u = (i + 0.5) / 14
    const a = mix(
      0.36 - 1.03 * u - 1.44 * u ** 2 + 0.51 * wag * u,
      -0.14 - (1.02 - 0.38 * running) * u + 0.39 * sin(phase - 4 * u) - 0.45 * dy,
      side
    )
    const dir = dx >= 0.03 ? -1 : 1
    let vx = dir * cos(a) * (1 - 0.68 * side * (1 - Math.abs(dx)))
    let vy = sin(a) - 0.48 * side * dy
    const rest = u * 3.39 - 0.69 + sin(clock * 1.7 - u) * 0.12
    vx = mix(vx, cos(rest), belly)
    vy = mix(vy, sin(rest) * 0.72, belly)
    const last = tail.at(-1)
    tail.push([last[0] + vx * 4.25, last[1] + vy * 4.25])
  }
  const pad = [dx * 12, 21 + bounce + rise + belly * 12 + breathing - q('both') * press * 8]
  const paws = []
  for (let i = 0; i < 4; i++) {
    const front = i >= 2
    const sign = i % 2 ? 1 : -1
    const far = dx * sign > 0
    const anchor = front ? shoulder : base
    const f = phase + (front ? 0 : PI * (running ? 1.13 : 0.83)) + (i % 2 ? (running ? 0.78 : PI) : 0)
    const extend = (front ? 8 : -7) + sin(f) * (running ? 30 : 15)
    const stepY = max(0, cos(f)) * (running ? 15 : 10)
    const gait = [
      anchor[0] + dx * extend - dy * sign * 9,
      41 + 0.28 * extend * dy + 2.75 * sign * dx - stepY - (running ? 6 * (1 + cos(phase * 2)) : 0),
    ]
    let toe = front ? [pad[0] + sign * 24, pad[1] + 1] : [sign * 17, 41 + rise + 1.4 * sign * leap]
    if (front) {
      if ((q('left') && sign < 0) || (q('right') && sign > 0)) {
        toe[0] += sign * 8 * press
        toe[1] -= 20 * press
      }
      if (q('idle')) toe = [sign * 13, 40 - breathing]
      if (q('stretch')) toe = [sign * 15 + dx * 17 * stretch, 41]
      if (q('cheer')) toe = [sign * (23 + 16 * leap), 14 - 39 * leap]
      if (q('ride')) toe = [sign * 20, 16 + bounce]
      if (q('purr')) toe[1] -= 14 * purr
      if (q('carry')) toe = [pad[0] + sign * 22, pad[1] + 5]
    }
    if (moving && !(front && q('carry'))) toe = gait
    if (belly) toe = point(toe, [sign * (front ? 16 : 20) + (front ? -7 : 7), 42], belly)
    if (ride && !front) toe = [sign * 15, 28 + bounce]
    const root = [anchor[0] + (side ? -dy : 1) * sign * 8, anchor[1]]
    const elbow = point(root, toe, 0.48)
    elbow[0] += side ? (front ? -7 : 9) * dx : sign * (front ? 5 : 6)
    elbow[1] -= moving && !front ? 5 : 0
    const wrist = point(elbow, toe, 0.62)
    wrist[0] -= moving ? dx * 4 : 0
    paws.push({ front, far, sign, chain: [root, elbow, wrist, toe] })
  }
  const close = max(belly, purr, leap, bump(((clock + 0.57) % 3.12) / 0.22), stretch * 0.94)
  const prop = q('carry')
    ? 'cart'
    : q('camera')
      ? 'camera'
      : q('calendar')
        ? 'calendar'
        : q('book')
          ? 'book'
          : q('cheer')
            ? 'star'
            : stride || q('idle') || q('stretch') || ride
              ? ''
              : 'pad'
  return {
    action,
    t,
    clock,
    phase,
    dx,
    dy,
    away,
    side,
    base,
    spine,
    shoulder,
    neck,
    head,
    ears,
    roll,
    tail,
    paws,
    pad,
    prop,
    close,
    rise,
    press,
    leap,
    angle,
    dive,
    sleep,
    dazed,
    belly,
    ride,
    purr,
    wake,
    breathing,
  }
}
