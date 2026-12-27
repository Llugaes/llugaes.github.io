import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { actions, pose } from '../docs/loft/puppet.js'
import { round, prizes, drawPrize, duration, goal } from '../docs/loft/round.js'

test('各动作的连续姿态有四肢和尾链，八向移动不会令骨骼越出画布', () => {
  for (const [key, [, length]] of Object.entries(actions)) {
    for (let i = 0; i < 8; i++)
      for (let n = 0; n <= 20; n++) {
        const angle = (i * Math.PI) / 4,
          t = (n / 20) * length
        const m = pose(key, t, Math.cos(angle), Math.sin(angle))
        assert.equal(m.paws.length, 4)
        assert.equal(m.tail.length, 15)
        for (const p of [m.head, m.base, m.neck, m.shoulder, ...m.tail, ...m.paws.flatMap((f) => f.chain)]) {
          assert.ok(
            p.every((a) => Number.isFinite(a) && Math.abs(a) < 113),
            key + ' ' + p
          )
        }
      }
  }
})

test('接满五张即停，刺球打断连击，超时后可另开一局', () => {
  const a = round(() => 0.63)
  let hit = false
  for (let step = 0; step < 6000 && !a.state().result; step++) {
    a.steer(a.state().drops[0]?.x ?? 0.5)
    a.step(1 / 60)
    if (a.state().events.some((e) => e.type === 'bump')) {
      hit = true
      assert.equal(a.state().combo, 0)
      assert.ok(a.state().caught > 0)
    }
  }
  assert.ok(hit)
  assert.equal(a.state().caught, goal)
  assert.equal(a.state().result, 'won')
  const end = a.state().time
  a.step(1)
  assert.equal(a.state().time, end)
  const b = round(() => 0.73)
  b.steer(0)
  for (let i = 0; i <= duration * 60 + 2; i++) b.step(1 / 60)
  assert.equal(b.state().result, 'lost')
  assert.equal(b.state().caught, 0)
  assert.equal(b.state().time, duration)
})

test('抽评测保留原始索引和文章编号，跳过空稿，不公布正文', () => {
  const doc = {
    mode: 'live',
    payload: {
      games: [
        {
          id: 'steam-17',
          title: '主题甲',
          review: { content: ' ' },
          reviews: [{ id: 'a&b', content: '剧情' }],
        },
        { id: 'steam-19', title: '主题乙', review: { content: '正文' } },
        { id: 'steam-16', title: '没有评测', notes: [{ title: '随笔' }] },
      ],
    },
  }
  assert.equal(prizes(doc).length, 2)
  const memory = []
  const one = drawPrize(doc, memory, () => 0)
  assert.match(one.href, /#game=steam-17&read=1&post=a%26b$/)
  assert.doesNotMatch(JSON.stringify(one), /剧情/)
  assert.equal(drawPrize(doc, memory, () => 0).id, 'steam-19')
  assert.equal(drawPrize(null, []).archive, true)
})

test('精简快照只提供游戏盒链接，缺数据时仍可看游历', async () => {
  const payload = JSON.parse(
    await readFile(new URL('../docs/journal-fallback.json', import.meta.url), 'utf8')
  )
  const list = prizes({ mode: 'bundled', payload })
  assert.ok(list.length)
  assert.ok(list.every((row) => !row.article && !row.live && row.href.endsWith('#game=' + row.id)))
})

test('坏行、空缓存和旧版评测列表不会中断领奖和取票', () => {
  for (const snapshot of [
    {},
    { payload: { games: false } },
    { payload: { games: [null, { id: 'a', title: 'A', reviews: {} }] } },
  ]) {
    assert.equal(drawPrize(snapshot, []).archive, true)
  }
  const one = drawPrize(
    {
      mode: 'live',
      payload: { games: [{ id: 'a', title: 'A', review: { content: 'x', postedAt: 42 }, reviews: {} }] },
    },
    []
  )
  assert.equal(one.id, 'a')
  assert.equal(one.date, '')
})
