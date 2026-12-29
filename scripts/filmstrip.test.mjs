import test from 'node:test'
import assert from 'node:assert/strict'
import { photographs, reelAt, slideIndex, winding } from '../docs/loft/filmstrip.js'

const a = { id:'steam-3', date:'2025-09-13' }
const b = { id:'steam-2', date:'2025-09-13' }
const c = { id:'steam-1', date:'2025-09-11' }

test('幻灯片与相册同序，同日两张保留原先的次序，更新目录后按照片编号找回', () => {
  const shots = [c,a]
  const ordered = photographs([{shots}, {shots:[]}, {shots:[b]}])
  assert.deepEqual(ordered,[a,b,c])
  assert.deepEqual(shots,[c,a])
  assert.equal(slideIndex([c], c.id),0)
  assert.equal(slideIndex(ordered,c.id),2)
})
test('分享的幻灯片只接受当下相册中的截图编号', () => {
  for (const arg of [null, 'steam-2#x', 'steam-3.webp','//site', 'data:image/png,', '', 'x'.repeat(111), ['steam-2']])
    assert.equal(slideIndex([a,b,{id:arg}],arg),-1)
  assert.equal(slideIndex([a,b,{id:'ps5-photo-001'}], 'ps5-photo-001'),2)
  assert.equal(slideIndex([a,b], 'x'),-1)
  assert.equal(slideIndex([a,b],'steam-18'),-1)
})
test('胶片首尾相接，空相册和单张照片都有明确行为', () => {
  assert.deepEqual(reelAt([],0),[])
  assert.deepEqual(reelAt([a],0),[a,a,a])
  assert.deepEqual(reelAt([a,b,c],0),[c,a,b])
  assert.deepEqual(reelAt([a,b,c],2),[b,c,a])
})
test('拨胶片时半格附近的小抖动不会反复切图，回到原点回原图', () => {
  assert.equal(winding(400,54,0).count,0)
  assert.equal(winding(400,59,0).count,1)
  assert.equal(winding(400,47,1).count,1)
  assert.equal(winding(400,39,1).count,0)
  assert.deepEqual(winding(400,-300,1),{count:-3,offset:0})
  assert.deepEqual(winding(400,0,-3),{count:0,offset:0})
  assert.equal(winding(160,81,0).count,2)
  assert.equal(winding(118,-37,0).count,-1)
})
