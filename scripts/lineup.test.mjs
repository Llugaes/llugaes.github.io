import test from 'node:test'
import assert from 'node:assert/strict'
import { Lineup } from '../docs/loft/lineup.js'
import { byStation } from '../docs/loft/programs.js?v=15'

const movie = 'steam-1030300'
const trailer = movie + '-pv'
const blade = 'steam-4115450'
const still = 'switch-0100770008dd8000'

test('在同一摞中区分实录和预告，重复放入不改变顺序', () => {
  const pile = new Lineup()
  assert.equal(pile.add(movie), true)
  assert.equal(pile.add(still), false)
  assert.equal(pile.add(trailer), true)
  assert.equal(pile.add(movie), false)
  assert.deepEqual(pile.ids, [movie, trailer])
  assert.equal(pile.first, byStation.get(movie))
  assert.equal(pile.remove(movie), true)
  assert.equal(pile.first, byStation.get(trailer))
  assert.equal(pile.remove(movie), false)
  assert.deepEqual(pile.ids, [trailer])
})

test('调整先后，暂停后恢复，移出最后一盒后重新开始', () => {
  const pile = new Lineup([movie, blade, trailer])
  const notifications = []
  pile.addEventListener('change', () => notifications.push(pile.ids))
  assert.equal(pile.move(blade, 0), true)
  assert.equal(pile.move(blade, -1), false)
  assert.equal(pile.move(still, 0), false)
  assert.equal(pile.move(movie, 3), false)
  assert.deepEqual(notifications, [[blade, movie, trailer]])
  pile.hold(true)
  const restored = new Lineup(pile.ids, pile.paused)
  assert.equal(restored.paused, true)
  assert.deepEqual(restored.ids, [blade, movie, trailer])
  assert.equal(restored.move(blade, 2), true)
  assert.deepEqual(restored.ids, [movie, trailer, blade])
  for (const id of restored.ids) restored.remove(id)
  assert.equal(restored.first, undefined)
  restored.add(trailer)
  assert.equal(restored.paused, false)
})

test('只接受已登记的节目，忽略损坏的会话和过期链接', () => {
  for (const bad of [null, {}, 'x', 3, true]) assert.deepEqual(new Lineup(bad, true).ids, [])
  const pile = new Lineup([still, 'https://example.com/file', null, {}, blade, blade, trailer], 'false')
  assert.deepEqual(pile.ids, [blade, trailer])
  assert.equal(pile.paused, false)
  pile.ids.shift()
  assert.deepEqual(pile.ids, [blade, trailer])
})
