import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { prizes, drawPrize } from '../docs/loft/ticket.js'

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

test('坏行、空缓存和旧版评测列表不会中断取票', () => {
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
