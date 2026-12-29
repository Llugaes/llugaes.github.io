import test from 'node:test'
import assert from 'node:assert/strict'
import { plans } from '../docs/loft/compositions.js?v=25'
import { screenFit, roll, sideways, lap, turn } from '../docs/loft/blind.js?v=25'

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < .0001, actual + ' ≠ ' + expected)
test('宽屏、方屏、竖屏幕布四角与影片逐一对齐，握把在幕布下沿', () => {
  for (const plan of Object.values(plans)) for (const scale of [.18,.37,.95,1.9,2.6]) {
    const s = screenFit({plan, scale, x:-31, y:-8}, 8)
    assert.ok(s.left < s.hook && s.hook < s.left + s.width)
    assert.ok(s.start >= s.top && s.start <= s.top + s.slope)
    assert.ok(s.pulled > s.rest && s.pulled > s.start + s.height)
    assert.ok(s.width/s.height > 1.76 && s.width/s.height < 1.79)
    const m = s.matrix
    for (const i of [0,1]) for (const j of [0,1]) {
      const x = 720*i, y = 405*j
      const w = m[3]*x + m[7]*y + m[15]
      close((m[0]*x + m[4]*y + m[12])/w, s.left+s.width*i)
      close((m[1]*x + m[5]*y + m[13])/w, s.top+s.slope*(1-i)+s.height*j)
    }
  }
})
test('极端裁切下保持有限矩阵和正数行程', () => {
  for (const plan of Object.values(plans)) {
    const s = screenFit({ plan, scale:.12, x:0, y:-100 }, 85)
    assert.ok(s.matrix.every(Number.isFinite))
    assert.ok(s.width > 0 && s.height > 0 && s.pulled > s.rest)
  }
})
test('松手后从当前高度单调回到端点，低帧率和长时间切出都能收稳', () => {
  for (const start of [0,.001,.31,.88,1]) for (const end of [0,1]) {
    let previous = start
    close(roll(start,end,-.05),start)
    for (const time of [.005,.03,.126,.41,.78,.9,8,215]) {
      const p = roll(start,end,time)
      assert.ok(p >= 0 && p <= 1 && (end ? p >= previous : p <= previous))
      previous = p
    }
    assert.equal(previous,end)
  }
})
test('投影横滑和提起照片互斥，拨盘经过角度边界不会反向跳一圈', () => {
  assert.ok(sideways(-40,20) && sideways(52,-3))
  assert.ok(!sideways(21,45) && !sideways(-7,-62))
  close(turn(Math.PI-.02,-Math.PI+.07),.09)
  close(turn(-Math.PI+.08, Math.PI-.02),-.1)
  assert.equal(turn(null,1),0)
  assert.equal(turn(-1,null),0)
  assert.deepEqual([2,32,1200].map(lap),[8,16,45])
})
