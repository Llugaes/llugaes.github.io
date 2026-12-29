import test from 'node:test'
import assert from 'node:assert/strict'
import { byStation } from '../docs/loft/programs.js?v=15'
import { stillFor, readStill, capture, frameStep } from '../docs/loft/stills.js?v=21'

test('a print points to one frame of one particular recording', () => {
  const lengths = { blade:960, sword:660, silk:660, duel:540, sora:464 }
  const recordings = [...byStation.values()].filter(show => show.src)
  assert.equal(recordings.length,5)
  for (const film of recordings) {
    const key = film.src.split('/').at(-1).split('.')[0]
    const count = lengths[key]
    assert.ok(count)
    for (let frame=0; frame<count; frame++) {
      const still = stillFor(film,(frame+.03)/30)
      assert.equal(still.token, key+'-'+frame)
      assert.equal(still.film,film)
      assert.equal(Math.floor(still.time*30),frame)
      assert.deepEqual(readStill(film.gameId,still.token), still)
    }
    assert.equal(readStill(film.gameId,key+'-'+count),null)
    assert.equal(stillFor(film,film.durationSeconds).token,key+'-'+(count-1))
    assert.equal(frameStep(film,0,-22).token,key+'-0')
    assert.equal(frameStep(film,film.durationSeconds,1).token,key+'-'+(count-1))
    const first = frameStep(film,0,1)
    assert.equal(frameStep(film,first.time,-1).token,key+'-0')
    assert.equal(frameStep(film,first.time,1).token,key+'-2')
    assert.equal(stillFor(film,-1),null)
    assert.equal(stillFor(film,Infinity),null)
  }
})
test('only a known personal recording can supply a wall image, never a URL or the other edition', () => {
  const id='steam-1030300'
  const pv=byStation.get(id+'-pv')
  assert.ok(pv.hlsURL)
  assert.equal(stillFor(pv, 1),null)
  assert.equal(readStill(id+'-pv','silk-0'),null)
  for (const value of [null, 0, {}, '..','', 'silk--1','blade-2','silk-01','silk-1.5','silk-1?x','https://other/abc']) {
    assert.equal(readStill(id,value), null)
  }
  assert.equal(readStill(id,'silk-45').stamp,'00:01.50')
  assert.equal(readStill(id,'silk-0').stamp,'00:00.00')
  assert.equal(capture(byStation.get(id), {seeking:true}),null)
  assert.equal(capture(pv, {readyState:4}),null)
})
