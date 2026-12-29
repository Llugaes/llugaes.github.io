import { JOURNAL_BASE, escapeHTML as e } from '../content.js'
import { channels, byId } from './programs.js?v=15'

export const original = channels[0].gameId
export const validId = (id) => typeof id === 'string' && /^[a-z0-9-]{1,110}$/.test(id)
export const art = (id) => validId(id) ? JOURNAL_BASE + 'media/jackets/' + id + '.webp' : ''
export const number = (n) => String(n).padStart(2, '0')
export const photoPath = (src) =>
  typeof src === 'string' && /^media\/[a-z\d_-]+\/[a-z\d._-]+\.(webp|jpg|png|jpeg)$/i.test(src)
    ? JOURNAL_BASE + src
    : ''
export const channelNumber = (id) => channels.findIndex((s) => s.gameId === id) + 1
export const boxLink = (id) => '#box=' + encodeURIComponent(id)
export const medium = (g) => /^(Switch|PS ?Vita)/i.test(g.platform) ? 'card' : 'disc'
export const articleLink = (id) => '#written=' + encodeURIComponent(id)
export const photoLink = (id) => '#frames=' + encodeURIComponent(id)
export const gameKey = (text) => String(text || '').normalize('NFKC').toLowerCase().replaceAll('亰', '京').replace(/[\s・:：]/g, '')

export function books(snapshot, prints = []) {
  const full = new Map((snapshot?.payload?.games || []).map((s) => [s.id, s]))
  const list = snapshot?.games || [...byId.values()].reverse().map((s) => ({ id: s.gameId, title: s.title }))
  return list.filter((row) => validId(row.id)).map((row) => {
    const game = full.get(row.id) || {}
    const reviews = [...(game.review ? [game.review] : []), ...(Array.isArray(game.reviews) ? game.reviews : [])]
    const review = reviews.filter((r) => typeof r?.content === 'string' && r.content.trim())
      .sort((a,b) => String(b.postedAt).localeCompare(String(a.postedAt)))[0]
    const shots = (Array.isArray(game.screenshots) ? game.screenshots : [])
      .filter((shot) => validId(shot?.id) && photoPath(shot.src))
      .map((shot) => ({
        id: shot.id, url: photoPath(shot.src), gameId: row.id, title: row.title,
        date: String(shot.date || '').slice(0, 10), caption: String(shot.caption || ''),
        comments: (Array.isArray(shot.comments) ? shot.comments : [])
          .filter((c) => typeof c?.content === 'string' && c.content.trim())
          .map((c) => c.content),
        source: /^steam-\d+$/.test(shot.id) ? 'https://steamcommunity.com/sharedfiles/filedetails/?id=' + shot.id.slice(6) : '',
      }))
    if (!shots.length && (!snapshot || snapshot.mode === 'bundled')) {
      shots.push(...prints.filter((s) => s.gameId === row.id))
    }
    return {
      id: row.id,
      title: row.title,
      jacket: art(row.id),
      platform: row.platform || (row.id.startsWith('steam-') ? 'Steam' : row.id.startsWith('psn-') ? 'PlayStation' : 'Switch'),
      playtime: String(game.playtime || ''),
      year: String(game.lastPlayedAt || game.recordedAt || row.date || '').slice(0, 4),
      excerpt: row.excerpt || '',
      cover: photoPath(row.coverPath) || art(row.id),
      written: row.authoredDate || '',
      review: review ? { text: review.content, verdict: review.verdict, title: review.title,
        format: review.format, id: review.id, index: reviews.indexOf(review) } : null,
      film: byId.get(row.id), shots,
      search: gameKey([row.title, row.originalTitle, row.platform, row.id, row.searchText].join(' ')),
    }
  })
}

export function selectBooks(list, { query = '', filter = '', platform = '' }) {
  const needle = gameKey(query)
  return list.filter((g) =>
    (!platform || g.platform === platform || (platform === 'PS' && g.platform.startsWith('PS')) ||
      (platform === 'Nintendo' && g.platform.startsWith('Switch'))) &&
    (!needle || g.search.includes(needle)) &&
    (!filter || (filter === 'films' && g.film) || (filter === 'written' && g.written) ||
      (filter === 'frames' && g.shots.length)))
}

export function routing(hash) {
  if (!/^#[a-z]+(?:=[a-z0-9-]+)?$/.test(hash)) return null
  const [target, id = ''] = hash.slice(1).split('=')
  if (id && !validId(id)) return null
  if (id && (target==='media' || target==='leaf')) return { kind:'box', id, inspect:target }
  if (target==='post' && id) return { kind:'post', id }
  const kind = ({ shelf: 'shelf', playing: 'playing', album: 'frames', frames: 'frames',
    written: 'written', journey: 'written', about: 'about', calendar: 'calendar',
    box: 'box', tv: 'tv', poster: 'poster' })[target]
  if (typeof kind !== 'string' || (kind === 'box' && !id)) return null
  return { kind, id }
}

export function jacket(g, size = '') {
  const casing = g.platform.startsWith('Switch') ? 'red' : g.platform.startsWith('PS') ? 'blue' : 'ink'
  return '<span class="sleeve ' + casing + ' ' + size + '"><span class="foil"><span class="foil-type">' +
    e(g.platform) + '</span><span class="foil-fallback">' + e(g.title) +
    '</span><img alt="" draggable="false" decoding="async" src="' + e(g.jacket) +
    '"></span><span class="seam" aria-hidden="true"></span></span>'
}
