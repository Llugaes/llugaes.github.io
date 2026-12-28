import { createHandSegment, handPose } from '../art-study-room-motion.js?v=11'
import { clamp } from './paint.js'

// Normal play uses the original two independent button queues. The extra
// alternating burst is measured on the same clock as the cat's forward lean.
const burst = [0, 93, 196, 290, 422, 519, 610, 738, 813, 923].map((atMs, i) => ({
  atMs,
  pulseMs: i % 3 === 0 ? 161 : 147,
  hands: [i % 2 ? 'right' : 'left'],
}))

export function controllerTrack(random = Math.random) {
  let start = 320
  let plan = createHandSegment({ random })
  return ({ time, comboAge, pleased }) => {
    const clock = time * 1000
    while (clock >= start + plan.durationMs + plan.pauseAfterMs) {
      start += plan.durationMs + plan.pauseAfterMs
      plan = createHandSegment({ random })
    }
    const fast = comboAge >= 0 && comboAge < 1.08
    const pressure = fast ? handPose(burst, comboAge * 1000) : handPose(plan.events, clock - start)
    const gain = (fast ? 1.48 : 1) * (1 - pleased)
    return { left: pressure.left * gain, right: pressure.right * gain, fast }
  }
}
const n = (v) => Math.round(v * 100) / 100
const turn = (angle, x, y) => 'rotate(' + n(angle) + ' ' + x + ' ' + y + ')'
const move = (x, y) => 'translate(' + n(x) + ' ' + n(y) + ') '

// Anchors are in the original 1199 × 1312 recliner drawing. Fingers inherit
// their wrist motion, and all three contact points inherit the grip's lift.
export function restingPose(m, { left, right }) {
  const {
    inhale,
    leap,
    anticipation,
    tilt,
    beat,
    headX,
    headY,
    lift,
    nuzzle,
    glance,
    earSide,
    rumble,
    down,
    rally,
  } = m
  const pressure = Math.max(left, right)
  const forward = 21 * leap + 8 * anticipation
  const look = 4 * headX - 10 * glance + 14 * earSide * nuzzle
  const nod = 2 * headY + 3.4 * glance - 3 * anticipation - 3.3 * rally + 6 * lift + 6 * earSide * nuzzle
  return {
    recline: turn(0.4 * inhale - 0.85 * anticipation - 1.8 * leap + 0.9 * lift, 840, 1005),
    head:
      move(
        look - forward,
        -6 * inhale + 9 * headY + 18 * down + 10 * rally - 13 * leap - 14 * lift - 7 * glance + 2 * rumble
      ) + turn(2.7 + nod + 1.7 * tilt + 0.72 * beat + 1.7 * m.twitchL - 1.1 * m.twitchR, 836, 434),
    grip:
      move(3 * beat - forward, 3 * pressure - 6 * inhale - 34 * leap - 15 * anticipation - 4 * lift) +
      turn(1.25 * beat + 1.5 * (left - right) - 5 * leap + tilt, 945, 800),
    pad: move(2 * (right - left), 2.2 * (left + right)) + turn(1.15 * (left - right), 655, 750),
    armLeft: turn(4.5 * left, 555, 620),
    armRight: turn(-3.1 * right, 1115, 860),
    fingerLeft: move(2 * left, 19 * left) + turn(3.2 * left, 568, 650),
    fingerRight: move(-2 * right, 17 * right) + turn(-3 * right, 823, 690),
    glint: move(-56 + 76 * headX + 20 * nod + 91 * Math.sin(0.89 * m.time) + 45 * glance, 0),
  }
}

export function recliner(element) {
  const inputs = controllerTrack()
  const parts = {
    recline: 'cat-recline',
    head: 'shades',
    grip: 'grip',
    pad: 'pad-play',
    armLeft: 'paw-left',
    armRight: 'paw-right',
    fingerLeft: 'finger-left',
    fingerRight: 'finger-right',
    glint: 'glint',
  }
  const joints = Object.entries(parts).map(([key, id]) => [key, element.querySelector('#' + id)])
  const reflection = element.querySelector('#reflection')
  const tones = [...element.querySelectorAll('#fur-light feComponentTransfer > *')]
  let previous = {},
    light = -1
  return (m) => {
    const hands = inputs(m)
    const pose = restingPose(m, hands)
    for (const [k, node] of joints) if (previous[k] !== pose[k]) node.setAttribute('transform', pose[k])
    previous = pose
    const action = hands.fast ? 'burst' : m.pleased > 0.1 ? 'purr' : 'playing'
    if (element.dataset.pose !== action) element.dataset.pose = action
    if (light !== m.night) {
      light = m.night
      for (const [i, channel] of tones.entries()) {
        channel.setAttribute('slope', n([1, 0.954, 0.916][i] - light * [0.31, 0.167, 0.028][i]))
        channel.setAttribute('intercept', n(light * [0.023, 0.041, 0.106][i]))
      }
    }
    reflection.setAttribute('opacity', n(clamp(0.31 + 0.23 * m.night + 0.34 * m.screen + 0.21 * hands.right)))
  }
}
