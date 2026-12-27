// Local fallback refresh. Only public projections and explicitly selected media enter the website.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizeJournal, latestAuthoredEntries, JOURNAL_BASE, escapeHTML as e } from '../docs/content.js'
import { checkActivity, playerHTML, postsHTML } from '../docs/loft/feed.mjs'

const [journal, profile] = process.argv.slice(2)
if (!journal || !profile) throw Error('node scripts/snapshot.mjs <game-journal/public> <Llugaes>')
const file = (name) => fileURLToPath(new URL('../docs/' + name, import.meta.url))
const data = JSON.parse(await readFile(path.join(journal, 'journal-data.json'), 'utf8'))
const games = normalizeJournal(data)
const now = checkActivity(JSON.parse(await readFile(path.join(profile, 'docs/now.json'), 'utf8')))
const latest = latestAuthoredEntries(games, 3)
if (!latest.length) throw Error('没有可用的游历')
const snapshot = {
  _snapshot: { format: 'loft-1', fetchedAt: new Date().toISOString() },
  games: games.map((g) => ({
    id: g.id,
    title: g.title,
    ...(g.platform ? { categories: [g.platform] } : {}),
    ...(g.authoredDate ? { summary: g.excerpt, cover: g.coverPath, authoredDate: g.authoredDate } : {}),
  })),
}
const shots = new Map(data.games.flatMap((game) => (game.screenshots || []).map((s) => [s.id, { s, game }])))
const selection = [
  'steam-3567847603',
  'steam-3814504880',
  'steam-3766624224',
  'steam-1446584649',
  'steam-831523880',
]
const files = []
const reel = selection
  .filter((id) => shots.has(id))
  .map((id, i) => {
    const { s, game } = shots.get(id)
    if (!/^media\/[a-z0-9_/-]+\.(?:webp|png|jpg)$/i.test(s.src)) throw Error('Invalid photo')
    const dest = 'loft/frames/' + id + path.extname(s.src)
    files.push([s.src, dest])
    const url = JOURNAL_BASE + '#album&photo=' + encodeURIComponent(s.id)
    return `<figure${i ? ' hidden' : ''}>
    <a class="photo" href="${url}"><img width="${Number(s.width)}" height="${Number(s.height)}" src="./${dest}" loading="lazy" alt="${e(game.title)} 游戏截图"></a>
    <figcaption><span>${e(s.date.replaceAll('-', '.'))}</span>
      <h3><a href="${JOURNAL_BASE + '#game=' + game.id}">${e(game.title)}</a></h3>
      ${s.caption ? `<p>${e(s.caption)}</p>` : ''}
      <a class="text-link" href="${url}">看原图 <svg class="ico" aria-hidden="true"><use href="./loft/icons.svg#arrow"/></svg></a>
    </figcaption></figure>`.replace(/^[ \t]+$/gm, '')
  })
  .join('\n')
if (!reel) throw Error('请先选择相册中仍在展示的图片')
const manifest = JSON.parse(await readFile(file('assets/journal/manifest.json'), 'utf8'))
const entries = latest.map((g) => ({
  id: g.id,
  title: g.title,
  authoredDate: g.authoredDate,
  source: g.source,
  cover: /^media\/steam\/cover-\d+\.webp$/.test(g.coverPath)
    ? './assets/journal/' + path.basename(g.coverPath)
    : g.cover || './loft/danbai.svg',
}))
let home = await readFile(file('index.html'), 'utf8')
for (const [key, value] of [
  ['NOW', playerHTML(now, games, true)],
  ['POSTS', postsHTML(games, Object.fromEntries(entries.map((g) => [g.id, g.cover])))],
  ['REEL', reel],
]) {
  const start = '<!--' + key + '-->',
    end = '<!--/' + key + '-->'
  if (!home.includes(start) || !home.includes(end)) throw Error(key)
  home = home.slice(0, home.indexOf(start) + start.length) + value + home.slice(home.indexOf(end))
}
const ground = entries
  .map(
    (g, i) =>
      `<a class="floor-cartridge" href="${g.source}" aria-label="${e(g.title)}" transform="translate(${475 + i * 61} ${756 + i * 3}) skewX(${-6 + i * 2}) rotate(${-5 + i * 4} 29 15)"><title>${e(g.title)}</title><image width="58" height="30" href="${e(g.cover)}" preserveAspectRatio="xMidYMid slice"/><rect width="58" height="30" fill="none" stroke="#ad9276" stroke-width=".65" pointer-events="none"/></a>`
  )
  .join('')
const board = entries
  .map(
    (g, i) =>
      `<a class="board-link" href="${g.source}" aria-label="${e(g.title)} · 打开游戏盒" data-board-id="${g.id}"><title>${e(g.title)}</title><text x="175" y="${690 + i * 38}" transform="rotate(-2 175 ${690 + i * 38})" data-full-title="${e(g.title)}">${e(g.title.length > 12 ? g.title.slice(0, 10) + '…' : g.title)}</text></a>`
  )
  .join('')
const cards = entries
  .map(
    (g) =>
      `<a class="entry-card" data-content-key="${g.id}" href="${g.source}"><div class="cover"><img src="${e(g.cover)}" alt="" width="460" height="215" loading="lazy"><span class="cover-fallback" aria-hidden="true">封面暂时不可用</span></div><h3>${e(g.title)}</h3><span class="meta"><time datetime="${g.authoredDate}">${g.authoredDate}</time> · 打开游戏盒 ↗</span></a>`
  )
  .join('')
const house = (await readFile(file('house.html'), 'utf8'))
  .replace(/<g id="board-current-links">.*?<\/g>/, () => `<g id="board-current-links">${board}</g>`)
  .replace(/<g id="ground-cards">.*?<\/g>/, () => `<g id="ground-cards">${ground}</g>`)
  .replace(
    /<div class="entry-grid">.*?<\/div><a class="panel-link"/,
    () => `<div class="entry-grid">${cards}</div><a class="panel-link"`
  )
  .replace(
    /<script id="journal-preview" type="application\/json">.*?<\/script>/,
    () =>
      `<script id="journal-preview" type="application/json">${JSON.stringify(entries).replaceAll('<', '\\u003c')}</script>`
  )
await mkdir(file('loft/frames'), { recursive: true })
for (const [src, dest] of files) await copyFile(path.join(journal, src), file(dest))
await mkdir(file('loft/playing'), { recursive: true })
for (const row of now.recent.slice(0, 3))
  if (row.cover) await copyFile(path.join(profile, 'assets/covers', row.cover), file('loft/playing/' + row.cover))
for (const g of entries)
  if (g.cover.startsWith('./assets/journal/')) {
    await copyFile(path.join(journal, 'media/steam', path.basename(g.cover)), file(g.cover))
    manifest.covers[g.id] = g.cover
  }
await writeFile(file('assets/journal/manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
await writeFile(file('journal-fallback.json'), JSON.stringify(snapshot) + '\n')
await writeFile(file('index.html'), home)
await writeFile(file('house.html'), house)
console.log(
  'Snapshot',
  snapshot.games.length,
  entries.map((g) => g.id),
  now.day
)
