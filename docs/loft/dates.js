import { articleLink, photoLink, validId } from './collection.js?v=15'

// A screenshot date is the date supplied by the album. Neither last-played
// nor an edit to a review is evidence of a new event on the calendar.
export function dayOf(raw) {
  if (typeof raw !== 'string') return ''
  const parts = raw.match(/^(\d{4})[-.](\d\d)[-.](\d\d)(?:$|[T ])/)
  if (!parts) return ''
  const [,year,month,day] = parts
  const date = new Date(+year, +month-1, +day, 12)
  if (date.getFullYear() !== +year || date.getMonth()+1 !== +month || date.getDate() !== +day) return ''
  return year + '-' + month + '-' + day
}
export function dayLink(date, id) {
  const day = dayOf(date)
  return day ? '#calendar=' + day + (validId(id) ? '-' + id : '') : ''
}
export function dropDate(game, shot) {
  if (shot) return dayLink(shot.date, shot.id)
  const latest = game.shots.reduce((last,s) =>
    dayOf(s.date) > dayOf(last?.date) ? s : last, null)
  return dayOf(latest?.date) > dayOf(game.written)
    ? dayLink(latest.date, latest.id) : dayLink(game.written, game.id)
}
export function dayPages(snapshot, games) {
  const dates = new Map()
  const originals = new Map((snapshot?.payload?.games || []).map(g => [g.id, g]))
  function put(raw, entry) {
    const date = dayOf(raw)
    if (!date) return
    if (!dates.has(date)) dates.set(date, { date, items: [] })
    dates.get(date).items.push(entry)
  }
  for (const game of games) {
    const from = originals.get(game.id)
    const reviews = [...(from?.review ? [from.review] : []), ...(Array.isArray(from?.reviews) ? from.reviews : [])]
    reviews.forEach((r,i) => {
      if (typeof r?.content !== 'string' || !r.content.trim()) return
      // The room displays this game's most recent article. If a box acquires
      // a second review, its earlier edition has a stable full-cabinet URL.
      const primary = game.review?.index === i
      put(r.postedAt, {game, id:primary ? game.id : game.id + '-edition-' + i, type:'评测发表',
        text:r.content, verdict:r.verdict,
        href:primary ? articleLink(game.id) : './game-journal/#game=' + game.id + '&read=' + i +
          (r.id ? '&post=' + encodeURIComponent(r.id) : '')})
    })
    if (snapshot?.mode === 'bundled' && !reviews.length)
      put(game.written, {game, id:game.id, type:'游历摘要', href:articleLink(game.id)})
    for (const shot of game.shots) put(shot.date, {game, shot, id:shot.id, type:'截图日期', href:photoLink(shot.id)})
  }
  return [...dates.values()].sort((a,b) => b.date.localeCompare(a.date))
}
// Use the author's public lead, never a section the journal keeps folded.
export function openingLine(entry) {
  const source = String(entry.text || entry.game.excerpt || '')
  const lead = source.split(/\[spoiler\]|^##\s+.*剧透/im)[0]
    .replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/\*\*?|~~/g,'').trim()
  const parts = lead.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'))
  const text = parts.find(s => s.length >= 13) || parts[0] || ''
  const letters = Array.from(text)
  return letters.length > 72 ? letters.slice(0,72).join('')+'…' : text
}
export function locateDay(pages, ref) {
  if (!ref) return {page:0, item:0}
  const date = dayOf(ref.slice(0,10))
  if (!date || (ref.length > 10 && (ref[10] !== '-' || !validId(ref.slice(11))))) return null
  const page = pages.findIndex(p => p.date === date)
  if (page < 0) return null
  const item = ref.length > 10 ? pages[page].items.findIndex(x => x.id === ref.slice(11)) : 0
  return item < 0 ? null : {page, item}
}
