import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createSeededRandom, handPose, createHandSegment } from '../docs/art-study-room-motion.js'
import { controllerTrack, restingPose } from '../docs/loft/lounge.js'
import { habits } from '../docs/loft/habits.js'
import { TV_CONFIG } from '../docs/art-study-video-config.js'

const site = (name) => readFile(new URL('../docs/' + name, import.meta.url), 'utf8')
test('海湾首页只放分层墨镜蛋白，真实挂画同图放大，电视只取官方视频轨', async () => {
  const html = await site('index.html')
  assert.match(html, /class="panorama"/)
  assert.doesNotMatch(html, /legacy-house|protein-portrait|live-house|protein-player|耳机旁/)
  for (const part of ['recline-body', 'motion-controller', 'motion-arms', 'motion-fingers', 'shades'])
    assert.ok(html.includes('danbai-' + part + '.webp'), part)
  for (const id of ['pad-play', 'paw-left', 'paw-right', 'finger-left', 'finger-right', 'shades'])
    assert.ok(html.includes('id="' + id + '"'))
  assert.match(
    html,
    /class="framed" href="#poster"[^>]*>\s*<span><img src="\.\/assets\/art-study\/sora2-official-portrait.jpg"/
  )
  assert.match(await site('loft/watch.js'), /sora2-official-portrait.jpg/)
  assert.match(TV_CONFIG.hlsURL, /\/4225980\/.*_video\.m3u8/)
})
test('自然按键采用原来的随机手势，停帧不随调用次数推进', () => {
  const sample = controllerTrack(createSeededRandom(190))
  const check = createHandSegment({ random: createSeededRandom(190) })
  for (let i = 0; i < check.durationMs; i += 13) {
    const state = { time: (i + 320) / 1000, comboAge: 5, pleased: 0 }
    const pose = sample(state)
    const original = handPose(check.events, i)
    for (const side of ['left', 'right']) assert.ok(Math.abs(original[side] - pose[side]) < 1e-6, side)
    assert.deepEqual(sample(state), pose)
  }
})

test('轻碰一只后脚只收这一只，尾巴稍后才跟上，离手后恢复原画', () => {
  for (const name of ['far', 'near']) {
    const cat = habits(0, createSeededRandom(999))
    const pose = () => restingPose(cat.step(0), { left: 0, right: 0 })
    const start = pose()
    cat.tickle(name)
    assert.deepEqual(start, pose())
    const other = name === 'far' ? 'near' : 'far'
    cat.step(.11)
    assert.notEqual(pose()[name], start[name])
    assert.equal(pose()[other], start[other])
    assert.equal(pose().tail, start.tail)
    for (let i = 0; i < 18; ++i) cat.step(1 / 60)
    assert.notEqual(pose().tail, start.tail)
    assert.deepEqual(pose(), pose())
    for (let i = 0; i < 93; ++i) cat.step(1 / 60)
    assert.equal(pose().bent, false)
  }
  const cat = habits(1, createSeededRandom(77))
  cat.hold('tail')
  for (let i = 0; i < 240; ++i) {
    const m = cat.step(1 / 60)
    assert.equal(m.footFar + m.footNear, 0)
    assert.ok(m.tail > .2 && m.tail <= 1)
  }
  cat.hold()
  for (let i = 0; i < 90; ++i) cat.step(1 / 60)
  assert.equal(cat.step(0).tail, 0)
})

test('摸头和压手柄跟手转向，快速反向不跳变，松开后手柄回正', () => {
  const cat = habits(1)
  cat.hold('pet', -1)
  cat.guide(-4, -2)
  let before = cat.step(.4)
  assert.ok(before.lean < -.95 && before.pitch < -.95)
  cat.guide(2, 3)
  const still = cat.step(0)
  assert.equal(still.lean, before.lean)
  assert.equal(still.pitch, before.pitch)
  const after = cat.step(.45)
  assert.ok(after.lean > .95 && after.pitch > .95 && after.pleased > .9)
  cat.hold()
  cat.hold('play')
  cat.guide(3, 0)
  assert.ok(cat.step(.38).bank > .95)
  cat.guide(-2, 0)
  assert.ok(cat.step(.38).bank < -.95)
  cat.hold()
  assert.ok(Math.abs(cat.step(.75).bank) < .001)
})
test('在准备出招和抖耳时摸头，往两边蹭的幅度仍然跟手', () => {
  for (const night of [0, 1]) for (const [seed, start, hz] of [[484, 1.8, 20], [12, 1.2, 30], [1108, 6.4, 60]]) {
    for (const direction of [-1, 1]) {
      const cat = habits(night, createSeededRandom(seed))
      const wait = seconds => {
        for (let i = 0; i < Math.round(seconds * hz); i++) cat.step(1 / hz)
      }
      wait(start)
      cat.hold('pet')
      function glide(from, to, steps, settle) {
        for (let i = 1; i <= steps; i++) {
          cat.guide(from + (to - from) * i / steps, 0)
          cat.step(1 / 60)
        }
        wait(settle)
        const { head } = restingPose(cat.step(0), { left: 0, right: 0 })
        return Number(head.match(/rotate\(([^ ]+)/)[1])
      }
      const a = glide(0, -direction, 7, .41)
      const b = glide(-direction, direction, 9, .37)
      assert.ok(direction * (b - a) > 8, JSON.stringify({ night, seed, direction, a, b }))
      cat.hold()
      wait(1.55)
      cat.play()
      assert.ok(cat.step(.08).rally > .9)
    }
  }
})

test('点手柄后连按，左右爪各自带动对应手指，白天和夜里均可触发', () => {
  for (const night of [0, 1]) {
    const actor = habits(night, createSeededRandom(12))
    const hands = controllerTrack(createSeededRandom(18))
    actor.play()
    let left = 0,
      right = 0,
      prev = {}
    for (let i = 0; i < 80; i++) {
      const m = actor.step(1 / 60)
      const input = hands(m)
      if (input.left > 0.7 && !(prev.left > 0.7)) left++
      if (input.right > 0.7 && !(prev.right > 0.7)) right++
      prev = input
      const pose = restingPose(m, input)
      assert.ok(!JSON.stringify(pose).includes('NaN'))
    }
    assert.ok(left >= 3 && right >= 3, JSON.stringify({ left, right }))
    const m = actor.step(0)
    const a = restingPose(m, { left: 1, right: 0 }),
      b = restingPose(m, { left: 0, right: 0 })
    assert.notEqual(a.fingerLeft, b.fingerLeft)
    assert.notEqual(a.pad, b.pad)
    assert.equal(a.fingerRight, b.fingerRight)
    assert.equal(a.head, b.head)
  }
})
