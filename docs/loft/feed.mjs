import { escapeHTML as e, latestAuthoredEntries } from '../content.js'

const activity = 'https://github.com/Llugaes/Llugaes/blob/main/docs/ACTIVITY.md'
const raw = 'https://raw.githubusercontent.com/Llugaes/Llugaes/main/'
export const nowURL = raw + 'docs/now.json'
const label = { steam: 'Steam', psn: 'PlayStation', switch: 'Switch' }
export function activityKey(item) {
  if (
    !item ||
    !Object.hasOwn(label, item.platform) ||
    typeof item.id !== 'string' ||
    !/^[a-z0-9_-]{1,96}$/i.test(item.id)
  )
    return ''
  const key = item.id.toLowerCase()
  if (item.platform === 'steam' && !/^\d+$/.test(key)) return ''
  return item.platform + '-' + (item.platform === 'psn' ? key.replaceAll('_', '-') : key)
}

export function checkActivity(value) {
  if (
    !value ||
    value.version !== 1 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.day) ||
    !Number.isFinite(Date.parse(value.asOf)) ||
    !Number.isFinite(Date.parse(value.day)) ||
    !(value.totalMinutes === null || (Number.isSafeInteger(value.totalMinutes) && value.totalMinutes >= 0)) ||
    !Array.isArray(value.platforms) ||
    !Array.isArray(value.recent) ||
    value.recent.length > 7 ||
    !value.platforms.every((p) => p && Object.hasOwn(label, p.id) && typeof p.stale === 'boolean') ||
    !value.recent.every(
      (row) =>
        activityKey(row) &&
        typeof row.name === 'string' &&
        row.name.trim() &&
        typeof row.stale === 'boolean' &&
        Number.isSafeInteger(row.minutes) &&
        row.minutes >= 0 &&
        (row.cover == null ||
          (typeof row.cover === 'string' &&
            row.cover.startsWith(row.platform + '-' + row.id + '.') &&
            /^[a-zA-Z0-9_-]{1,100}\.(jpg|webp|png)$/.test(row.cover)))
    )
  )
    throw new Error('Invalid activity')
  return value
}

export function playerHTML(value, games, offline = false) {
  const now = checkActivity(value)
  const hours = (n) => (n === null ? '暂缺时长' : (n / 60).toFixed(1) + ' 小时')
  const covers = offline ? './loft/playing/' : raw + 'assets/covers/'
  const cards = now.recent.slice(0, 3).map((row) => {
    const id = activityKey(row)
    const game = games.find((g) => g.id === id)
    const href = game
      ? game.source
      : row.platform === 'steam'
        ? 'https://store.steampowered.com/app/' + row.id + '/'
        : activity
    const platform = game?.platform || label[row.platform]
    const link = game ? '打开游戏盒' : row.platform === 'steam' ? '去 Steam 商店' : '完整记录'
    const tag = row.stale ? '上次记录' : row.partial ? '部分记录' : ''
    const name = e(row.name)
    return `<a class="now-game" href="${e(href)}" data-key="${e(id)}" title="${name} · ${link}">
        <div class="now-art"><span>${name}</span>${row.cover ? `<img alt="" width="460" height="215" src="${covers + row.cover}" loading="lazy" decoding="async">` : ''}</div>
        <div class="now-body"><h3>${name}</h3><div class="now-data">
          <span>${e(platform)}${tag ? ' · ' + tag : ''}</span><strong>${hours(row.minutes)}</strong>
        </div></div></a>`
  })
  const marks = now.platforms
    .filter((p) => p.stale || !p.updated)
    .map((p) => label[p.id] + (!p.updated ? ' 暂无数据' : ' 上次记录'))
  const stamp = `${offline ? '上次记录 · ' : ''}截至 <time datetime="${now.day}">${now.day.replaceAll('-', '.')}</time> 的 14 天 · 已记录 ${hours(now.totalMinutes)}`
  return `<div class="now-shelf">${cards.join('\n') || '<p>这段时间没有可显示的游玩记录。</p>'}</div>
    <p class="stamp">${stamp}${marks.length ? ' · ' + marks.join(' · ') : ''}</p>`
}

export function postsHTML(games, covers = {}) {
  return latestAuthoredEntries(games)
    .map((game) => {
      const date = game.authoredDate.split('-')
      const href = game.source
      const local = covers[game.id]
      const cover =
        local && /^\.\/assets\/journal\/cover-\d+\.webp$/.test(local)
          ? local
          : game.cover && game.coverPath === 'media/steam/cover-' + game.id.slice(6) + '.webp'
            ? game.cover
            : ''
      return `<a class="post" data-key="${e(game.id)}" href="${e(href)}">
      <time datetime="${game.authoredDate}"><b>${date[1]}.${date[2]}</b><span>${date[0]}</span></time>
      ${cover ? `<img src="${e(cover)}" alt="" loading="lazy" width="460" height="215">` : '<span class="no-cover" aria-hidden="true"></span>'}
      <div><h3>${e(game.title)}</h3>${game.excerpt ? `<p>${e(game.excerpt)}</p>` : ''}</div>
      <svg class="ico" aria-hidden="true"><use href="./loft/icons.svg#arrow"/></svg></a>`
    })
    .join('\n')
}
