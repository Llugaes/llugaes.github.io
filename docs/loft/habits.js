import { clamp, ease, mix } from './paint.js'

const { sin, PI, exp } = Math
const pulse = (t, length) => (t > 0 && t < length ? sin((t / length) * PI) ** 2 : 0)
const blink = (u) => ease(0, 0.083, u) * (1 - ease(0.121, 0.269, u))

// The same train position drives both the passing headlights and the cat's
// brief glance away from the game. Alternate directions on successive trips.
function crossing(time) {
  const phase = (time + 4.67) / 16.4
  const trip = (phase % 1) * 16.4
  const direction = Math.floor(phase) % 2 === 0 ? 1 : -1
  const pos = direction === 1 ? 202 - trip * 43.25 : -287 + trip * 43.25
  return { pos, direction }
}

// The clock advances only while the room is on screen. All joints share the
// same progress for the lamp, so reversing midway never creates a second cat.
export function habits(initial, random = Math.random) {
  const between = (a, b) => mix(a, b, random())
  let time = 0,
    railTime = 0,
    station = null,
    light = initial,
    goal = initial,
    previous = initial
  let wink = between(1.9, 3.4),
    double = false,
    flick = between(2, 5),
    left = false
  let tap = between(0.65, 1.3),
    doubleTap = false,
    look = between(1.1, 2.1),
    aimX = 0,
    aimY = 0
  let course = null,
    bankX = 0,
    bankY = 0
  function steer(x, y) {
    course = Number.isFinite(x) && Number.isFinite(y) ? [clamp(x) * 2 - 1, clamp(y) * 2 - 1] : null
  }
  let player = null,
    watchUntil = 0,
    stroke = -10,
    x = 0,
    y = 0,
    headX = 0,
    headY = 0
  let stretch = between(2, 4),
    sway = 0,
    nextSway = between(5, 9),
    earSide = 1,
    glance = 0
  let shootingStar = initial ? 1.3 : Infinity
  let holding
  // Pointer samples set a destination. Only the room clock moves a joint.
  // This keeps a long stroke continuous when the tab or the TV is paused.
  let hand = 0, rub = 0, rock = 0, lean = 1, pitch = 0, bank = 0
  const joints = ['far', 'near', 'tail'].map(name => ({ name, touched: -10, amount: 0 }))
  function guide(h, v) {
    if (holding === 'play') rock = clamp(.5 + h / 2) * 2 - 1
    if (holding === 'pet') {
      hand = clamp(.5 + h / 2) * 2 - 1
      rub = clamp(.5 + v / 2) * 2 - 1
      earSide = hand < 0 ? -1 : 1
    }
  }
  function tickle(name) {
    const joint = joints.find(j => j.name === name)
    if (joint) joint.touched = time
  }
  function reflex(dt) {
    const [far, near, tail] = joints
    const delay = time - Math.max(far.touched, near.touched) - .14
    for (const j of joints) {
      const t = time - j.touched
      // Pull back once, soften, then a smaller twitch. Holding a toe keeps
      // that ankle tucked without triggering a train of artificial clicks.
      const lift = (1 - ease(.13, .46, t)) + .38 * pulse(t - .41, .33)
      const rest = holding === j.name ? .48 + .12 * sin(6 * t) : 0
      const answer = j === tail ? .73 * pulse(delay, .54) + .25 * pulse(delay - .56, .46) : 0
      const goal = Math.max(rest, lift, answer)
      j.amount += (goal - j.amount) * (1 - exp(-dt * (goal > j.amount ? 22 : 11)))
      if (!goal && j.amount < .0003) j.amount = 0
    }
  }
  let scrubbing = false
  let combo = -5,
    nextAttack = 2.37,
    lastLight = -4
  function move(nx, ny) {
    player = [Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny))]
    watchUntil = time + 2.45
  }
  function pet(side = 1) {
    if (time - stroke < 1.32) return
    stroke = time
    earSide = side < 0 ? -1 : 1
    hand = earSide
    rub = 0
    watchUntil = 0
  }
  function play() {
    if (holding === 'pet' || time - combo < 0.48) return
    combo = time
    nextAttack = time + between(4.4, 7.8)
    stroke = -10
    move(-0.96, -0.23)
  }
  function hold(action, side = 1) {
    holding = action
    rock = 0
    if (action === 'pet') {
      combo = -5
      pet(side)
    }
    if (action === 'play') play()
    if (action && action !== 'pet' && action !== 'play') tickle(action)
  }
  function switchTo(dark, instant = false) {
    if (goal !== dark) {
      previous = goal
      lastLight = instant ? -4 : time
      goal = dark
      if (time - stroke < 0.84) stroke = time - 0.84
      watchUntil = 0
      if (!dark) wink = time + between(2.2, 3.6)
      shootingStar = dark ? time + 0.53 : Infinity
    }
    if (instant) {
      scrubbing = false
      light = goal
    }
  }
  function scrub(position) {
    scrubbing = Number.isFinite(position)
    if (scrubbing) light = clamp(position)
  }
  // Move only the train's clock. When released it leaves this exact
  // part of the bridge, at its usual speed, going in the chosen direction.
  function park(position, direction) {
    if (!Number.isFinite(position)) {
      if (station) {
        const {pos, direction} = station
        railTime = (direction===1 ? (202-pos)/43.25 : 16.4+(pos+287)/43.25)-4.67
      }
      station = null
      return
    }
    const current = station || crossing(railTime)
    const target = Math.max(-94,Math.min(94,position))
    station = {pos:Math.max(-172,Math.min(172,current.pos)),direction:direction===-1 ? -1:1,target}
  }
  function step(dt) {
    time += dt
    if (!station) railTime += dt
    else {
      station.pos += (station.target-station.pos) * (1-exp(-dt*23))
      if (Math.abs(station.pos-station.target)<.03) station.pos = station.target
    }
    reflex(dt)
    lean += (hand - lean) * (1 - exp(-dt * 13))
    pitch += (rub - pitch) * (1 - exp(-dt * 11))
    bank += (rock - bank) * (1 - exp(-dt * 12))
    if (holding === 'pet') stroke = Math.max(stroke, time - .55)
    if (holding === 'play' && time - combo >= 1.06) play()
    if (!scrubbing && light !== goal) light = clamp(light + (goal ? dt / 1.16 : -dt / 1.02))
    const night = ease(0, 1, light)
    const follow = 1 - exp(-dt * (course ? 5.25 : 2.83))
    bankX += ((course?.[0] || 0) - bankX) * follow
    bankY += ((course?.[1] || 0) - bankY) * follow
    if (time > shootingStar + 1.14) shootingStar = time + between(10.2, 19.7)
    // On a long session the lamp changes the room, not the game. Anticipate
    // the next button run with a forward lean, then spring back on impact.
    if (time >= nextAttack) {
      if (time - stroke > 1.52) combo = time
      nextAttack = time + between(4.3, 7.5) - 0.83 * night
    }
    // Ease the idle pose out as the chin rises. The next attack can still
    // pass on the clock, but its wind-up shouldn't fight a hand on the head.
    const p = time - stroke
    const pleased = ease(0, 0.18, p) * (1 - ease(0.84, 1.42, p))
    const toward = 1 - pleased
    const anticipation = ease(0.59, 0, nextAttack - time) * toward
    const down = 0.086 * night + 0.182 * anticipation + 0.077 * pulse(time - combo - 0.53, 1.08)
    const flinch = 0.67 * pulse(time - lastLight, 0.308)

    if (time > wink + 0.3) {
      wink = time + (double ? 0.036 : between(3.25, 7.45))
      double = !double && random() < 0.26
    }
    if (time > flick + 0.7) {
      flick = time + between(3.2, 8.7)
      left = random() < 0.51
    }
    if (time > tap + 0.51) {
      tap = time + between(0.55, 2.37)
      doubleTap = random() < 0.54
    }
    if (time > stretch + 1.85) stretch = time + between(3.3, 8.4)
    if (time > nextSway) {
      sway = time
      nextSway = time + between(5.2, 10.5)
    }
    if (time > look) {
      const r = random()
      aimX = r < 0.38 ? -0.89 : r < 0.65 ? 0.24 : -0.17
      aimY = r < 0.28 ? 0.12 : r < 0.58 ? -0.43 : 0
      look = time + between(1.1, 3.75)
    }
    const watching = !station && player && time < watchUntil
    const train = station ? {pos:station.pos,direction:station.direction} : crossing(railTime)
    const distance = -train.direction * (train.pos + 8)
    const passing = ease(3, 15, distance) * (1 - ease(48, 70, distance))
    const interest = station ? toward : watching || time - combo < 1.2 || p < 1.5 ? 0 : passing * toward
    glance += (interest - glance) * (1 - exp(-dt * 8))
    if (!interest && glance < 0.00001) glance = 0
    const lookX = watching ? player[0] : mix(aimX, -1, interest)
    const lookY = watching ? player[1] : mix(aimY, -0.36 + train.direction * 0.12, interest)
    x += (lookX * toward - x) * (1 - exp(-dt * 14))
    y += (lookY * toward - y) * (1 - exp(-dt * 14))
    headX += (x - headX) * (1 - exp(-dt * 4.3))
    headY += (y - headY) * (1 - exp(-dt * 4.3))
    const u = time - combo
    const leap = pulse(u, 0.63) * toward
    const rally =
      (pulse(u, 0.16) + pulse(u - 0.19, 0.16) + pulse(u - 0.42, 0.2) + 0.92 * pulse(u - 0.75, 0.21)) * toward
    const buttons = Math.max(
      1.56 * rally,
      (pulse(time - tap, 0.22) + (doubleTap ? pulse(time - tap - 0.235, 0.21) : 0)) * toward * (1 - glance)
    )
    const ear = (t) => pulse(t, 0.16) - 0.41 * pulse(t - 0.16, 0.21) + 0.2 * pulse(t - 0.37, 0.19)
    const twitch = ear(time - flick) * (1 - 0.44 * down) * toward
    const inhale =
      (sin(time * 1.84 + 0.22 * sin(time * 0.8)) + 0.11 * sin(time * 3.68)) * (1 - down) +
      (sin(time * 1.34) + 0.15 * sin(time * 2.68 + 0.45)) * down
    const ears = (k) =>
      (left === k < 0 ? twitch : 0) +
      ear(p - (earSide === k ? 0.06 : 0.25)) * (1 - 0.46 * down) +
      (previous === 1 ? ear((0.46 - light) * 1.25) : 0)
    const lid = Math.max(u < 1 ? 0 : blink(time - wink), flinch, pleased)
    const nuzzle = pleased * (1 - 0.78 * down)
    const beat = sin(time * 2.18 + 0.45 * sin(time * 0.78))
    const screen =
      0.29 +
      0.11 * sin(3.7 * time + 0.55 * sin(time * 2.1)) +
      0.074 * sin(6.3 * time) +
      0.28 * leap +
      0.13 * rally +
      0.18 * anticipation
    return {
      footFar: joints[0].amount,
      footNear: joints[1].amount,
      tail: joints[2].amount,
      lean, pitch, bank,
      comboAge: u,
      screen,
      bankX,
      bankY,
      anticipation,
      warm: 0.5 + 0.5 * sin(1.25 * time + sin(time * 0.4)),
      time,
      train,
      glance: glance * toward,
      light,
      night,
      down,
      lid,
      pleased,
      nuzzle,
      earSide,
      meteor: time - shootingStar,
      eyes: [x, y],
      headX,
      headY,
      inhale,
      buttons,
      beat,
      leap,
      rally,
      twitchL: ears(-1) + 0.7 * leap + 0.63 * glance * toward,
      twitchR: ears(1) + 0.38 * leap,
      curl: pulse(time - stretch, 1.85) * (1 - 0.54 * down) + pulse(p - 0.18, 1.55) * (1 - 0.58 * down),
      tilt: Math.sin((time - sway) * 2.28) * pulse(time - sway, 2.75) * toward + 0.34 * leap,
      lift: pulse(p, 1.2) * (1 - 0.68 * down),
      rumble: sin(33 * p) * pleased,
      wake: previous === 1 ? pulse(0.67 - light, 0.67) : 0,
    }
  }
  return { move, pet, play, hold, guide, tickle, steer, switchTo, scrub, park, step }
}
