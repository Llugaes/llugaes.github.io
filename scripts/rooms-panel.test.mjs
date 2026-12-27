import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseHomeRoute, homeHash, normalizeHomeContent } from '../docs/home-content.js'

test('旧房间及笔记参数可以往返，未知房间不打开', () => {
  for (const room of ['games', 'films', 'learning', 'tools', 'diary']) {
    const hash = homeHash({ room, note: 'first-note' })
    assert.deepEqual(parseHomeRoute(hash), { room, note: 'first-note' })
  }
  assert.deepEqual(parseHomeRoute('#room=bad'), { room: null, note: null })
})

test('公开房间内容只接受安全链接与真实正文', () => {
  const normalized = normalizeHomeContent({
    version: 1,
    rooms: {
      films: { items: [{ id: 'x', title: '<片>', body: ['正文'] }] },
      learning: { items: [] },
      tools: { items: [] },
      diary: { items: [] },
    },
  })
  assert.equal(normalized.films[0].body[0], '正文')
  assert.throws(() =>
    normalizeHomeContent({
      version: 1,
      rooms: {
        films: { items: [{ id: 'x', title: '片', url: 'javascript:alert(1)' }] },
        learning: { items: [] },
        tools: { items: [] },
        diary: { items: [] },
      },
    })
  )
})

test('旧地址保留 hash 跳回首页，快照脚本不再写旧小屋', async () => {
  const house = await readFile(new URL('../docs/house.html', import.meta.url), 'utf8')
  assert.match(house, /location\.replace\('\.\/'\s*\+\s*location\.search\s*\+\s*location\.hash\)/)
  for (const path of ['#room=games', '#room=tools', '#poster', '#tv']) assert.ok(house.includes(path))
  const script = await readFile(new URL('./snapshot.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(script, /writeFile\(file\('house\.html'\)/)
})
