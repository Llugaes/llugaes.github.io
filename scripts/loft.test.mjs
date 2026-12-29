import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { JOURNAL_BASE, normalizeJournal } from '../docs/content.js'
import { channels, featured, byId, byStation, stationId, live } from '../docs/loft/programs.js?v=15'
import { books, art, routing, photoPath, jacket, selectBooks, gameKey } from '../docs/loft/collection.js'
import { manuscript, originalArticle } from '../docs/loft/manuscript.js'

const local = (file) => new URL('../docs/' + file, import.meta.url)
const snapshot = JSON.parse(readFileSync(local('journal-fallback.json'), 'utf8'))
const backup = { payload: snapshot, games: normalizeJournal(snapshot), mode: 'bundled' }

test('频道可逆，同一游戏的实录和 PV 分开，书架优先实录', () => {
  assert.equal(byStation.size, channels.length)
  assert.equal(channels[0].gameId, 'steam-4225980')
  assert.equal(channels[0].startSeconds, 32)
  assert.equal(channels[1].gameId, 'steam-4115450')
  assert.equal(channels[1].durationSeconds, 32)
  assert.equal(channels.filter((s) => s.src).length, 5)
  assert.equal(featured.filter((s) => s.hlsURL).length, 16)
  assert.equal(new Set(featured.map((s) => s.gameId)).size, 20)
  assert.ok(byId.size >= 457)
  assert.equal(byId.get('steam-1030300').src, './loft/replays/silk.mp4')
  assert.ok(byStation.get('steam-1030300-pv').hlsURL)
  const games = new Set(backup.games.map((g) => g.id))
  for (const show of channels) {
    assert.equal(byStation.get(stationId(show)), show)
    assert.equal(routing('#tv=' + stationId(show)).kind, 'tv')
    assert.ok(games.has(show.gameId), show.title)
    assert.ok(show.startSeconds >= 0 && show.startSeconds < show.durationSeconds)
  }
})

test('实录和封面随站提供，连按时间按剪辑时间排序，外部片源只用独立视频轨', () => {
  for (const show of channels) {
    if (show.src) {
      assert.ok(!show.hlsURL)
      for (const path of [show.src, show.poster]) {
        assert.match(path, /^\.\/loft\/replays\/[a-z]+\.(mp4|webp)$/)
        assert.ok(statSync(local(path)).size > 1000)
      }
      assert.ok(show.inputs.length && show.inputs.every((v, i, a) => v > (a[i-1] ?? 0) && v < show.durationSeconds))
    } else if (show.scenes) {
      assert.ok(!show.hlsURL && show.scenes.length)
      for (const url of show.scenes) assert.match(url, /^https:\/\/(?:www\.nintendo\.com|www\.pokemon\.co\.jp|gmedia\.playstation\.com)\/.+\.mp4$/)
    } else {
      const u = new URL(show.hlsURL)
      assert.equal(u.protocol, 'https:')
      assert.match(u.hostname, /^video\.(?:fastly|akamai)\.steamstatic\.com$/)
      assert.match(u.pathname, /\/hls_264_\d+_video\.m3u8$/)
      const direct = show.gameId.startsWith('steam-') && u.pathname.startsWith('/store_trailers/' + show.gameId.slice(6) + '/')
      if (!direct) assert.ok(show.edition, show.gameId)
      const id = direct ? show.gameId.slice(6) :
        JSON.parse(readFileSync(new URL('./film-sources.json', import.meta.url))).appIds[show.gameId]
      assert.ok(u.pathname.startsWith('/store_trailers/' + id + '/'), show.gameId)
    }
  }
  const url = new URL(live.player)
  assert.equal(url.searchParams.get('cid'), new URL(live.room).pathname.slice(1))
  assert.equal(url.searchParams.get('mute'), '1')
  assert.equal(url.searchParams.get('recommend'), '0')
})

test('取出柜中游戏按编号播放，主机、体验版和无片源的收藏保留各自身份', () => {
  for (const [id, app] of [['steam-1245620', 1245620], ['psn-cusa31066-00', 1245620], ['steam-5010190', 4225980]]) {
    assert.equal(byId.get(id).gameId, id)
    assert.ok(byId.get(id).hlsURL.includes('/store_trailers/' + app + '/'))
  }
  assert.equal(byId.get('steam-5010190').edition, '本篇')
  assert.equal(byId.get('steam-1448440').edition, '完全版')
  assert.equal(byId.get('steam-2285240').edition, '完全版')
  assert.equal(byId.get('switch-01006b601380e000').scenes.length, 3)
  assert.equal(byId.get('switch-0100ff500e34a000').edition, '原 Switch 版')
  assert.equal(byId.has('switch-0100770008dd8000'), false)
  assert.ok(!byId.has('steam-70'))
})

test('单片、整柜和本地快照保留同一编号，筛选不丢平台和选片', () => {
  const id = 'steam-4115450'
  const photo = { gameId: id, id:'steam-1234', url:'./loft/frames/example.webp' }
  const fallback = books(null, [photo])
  const cases = books(backup, [photo])
  assert.equal(cases.length, backup.games.length)
  assert.equal(selectBooks(cases, {filter:'films'}).length, byId.size)
  assert.equal(selectBooks(cases, {filter:'frames'})[0].shots[0], photo)
  assert.equal(fallback.find((g) => g.id === id).film, channels[1])
  assert.equal(selectBooks(cases, {query:'影 之 刃 零',platform:'Steam'})[0].id, id)
  assert.ok(selectBooks(cases, {platform:'Nintendo'}).some((g) => g.id.startsWith('switch-')))
  assert.ok(selectBooks(cases, {platform:'PS'}).some((g) => g.id.startsWith('psn-')))
  assert.equal(gameKey('東亰：１２３ eX+'), gameKey('東京123ex+'))
  assert.equal(books({ ...backup, mode:'live' }, [photo]).some((game) => game.shots.length), false)
})

test('相册保留公开图说，限制图片来源，封套中的文字按纯文本显示', () => {
  for (const url of ['https://invalid.test/a.webp', '/media/steam/s.jpg', 'media/../a.jpg', 'media/c/a.js', 'media/c/a.webp?x=2'])
    assert.equal(photoPath(url), '')
  const payload = { games: [{id:'steam-3', title:'<test>&"test', categories:['Steam'], screenshots:[
    {id:'steam-4',src:'media/steam/s.webp',caption:'测试',comments:[null,{content:'附注'}]},
    {id:'steam-5',src:'data:image/png;base64,AAAA'},
  ]}] }
  const [game] = books({payload,games:normalizeJournal(payload)})
  assert.equal(game.shots.length, 1)
  assert.deepEqual(game.shots[0].comments, ['附注'])
  assert.equal(game.shots[0].url, JOURNAL_BASE + 'media/steam/s.webp')
  assert.match(jacket(game), /&lt;test&gt;&amp;&quot;test/)
  assert.equal(art('../steam-3'), '')
})

test('房间链接与旧入口兼容，未验证的片段不能进入页面', () => {
  assert.deepEqual(routing('#shelf=steam-4115450'), {kind:'shelf', id:'steam-4115450'})
  assert.deepEqual(routing('#album'), {kind:'frames', id:''})
  assert.deepEqual(routing('#media=steam-4115450'), {kind:'box', id:'steam-4115450', inspect:'media'})
  assert.deepEqual(routing('#leaf=steam-1030300'), {kind:'box', id:'steam-1030300', inspect:'leaf'})
  for (const bad of ['#media', '#leaf=', '#leaf=a&other=x', '#media=../x']) assert.equal(routing(bad), null)
  assert.deepEqual(routing('#journey'), {kind:'written', id:''})
  for (const hash of ['#box','#box=', '#shelf=a=b', '#tv=../../a','#tv=3&mode=4', '#__proto__','#frames=%22', 'xabout','#room=games'])
    assert.equal(routing(hash),null)
})

test('游历的图片和剧透默认安全折叠，保留原评测索引和文章编号', () => {
  const review = {id:'A&B', index:1, format:'markdown', text: [
    '## 旅行', '**粗体** 和 <img src=x>', '![图一](/media/reviews/album/a.webp)',
    '![外部](https://example.com/1.jpg)', '![越界](/media/reviews/../a.jpg)',
    '## 剧透部分', '结局', '## 继续', '正文',
  ].join('\n\n')}
  const game = {id:'steam-3',review}
  const html = manuscript(game)
  assert.equal(html.match(/<img /g).length, 1)
  assert.ok(html.includes(JOURNAL_BASE + 'media/reviews/album/a.webp'))
  assert.match(html, /<strong>粗体<\/strong> 和 &lt;img src=x&gt;/)
  assert.match(html, /<details class="spoiler"><summary>剧透部分<\/summary><p>结局<\/p><\/details><h4>继续<\/h4>/)
  assert.equal(originalArticle(game), JOURNAL_BASE + '#game=steam-3&read=1&post=A%26B')
  assert.match(manuscript({review:{text:'开头[spoiler]秘密[/spoiler]尾声'}}), /<details class="spoiler">.*秘密<\/details><p>尾声/)
})
