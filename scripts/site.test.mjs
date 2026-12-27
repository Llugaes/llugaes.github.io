import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import {
  normalizeJournal,
  latestAuthoredEntries,
  fetchLiveJournal,
  loadFallbackJournal,
  selectGames,
  safeCover,
} from '../docs/content.js'
import { playerHTML, checkActivity, activityKey, postsHTML } from '../docs/loft/feed.mjs'

const documentAt = (name) => new URL('../docs/' + name, import.meta.url)
const library = {
  games: [
    {
      id: 'psn-ab-00',
      title: '同名',
      categories: ['PS5'],
      lastPlayedAt: '2026-02-11',
      review: { content: '正文', postedAt: '2024-07-18', updatedAt: '2026-01-04' },
    },
    { id: 'psn-cd-00', title: '同名', categories: ['PS5'], screenshots: [{ date: '2026-03-01' }] },
    { id: 'steam-1', title: '东亰 <script>', notes: [{ date: '2025-09-08', feeling: '游记' }] },
    { id: 'switch-0112', title: '下一篇', reviews: [{ postedAt: '2026-01-01', content: '  ' }] },
  ],
}
const games = normalizeJournal(library)
const data = {
  version: 1,
  day: '2026-01-02',
  asOf: '2026-01-02T10:00:00Z',
  totalMinutes: 60,
  platforms: [],
  recent: [
    {
      platform: 'psn',
      id: 'CD_00',
      name: '同名',
      minutes: 60,
      partial: true,
      stale: false,
      cover: 'psn-CD_00.webp',
    },
  ],
}

test('按发表时间找到原文，同名版本保持分开，搜索能找到随笔和旧字形', () => {
  assert.deepEqual(
    latestAuthoredEntries(games).map((g) => g.id),
    ['steam-1', 'psn-ab-00']
  )
  assert.equal(selectGames(games, '东京')[0].id, 'steam-1')
  assert.equal(selectGames(games, '游记')[0].id, 'steam-1')
  assert.equal(selectGames(games, '', 'screenshots')[0].id, 'psn-cd-00')
  assert.doesNotMatch(postsHTML(games), /<script>/)
  assert.throws(() => normalizeJournal({ games: [...library.games, library.games[0]] }))
  for (const id of ['psn-01/02', '../', 'steam-1#bad', '<script>', ''])
    assert.throws(() => normalizeJournal({ games: [{ id, title: '测试' }] }))
  assert.equal(safeCover('javascript:alert(1)'), '')
})

test('跨站匹配只认平台与编号，缺失时长、部分记录与未入柜游戏单独显示', () => {
  const html = playerHTML(data, games)
  assert.match(html, /#game=psn-cd-00/)
  assert.doesNotMatch(html, /#game=psn-ab-00/)
  assert.match(html, /部分记录/)
  assert.equal(activityKey({ platform: 'steam', id: '1a' }), '')
  assert.equal(activityKey({ platform: 'other', id: '111' }), '')
  assert.match(playerHTML({ ...data, recent: [], totalMinutes: null }, games), /暂缺时长/)
  const row = { ...data.recent[0], platform: 'steam', id: '999', cover: null, name: '未入柜 < &', stale: true }
  const store = playerHTML({ ...data, recent: [row] }, games)
  assert.match(store, /store\.steampowered\.com\/app\/999\//)
  assert.doesNotMatch(store, /#game=steam-999/)
  assert.match(store, /上次记录/)
  assert.match(store, /未入柜 &lt; &amp;/)
  for (const cover of ['../../file.jpg', 'psn-xx.png', 'psn-CD_00.png?query', 'steam-CD_00.png', 7])
    assert.throws(() => checkActivity({ ...data, recent: [{ ...data.recent[0], cover }] }))
  for (const bad of [{ version: 2 }, { day: '不明' }, { totalMinutes: -1 }, { recent: [null] }])
    assert.throws(() => checkActivity({ ...data, ...bad }))
})

test('实时数据不要求本地存储，缓存破损时仍可读独立快照', async () => {
  const store = {
    getItem() {
      return '{'
    },
    setItem() {
      throw Error('blocked')
    },
  }
  const ok = async () => ({ ok: true, json: async () => library })
  assert.equal((await fetchLiveJournal(ok, store)).mode, 'live')
  assert.equal((await loadFallbackJournal(ok, store)).mode, 'bundled')
  await assert.rejects(() => fetchLiveJournal(async () => ({ ok: false, status: 503 }), store))
  const snapshot = JSON.parse(await readFile(documentAt('journal-fallback.json'), 'utf8'))
  assert.equal(snapshot._snapshot.format, 'loft-1')
  const entries = latestAuthoredEntries(normalizeJournal(snapshot))
  assert.ok(entries.length)
  for (const g of snapshot.games)
    assert.ok(
      Object.keys(g).every((k) => ['id', 'title', 'categories', 'summary', 'cover', 'authoredDate'].includes(k))
    )
})

test('无脚本时仍能读首页，选片、文章封面和房间有本地文件', async () => {
  const page = await readFile(documentAt('index.html'), 'utf8')
  for (const key of ['NOW', 'POSTS', 'REEL']) {
    const fragment = page.split('<!--' + key + '-->')[1].split('<!--/' + key + '-->')[0]
    assert.match(fragment, /<a /)
    for (const item of fragment.matchAll(/<img[^>]+src="([^"]+)"/g)) {
      assert.match(item[1], /^\.\/(?:assets\/journal|loft\/(?:frames|playing))\//)
      await access(documentAt(item[1]))
    }
  }
  assert.match(page, /#album&photo=/)
  assert.match(page, /蛋白单机日历/)
  await access(documentAt('house.html'))
})
