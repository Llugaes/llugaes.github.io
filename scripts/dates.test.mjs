import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayOf, dayPages, dayLink, locateDay, dropDate, openingLine } from '../docs/loft/dates.js'
import { books } from '../docs/loft/collection.js'
import { normalizeJournal } from '../docs/content.js'

function fixture() {
  const payload = {games:[
    {id:'steam-1',title:'第一盒',lastPlayedAt:'2026-12-27',
      reviews:[
        {postedAt:'2025-10-06',content:'第一次记录',id:'before&after'},
        {postedAt:'2026-10-05',updatedAt:'2026-11-01',content:'第二次记录'},
        {postedAt:'2026-12-24',content:'   '},
      ],
      screenshots:[{id:'steam-19',date:'2026-10-05',src:'media/steam/shot.jpg'},
        {id:'steam-27',date:'2026-11-02',src:'media/steam/journey.webp'}]},
    {id:'steam-2',title:'第二盒',review:{postedAt:'2026-10-05',content:'另一款游戏'}},
    {id:'steam-3',title:'第三盒',recordedAt:'2026-10-07'},
  ]}
  const snapshot = {games:normalizeJournal(payload), payload, mode:'live'}
  const games = books(snapshot)
  return {games,pages:dayPages(snapshot,games)}
}
test('calendar days keep local dates, leap days, and the printed fallback format', () => {
  assert.equal(dayOf('2024.02.29'),'2024-02-29')
  assert.equal(dayOf('2024-02-29T23:00:00-07:00'),'2024-02-29')
  for (const bad of [false,0,{},'',null,'2026-02-29','2026-00-00','2026-99-10','2026-12-32','2026-12-25evil'])
    assert.equal(dayOf(bad),'')
})
test('a day can contain several games and pictures, without edits or play times', () => {
  const {games,pages} = fixture()
  assert.deepEqual(pages.map(d => [d.date,d.items.length]),[['2026-11-02',1],['2026-10-05',3],['2025-10-06',1]])
  assert.deepEqual(pages[1].items.map(x => x.href),['#written=steam-1','#frames=steam-19','#written=steam-2'])
  assert.equal(pages[2].items[0].href,'./game-journal/#game=steam-1&read=0&post=before%26after')
  assert.equal(dropDate(games[0]),'#calendar=2026-11-02-steam-27')
  assert.equal(dropDate(games[0],games[0].shots[0]),'#calendar=2026-10-05-steam-19')
  assert.equal(dropDate(games[2]),'')
})
test('every day and item survives a link, unknown days and mismatched records stay unresolved', () => {
  const {pages} = fixture()
  for (const [i,day] of pages.entries()) {
    assert.deepEqual(locateDay(pages,day.date),{page:i,item:0})
    for (const [j,entry] of day.items.entries())
      assert.deepEqual(locateDay(pages,dayLink(day.date,entry.id).slice(10)),{page:i,item:j})
  }
  for (const bad of ['2026-12-27','2026-10-05-steam-27','2026-10-05-','2026-10-05:foo','2026-10-05-//abc'])
    assert.equal(locateDay(pages,bad),null)
})
test('bundled dates remain identified as excerpts and never create an entry for a missing date', () => {
  const {games} = fixture()
  assert.equal(dayPages(null,[]).length,0)
  const fallback = dayPages({mode:'bundled'},games.map(g=>({...g,shots:[]})))
  assert.deepEqual(fallback.map(x=>x.date),['2026-10-05'])
  assert.equal(fallback[0].items[0].type,'游历摘要')
})
test('preview never quotes a spoiler section or the URL of an illustration', () => {
  for (const text of ['**前言**\n[spoiler] 后面全是剧透，必须保持折叠。[/spoiler]', '*前言*\n## 章节（剧透）\n必须保持折叠的内容', '前言\n![图](media/image.webp)'])
    assert.equal(openingLine({text}),'前言')
  assert.equal(openingLine({text:'[SPOILER]ending[/SPOILER]'}),'')
  assert.equal(openingLine({text:'😀'.repeat(78)}),'😀'.repeat(72)+'…')
})
