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
console.log(
  'Snapshot',
  snapshot.games.length,
  entries.map((g) => g.id),
  now.day
)
