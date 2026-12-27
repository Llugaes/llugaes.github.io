import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { clips, contactPoint, impactFrame, project, rig, viewsFor } from '../docs/loft/tabby.js'
import { directionOf, frameAt, slot } from '../docs/loft/sprites.js'
import { firstFrame, firstFrames, firstColumns, firstSize } from '../docs/loft/arrival.js'

const file = (path) => new URL('../docs/' + path, import.meta.url)
const directions = [0, 1, 2, 3, 4, -3, -2, -1]

test('八向转身有防抖，静止保留朝向', () => {
  for (const d of directions) {
    const angle = (d * Math.PI) / 4
    assert.equal(directionOf(Math.sin(angle), Math.cos(angle), 0), d)
    assert.equal(directionOf(0, 0, d), d)
    for (const lean of [-0.47, 0.47])
      assert.equal(directionOf(Math.sin(angle + lean), Math.cos(angle + lean), d), d)
  }
})

test('动作册与首页共享同一组帧，每个姿态在图集内且各关节位置有效', async () => {
  assert.equal(Object.keys(clips).length, 17)
  for (const [key, [, seconds, n]] of Object.entries(clips)) {
    const image = await readFile(file('loft/poses/' + (key === 'load' ? 'sit' : key) + '.webp'))
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    assert.equal(image.toString('ascii', 12, 16), 'VP8X')
    assert.equal(1 + image.readUIntLE(24, 3), 1760)
    assert.equal(1 + image.readUIntLE(27, 3), Math.ceil((viewsFor(key) * n) / 10) * 176)
    const addressed = new Set()
    for (const d of directions) {
      for (let i = 0; i < n; ++i) {
        const frame = frameAt(key, ((i + 0.5) * seconds) / n)
        assert.equal(frame, i)
        const { kind, angle, reflected, col, row } = slot(key, i, d)
        const token = kind + '/' + row + '/' + col + '/' + reflected
        assert.ok(!addressed.has(token), token)
        addressed.add(token)
        assert.ok(row * 10 + col < n * viewsFor(key))
        const { points } = rig(kind, i, angle)
        assert.equal(points.length, 34)
        assert.ok(points.every((joint) => project(joint).every((v) => v > 0 && v < 1)))
      }
    }
  }
})

test('冷启动只拿到首图也能走跑、拖盒、滚动，在出爪的准确帧击中目标', async () => {
  const image = await readFile(file('loft/poses/first.webp'))
  assert.equal(image.toString('ascii', 8, 12), 'WEBP')
  assert.equal(1 + image.readUIntLE(24, 3), firstColumns * firstSize)
  assert.equal(1 + image.readUIntLE(27, 3), Math.ceil(firstFrames.length / firstColumns) * firstSize)
  const pawViews = [-2, -1, 1, 2]
  for (const key of ['idle', 'walk', 'run', 'roll', 'push', 'sit', 'load', 'left', 'right', 'both']) {
    const views = key === 'both' ? [-1, 1] : ['left', 'right', 'push'].includes(key) ? pawViews : directions
    for (const view of views) {
      for (let i = 0; i < clips[key][2]; ++i) {
        const { angle } = slot(key, i, view)
        const [src, frame, facing] = firstFrames[firstFrame(key, i, angle)]
        assert.equal(src, key === 'load' ? 'sit' : key)
        assert.equal(facing, angle)
        assert.ok(frame <= i)
        if (i === impactFrame[key]) assert.equal(frame, i)
      }
    }
  }
  const page = await readFile(file('index.html'), 'utf8')
  assert.match(page, /rel="preload"[^>]+poses\/first\.webp/)
})

test('不同按键有各自的发力和落点，掉头后左右爪不会互换', () => {
  for (const dir of directions) {
    for (const [key, frame] of Object.entries(impactFrame)) {
      const { points } = rig(key, frame, dir)
      const ids = key === 'both' ? [7, 11] : key === 'left' ? [7] : [11]
      const paws = ids.map((k) => project(points[k]))
      const anchor = contactPoint(key, dir)
      for (const i of [0, 1])
        assert.ok(Math.abs(paws.reduce((s, p) => s + p[i], 0) / paws.length - anchor[i] - 0.5) < 1e-8)
      for (const id of ids) assert.ok(points[id][1] < 0.16)
    }
    const left = rig('left', 4, dir).points
    const right = rig('right', 4, dir).points
    const both = rig('both', 5, dir).points
    assert.ok(left[7][1] < 0.16 && right[11][1] > 1.2 && right[7][1] < 0.25)
    assert.ok(both[7][1] > 1.39 && both[11][1] > 1.39 && both[7][1] > both[0][1])
  }
})

test('交互在首页生效，地上的盒子直达收藏，旧房间书签有静态落点', async () => {
  const page = await readFile(file('index.html'), 'utf8')
  assert.match(page, /canvas data-companion/)
  assert.match(page, /floor-case[^>]*inspect=open/)
  assert.doesNotMatch(page, /玩一局|接卡带|#arcade|house\.html|loft\/(arcade|round|play)\.js/)
  for (const id of ['tv', 'poster', 'room=games', 'room=tools', 'room=films', 'room=learning', 'room=diary'])
    assert.ok(page.includes('id="' + id + '"'))
})
