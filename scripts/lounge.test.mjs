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
  assert.match(await site('loft/rooms-panel.js'), /sora2-official-portrait.jpg/)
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
