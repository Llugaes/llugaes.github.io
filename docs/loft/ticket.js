import { gameLink, JOURNAL_BASE } from '../content.js'

export function prizes(snapshot) {
  if (!Array.isArray(snapshot?.payload?.games)) return []
  const list = []
  for (const g of snapshot.payload.games) {
    if (typeof g?.id !== 'string' || !/^[a-z0-9-]+$/.test(g.id) || typeof g.title !== 'string') continue
    const rows = [...(g.review ? [g.review] : []), ...(Array.isArray(g.reviews) ? g.reviews : [])]
    const index = rows.findIndex((post) => typeof post?.content === 'string' && post.content.trim())
    if (index < 0 && !(snapshot.mode === 'bundled' && g.authoredDate)) continue
    const post = rows[index]
    const params = new URLSearchParams({ game: g.id, read: String(index) })
    if (typeof post?.id === 'string' && post.id) params.set('post', post.id)
    list.push({
      id: g.id,
      title: g.title,
      date:
        [post?.postedAt, g.authoredDate]
          .find((v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v))
          ?.slice(0, 10) || '',
      article: index >= 0,
      live: snapshot.mode === 'live',
      href: index >= 0 ? JOURNAL_BASE + '#' + params : gameLink(g.id),
    })
  }
  return list
}
export function drawPrize(snapshot, recent, random = Math.random) {
  const all = prizes(snapshot)
  if (!all.length) return { title: '游戏游历', href: JOURNAL_BASE + '#journey', archive: true }
  const choices = all.filter((row) => !recent.includes(row.id))
  const pool = choices.length ? choices : all.filter((row) => row.id !== recent.at(-1))
  const pick = pool.length ? pool[Math.floor(random() * pool.length)] : all[0]
  recent.push(pick.id)
  if (recent.length > Math.min(12, all.length - 1)) recent.shift()
  return pick
}
