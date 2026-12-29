import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { clips, contactPoint, impactFrame, project, rig, viewsFor, tumble } from '../docs/loft/tabby.js'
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

test('冷启动期间只交接最后一次鼠标落点，移出、切窗、按键或触摸时丢弃', async () => {
  const page = await readFile(file('index.html'), 'utf8')
  const script = page.match(/<script id="loft-pointer">([\s\S]*?)<\/script>/)[1]
  const mount = (fine = true) => {
    const document = Object.assign(new EventTarget(), { documentElement: new EventTarget() })
    const window = new EventTarget()
    const matchMedia = () => ({ matches: fine })
    const setTimeout = (fn) => { window.expire = fn }
    runInNewContext(script, { window, document, matchMedia, AbortController, setTimeout, clearTimeout })
    const move = (clientX, pointerType = 'mouse', buttons = 0) =>
      document.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType, clientX, clientY: 30, buttons }))
    return { window, root: document.documentElement, move }
  }
  const first = mount()
  first.move(20)
  first.move(113)
  assert.deepEqual({ ...first.window.takeLoftPointer() }, { clientX: 113, clientY: 30 })
  assert.equal(first.window.takeLoftPointer, undefined)
  for (const type of ['blur', 'pagehide', 'keydown', 'pointerdown', 'pointerleave', 'touch', 'drag']) {
    const { window, root, move } = mount()
    move(79)
    if (type === 'pointerleave') root.dispatchEvent(new Event(type))
    else if (type === 'touch') move(60, 'touch')
    else if (type === 'drag') move(80, 'mouse', 1)
    else window.dispatchEvent(new Event(type))
    assert.equal(window.takeLoftPointer(), undefined, type)
  }
  const cold = mount()
  cold.window.expire()
  assert.equal(cold.window.takeLoftPointer, undefined)
  assert.equal(mount(false).window.takeLoftPointer, undefined)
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
  assert.match(page, /rel="modulepreload"[^>]+loft\/coat\.js/)
  const pointer = await readFile(file('loft/player.js'), 'utf8')
  assert.match(pointer, /await liveModel/)
  assert.match(pointer, /await fetchPose\('first'\)/)
  // The WebP sheets are a fallback only. Healthy starts do not fetch them.
  assert.doesNotMatch(page, /rel="preload"[^>]+poses\//)
})

test('左右键同节奏高抬下拍，支撑爪留在地上，掉头后左右爪不会互换', () => {
  assert.equal(impactFrame.left, 8)
  assert.equal(impactFrame.right, 8)
  assert.deepEqual(clips.left.slice(1), clips.right.slice(1))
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
    for (let i = 0; i < clips.left[2]; i++) {
      const left = rig('left', i, dir).points
      const right = rig('right', i, -dir).points
      assert.ok(left[11][1] < 0.2 && right[7][1] < 0.2)
      for (const [a, b] of [[0, 0], [4, 8], [5, 9], [6, 10], [7, 11]]) {
        const [x, y, z] = left[a]
        assert.ok(Math.hypot(x + right[b][0], y - right[b][1], z - right[b][2]) < 1e-8)
      }
    }
    for (const [name, paw] of [['left', 7], ['right', 11]]) {
      const raised = rig(name, 4, dir).points[paw]
      const impact = rig(name, impactFrame[name], dir).points[paw]
      assert.ok(raised[1] > 1.3 && raised[1] - impact[1] > 1.2)
      // Side and three-quarter views are used for strikes. A rear-facing
      // camera in the action book foreshortens the same vertical movement.
      if (Math.abs(dir) <= 2) assert.ok(project(impact)[1] - project(raised)[1] > 0.24)
      assert.ok(project(impact)[1] - project(raised)[1] > 0.21)
    }
    const both = rig('both', 5, dir).points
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

test('滚轮朝行进方向翻跟头，轴线穿过左右肩，四肢尾巴在转动前收紧', () => {
  const start = rig('roll', 0, 2)
  const early = rig('roll', 4, 2)
  const mid = rig('roll', 12, 2)
  const end = rig('roll', 23, 2)
  assert.ok(early.ball > 0.99 && mid.ball > 0.99)
  assert.equal(start.ball + end.ball, 0)
  assert.ok(start.points[0][0] > 0 && early.points[0][1] < start.points[0][1] && mid.points[0][0] < 0)
  const extent = (pose) =>
    Math.max(...pose.points.slice(0, 32).map(([x, y, z]) => Math.hypot(x, y - 0.69, z)))
  assert.ok(extent(early) < extent(start) * 0.58)
  for (let i = 0; i < 24; i++) {
    const p = rig('roll', i, 2)
    assert.ok(Math.abs(p.points[4][0] - p.points[8][0]) < 1e-8)
    assert.ok(Math.abs(p.points[4][1] - p.points[8][1]) < 1e-8)
    assert.ok(Math.abs(p.points[4][2] - p.points[8][2]) > 0.3)
  }
  for (let i = 0; i < 34; i++)
    for (let j = 0; j < 3; j++) assert.ok(Math.abs(start.points[i][j] - end.points[i][j]) < 0.0001)
  const forward = rig('roll', 0, 2, tumble(120).step(0.16))
  const backward = rig('roll', 0, 2, tumble(-120).step(0.16))
  assert.ok(forward.axes[2][1] < 0 && backward.axes[2][1] > 0)
  assert.ok(forward.points[0][1] < backward.points[0][1] - 0.4)
})
test('单次 0.64 秒，连滚跨圈不展开，滚到一半换向不重启动作', () => {
  assert.deepEqual(clips.roll.slice(1), [0.64, 24])
  for (const dy of [-120, 120]) {
    const single = tumble(dy)
    const a = single.step(0.18),
      b = single.step(0.18)
    assert.equal(Math.sign(b.at - a.at), Math.sign(dy))
    assert.equal(single.step(0.279).done, false)
    assert.equal(single.step(0.001).done, true)
    const back = tumble(dy)
    const before = back.step(0.28)
    back.input(-dy)
    assert.equal(before.at, back.step(0).at)
    const braking = back.step(0.012)
    assert.ok(Math.abs(braking.at - before.at) < 0.025)
    assert.equal(Math.sign(back.step(0.12).at - before.at), -Math.sign(dy))
    assert.ok(back.step(0.22).done)
    const stream = tumble(dy)
    stream.step(0.35)
    for (let i = 0; i < 50; i++) stream.input(dy)
    const p = stream.step(0.2899),
      q = stream.step(0.0002)
    const f = rig('roll', 0, 2, p),
      g = rig('roll', 0, 2, q)
    assert.ok(f.ball === 1 && g.ball === 1)
    for (let i = 0; i < f.points.length; i++)
      for (let j = 0; j < 3; j++) assert.ok(Math.abs(f.points[i][j] - g.points[i][j]) < 0.01)
    assert.ok(stream.step(0.64).done)
  }
})
test('备用连续整圈与首图都保留五个方向的过零收身姿势', async () => {
  const image = await readFile(file('loft/poses/roll-loop.webp'))
  assert.equal(1 + image.readUIntLE(24, 3), 1760)
  assert.equal(1 + image.readUIntLE(27, 3), 12 * 176)
  for (let d = 0; d < 5; d++) {
    for (const i of [0, 23]) {
      const args = firstFrames[firstFrame('roll-loop', i, d)]
      assert.equal(args[1], i)
      assert.equal(args[2], d)
      assert.equal(rig(...args).ball, 1)
    }
  }
})

test('滚到快落地时反向或续滚，输入本身不会改动已经画出的姿势', () => {
  for (const dy of [-120, 120]) {
    for (const next of [dy, -dy]) {
      const roll = tumble(dy)
      const before = roll.step(0.6)
      roll.input(next)
      const after = roll.step(0)
      assert.equal(after.at, before.at)
      const first = rig('roll', 0, 2, before)
      const second = rig('roll', 0, 2, after)
      assert.ok(Math.abs(first.ball - second.ball) < 1e-9)
      for (const [i, point] of first.points.entries())
        for (const [j, coordinate] of point.entries())
          assert.ok(Math.abs(coordinate - second.points[i][j]) < 1e-9)
      assert.ok(roll.step(1.6).done)
    }
  }
})

test('高举左爪、右爪或双爪时，连续朝向跨过正负半圈仍是同一姿势', () => {
  for (const key of ['left', 'right', 'both']) {
    const before = rig(key, 5, 3.9999, { periodic: true })
    const after = rig(key, 5, -3.9999, { periodic: true })
    const end = [...after.points, ...after.axes]
    for (const [i, point] of [...before.points, ...before.axes].entries())
      for (const [j, coordinate] of point.entries())
        assert.ok(Math.abs(coordinate - end[i][j]) < 0.001)
  }
})
