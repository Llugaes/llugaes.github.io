import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import {
  normalizeJournal,
  latestAuthoredEntries,
  fetchLiveJournal,
  loadFallbackJournal,
  selectGames,
  safeCover,
} from '../docs/content.js'
import { playerHTML, checkActivity, activityKey, postsHTML } from '../docs/loft/feed.mjs'
import { habits } from '../docs/loft/habits.js'
import { readPad } from '../docs/loft/controller.js'
import { tint } from '../docs/loft/paint.js'
import { fitsBay } from '../docs/loft/outdoors.js'
import { plans, projection, hitBounds, glassMatrix, surfaceMatrix } from '../docs/loft/compositions.js'

const documentAt = (name) => new URL('../docs/' + name, import.meta.url)

test('首页和各入口按同一个地址加载每个模块，避免多份房间状态', async () => {
  const versions = new Map()
  async function visit(url) {
    const text = await readFile(url, 'utf8')
    const refs = /(?:from\s+|import\s*\(?\s*|src=|href=)['"](\.{1,2}\/[^"'\s?]+\.m?js(?:\?[^"'\s]+)?)['"]/g
    for (const [, ref] of text.matchAll(refs)) {
      const file = new URL(ref, url)
      if (versions.has(file.pathname)) {
        assert.equal(file.search, versions.get(file.pathname), url.pathname + ' → ' + ref)
      } else {
        versions.set(file.pathname, file.search)
        await visit(file)
      }
    }
  }
  await visit(documentAt('index.html'))
  for (const path of ['loft/furniture.js','loft/compositions.js','loft/projector.js','loft/slides.js'])
    assert.ok(versions.has(documentAt(path).pathname), path)
})

test('云层只取当前画幅中解码完成的底图，忽略转屏前的图片和失败请求', () => {
  for (const plan of Object.values(plans)) {
    for (const img of Object.values(plans)) {
      const bitmap = { naturalWidth: img.w, naturalHeight: img.h, complete: true }
      assert.equal(fitsBay(bitmap, plan), plan === img)
      assert.equal(fitsBay({ ...bitmap, complete: false }, plan), false)
      assert.equal(fitsBay({ ...bitmap, naturalWidth: 0 }, plan), false)
    }
  }
})

test('横、方、竖三种画幅的日夜预览均与当前原图对应', async () => {
  const sheet = await readFile(documentAt('loft/bay-preview.css'), 'utf8')
  assert.equal(sheet.match(/data:image\/webp;base64,/g)?.length, 6)
  for (const name of ['day', 'night', 'square', 'square-night', 'tall', 'tall-night']) {
    const original = await readFile(documentAt('loft/bay/' + name + '.webp'))
    const digest = createHash('sha256').update(original).digest('hex')
    assert.ok(sheet.includes('/* ' + name + '.webp ' + digest + ' */'), '请执行 node scripts/bay-preview.mjs 更新预览')
  }
})

test('从天空拖到黄昏可停住，放开后向设定方向继续，摸头和连按持续到松手', () => {
  const cat = habits(0, () => .5)
  const advance = (frames) => {
    let pose
    for (let i = 0; i < frames; i++) pose = cat.step(1/60)
    return pose
  }
  cat.scrub(.42)
  assert.equal(advance(166).light, .42)
  cat.scrub()
  assert.equal(advance(40).light, 0)
  cat.scrub(.76)
  cat.switchTo(1)
  cat.scrub()
  assert.equal(advance(30).light, 1)
  cat.hold('pet')
  assert.ok(advance(193).pleased > .97)
  cat.hold()
  assert.equal(advance(130).pleased, 0)
  cat.hold('play')
  assert.ok(advance(194).comboAge < 1.06)
})

test('标准手柄过滤摇杆漂移，方向键和摇杆合并成一次输入', () => {
  const pad = { axes:[.39,-.26], buttons:Array.from({length:16}, () => ({pressed:false})) }
  assert.deepEqual([...readPad(pad)], [])
  pad.axes = [.84,.42]
  pad.buttons[15].pressed = true
  assert.deepEqual([...readPad(pad)], ['ArrowRight'])
  pad.buttons[0].pressed = true
  assert.deepEqual([...readPad(pad)], ['a','ArrowRight'])
})

test('列车经过时蛋白望向窗外，优先回应摸头和手柄', () => {
  const cat = habits(0, () => 0.5)
  const advance = (frames) => {
    let pose
    for (let i = 0; i < frames; i++) pose = cat.step(1 / 60)
    return pose
  }
  const curious = advance(54)
  assert.ok(curious.train.pos > -55 && curious.train.pos < -20)
  assert.ok(curious.glance > 0.95 && curious.eyes[0] < -0.97 && curious.buttons < 0.04)
  cat.move(1, 0)
  const lookingBack = advance(19)
  assert.ok(lookingBack.glance < 0.1 && lookingBack.eyes[0] > 0.92)
  assert.equal(advance(200).glance, 0)
  const returning = advance(860)
  assert.ok(returning.train.direction === -1 && returning.glance > 0.92)
  cat.play()
  assert.ok(advance(6).rally > 0.5)
  cat.pet()
  assert.equal(advance(14).glance, 0)
  cat.switchTo(1)
  const later = advance(930)
  assert.equal(later.night, 1)
  assert.ok(later.down < 0.3 && later.glance <= 1)
})

test('夜里灯光改变，蛋白继续盯屏、按手柄、回应摸头', () => {
  for (const initial of [0, 1]) {
    const cat = habits(initial, () => 0.5)
    cat.switchTo(1)
    let strokes = 0,
      movement = 0,
      open = 0,
      glow = new Set()
    for (let i = 0; i < 60 * 16; i++) {
      const pose = cat.step(1 / 60)
      assert.ok(pose.down < 0.36)
      if (pose.buttons > 0.56) strokes++
      if (pose.leap > 0.68) movement++
      if (pose.lid < 0.2) open++
      glow.add(pose.screen.toFixed(2))
    }
    assert.ok(strokes > 45 && movement > 10 && open > 818 && glow.size > 32)
    cat.pet(-1)
    const tapped = cat.step(0.14)
    assert.ok(tapped.twitchL > 0.45 && tapped.lid > 0.82)
    assert.ok(cat.step(0.67).curl > 0.3)
    cat.switchTo(0)
    assert.equal(cat.step(1.15).night, 0)
  }
})

test('连按和反向切灯从原进度继续，暂停后按最后一次选择落位', () => {
  const cat = habits(0, () => 0.51)
  for (let i = 0; i < 41; i++) {
    const start = cat.step(0.055 + (i % 4) * 0.009)
    cat.switchTo((i + 1) % 2)
    const after = cat.step(0)
    assert.equal(start.light, after.light)
    assert.equal(start.down, after.down)
  }
  assert.equal(cat.step(1.4).night, 1)
  cat.switchTo(0, true)
  assert.equal(cat.step(0).night, 0)
  cat.move(-3, 2)
  assert.ok(cat.step(0.23).eyes[0] < -0.94)
  cat.pet()
  for (let i = 0; i < 15; i++) {
    cat.step(0.04)
    cat.pet()
  }
  assert.ok(cat.step(0.83).pleased < 0.01)
})

test('横屏、方屏和手机在裁切后保留电视四角、手柄、猫脸、灯和游戏盒', () => {
  for (const [w, h, plan, pos] of [
    [320, 568, plans.tall, '50% 52%'],
    [390, 714, plans.tall, '50% 52%'],
    [390, 620, plans.tall, '50% 68%'],
    [630, 900, plans.tall, '50% 68%'],
    [768, 799, plans.square, '50% 62%'],
    [1024, 750, plans.square, '50% 62%'],
    [980, 700, plans.square, '50% 62%'],
    [844, 435, plans.wide, '50% 63%'],
    [1366, 768, plans.wide, '50% 63%'],
    [1440, 825, plans.wide, '50% 63%'],
    [1861, 940, plans.wide, '50% 63%'],
  ]) {
    const { x, y, scale } = projection(w, h, pos, plan)
    assert.ok(x < 0.01 && y < 0.01)
    const hit = hitBounds(plan)
    for (const [cx, cy] of [hit.face, hit.controller, hit.lamp, hit.box, hit.bridge, hit.tea]) {
      assert.ok(
        x + cx * scale > 0 && x + cx * scale < w && y + cy * scale > 0 && y + cy * scale < h,
        JSON.stringify([w, h, cx, cy])
      )
    }
    const lid = surfaceMatrix(plan.jacket, 120, 159)
    for (const [i, [u, v]] of [[0, 0], [120, 0], [120, 159], [0, 159]].entries()) {
      const q = u * lid[3] + v * lid[7] + lid[15]
      const [px, py] = plan.jacket[i]
      assert.ok(Math.abs((u * lid[0] + v * lid[4] + lid[12]) / q - px) < 1e-6)
      assert.ok(Math.abs((u * lid[1] + v * lid[5] + lid[13]) / q - py) < 1e-6)
    }
    const m = glassMatrix({ x, y, scale, plan })
    const corners = [
      [0, 0],
      [720, 0],
      [720, 405],
      [0, 405],
    ]
    for (const [i, [u, v]] of corners.entries()) {
      const [a, b] = plan.tv[i]
      const div = m[3] * u + m[7] * v + 1
      const left = (m[0] * u + m[4] * v + m[12]) / div
      const top = (m[1] * u + m[5] * v + m[13]) / div
      assert.ok(left >= 0 && left <= w && top >= 0 && top <= h)
      assert.ok(Math.abs(left - (x + scale * a)) < 0.001 && Math.abs(top - (y + scale * b)) < 0.001)
    }
  }
})
test('昼夜插值保留半透明颜色', () => {
  assert.equal(tint('#ff000066', '#0000ff66', 0.5), 'rgba(128,0,128,0.4)')
})

test('白天、关灯期间及深夜按手柄都会触发连按', () => {
  const cat = habits(0, () => 0.73)
  cat.play()
  assert.ok(cat.step(0.08).rally > 0.9)
  assert.ok(cat.step(0.19).leap > 0.9)
  cat.switchTo(1)
  for (const seconds of [0.36, 1.5]) {
    cat.step(seconds)
    cat.play()
    assert.ok(cat.step(0.08).rally > 0.9)
    assert.ok(cat.step(0.19).leap > 0.9)
  }
})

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
  const row = {
    ...data.recent[0],
    platform: 'steam',
    id: '999',
    cover: null,
    name: '未入柜 < &',
    stale: true,
  }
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
      Object.keys(g).every((k) =>
        ['id', 'title', 'categories', 'summary', 'cover', 'authoredDate'].includes(k)
      )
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
