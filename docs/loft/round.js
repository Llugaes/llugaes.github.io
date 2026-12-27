import { gameLink, JOURNAL_BASE } from '../content.js'

export const duration = 24
export const goal = 5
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

export function round(random = Math.random) {
  let time = 0,
    x = 0.5,
    target = x,
    combo = 0,
    caught = 0,
    best = 0,
    count = 0,
    wait = 0.48,
    hit = -4
  let lastX = 0.5
  let drops = [],
    events = []
  let result = ''
  function add() {
    const bad = count % 4 === 2
    const col = 0.084 + Math.floor(random() * 8) * 0.119
    const px = count === 0 ? 0.5 : Math.abs(col - lastX) < 0.085 ? 0.5 + (col < 0.5 ? 0.28 : -0.28) : col
    lastX = px
    const lifetime = 2.36 - Math.min(0.64, time * 0.023 + combo * 0.053)
    drops.push({ x: px, y: 0.166, age: 0, life: lifetime, bad, turn: (random() - 0.5) * 0.8, id: count++ })
    wait += 1.08 - Math.min(0.29, time * 0.012)
  }
  function step(dt, keys = 0) {
    events = []
    if (result || dt <= 0) return
    if (keys) target = Math.max(0.05, Math.min(0.95, x + dt * keys * 1.04))
    x += Math.sign(target - x) * Math.min(Math.abs(target - x), dt * 1.92)
    time = Math.min(duration, time + dt)
    wait -= dt
    if (wait <= 0 && time < duration - 1.62) add()
    drops = drops.filter((d) => {
      const oldY = d.y
      d.age += dt
      const u = d.age / d.life
      d.y = 0.166 + 0.86 * (0.33 * u + 0.67 * u * u)
      if (d.y > 0.696 && oldY < 0.91 && Math.abs(d.x - x) < (d.bad ? 0.065 : 0.099)) {
        if (d.bad) {
          hit = time
          combo = 0
        } else {
          caught++
          best = Math.max(best, ++combo)
          if (caught >= goal) result = 'won'
        }
        events.push({ type: d.bad ? 'bump' : 'get', x: d.x, y: d.y, combo })
        return false
      }
      if (d.y > 1.04) {
        if (!d.bad) combo = 0
        return false
      }
      return true
    })
    if (!result && time >= duration) result = 'lost'
  }
  return {
    step,
    steer(n) {
      if (Number.isFinite(n)) target = Math.max(0.05, Math.min(0.95, n))
    },
    state() {
      return { time, x, drops, events, combo, caught, best, result, hit }
    },
  }
}
