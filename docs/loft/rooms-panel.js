import { parseHomeRoute, homeHash, normalizeHomeContent } from '../home-content.js'
import { ROOMS } from '../rooms.js'
import {
  escapeHTML as esc,
  fetchLiveJournal,
  loadFallbackJournal,
  latestAuthoredEntries,
  JOURNAL_BASE,
} from '../content.js'
import { TV_CONFIG } from '../art-study-video-config.js'

export function panelRoute(hash) {
  if (hash === '#poster') return { kind: 'poster' }
  if (hash === '#tv') return { kind: 'tv' }
  const route = parseHomeRoute(hash)
  return route.room ? { kind: 'room', ...route } : null
}

const marker = 'loftRoomsPanel'
const root = document.createElement('dialog')
root.className = 'loft-rooms-panel'
root.setAttribute('aria-labelledby', 'loft-panel-title')
root.innerHTML = `<div class="loft-panel-head"><div><small>蛋白的游戏快乐屋</small><h2 id="loft-panel-title"></h2></div><button class="loft-panel-close" type="button" aria-label="关闭，返回首页">×</button></div><div class="loft-panel-body"></div><nav class="loft-panel-nav" aria-label="内容导航"></nav>`
document.body.append(root)
const title = root.querySelector('#loft-panel-title')
const body = root.querySelector('.loft-panel-body')
const nav = root.querySelector('.loft-panel-nav')
const closeButton = root.querySelector('.loft-panel-close')
let opener = null,
  overflow = '',
  current = '',
  content = null,
  contentError = false,
  contentRequest = null
let journal = null,
  journalRequest = null,
  journalError = false,
  videoDispose = null
const loaded = () => [
  'games',
  ...['films', 'learning', 'tools', 'diary'].filter((id) => content?.[id]?.length),
]
function renderNav(route) {
  const ids = [...loaded()]
  if (route.kind === 'room' && !ids.includes(route.room)) ids.push(route.room)
  nav.innerHTML = ids
    .map(
      (id) =>
        `<a href="${homeHash({ room: id })}"${route.kind === 'room' && route.room === id && !route.note ? ' aria-current="page"' : ''}>${esc(ROOMS[id].title)}</a>`
    )
    .join('')
}
function loadContent() {
  if (contentRequest) return contentRequest
  contentError = false
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 6000)
  contentRequest = fetch('./site-content.json', { signal: controller.signal })
    .then((r) => {
      if (!r.ok) throw Error('内容暂不可用')
      return r.json()
    })
    .then((data) => {
      content = normalizeHomeContent(data)
    })
    .catch(() => {
      contentError = true
    })
    .finally(() => {
      clearTimeout(timeout)
      contentRequest = null
      if (root.open && panelRoute(location.hash)?.kind === 'room') render()
    })
  return contentRequest
}
function loadJournal() {
  if (journalRequest) return journalRequest
  let store = null
  try {
    store = localStorage
  } catch {}
  const refreshGames = () => {
    const route = panelRoute(location.hash)
    if (root.open && route?.kind === 'room' && route.room === 'games') render()
  }
  const commit = (snapshot) => {
    if (snapshot && journal?.mode !== 'live') {
      journal = snapshot
      refreshGames()
    }
  }
  journalRequest = Promise.allSettled([
    loadFallbackJournal(fetch, store).then(commit),
    fetchLiveJournal(fetch, store).then((snapshot) => {
      journal = snapshot
      refreshGames()
    }),
  ]).finally(() => {
    journalRequest = null
    if (!journal) {
      journalError = true
      refreshGames()
    }
  })
  return journalRequest
}
function roomHTML(route) {
  if (route.room === 'games') {
    const games = journal ? latestAuthoredEntries(journal.games, 3) : []
    const state = !journal
      ? journalError
        ? '游记暂时无法加载，仍可打开游戏柜。'
        : '正在读取游记…'
      : journal.mode === 'live'
        ? '最近发表的评测与随笔'
        : journal.mode === 'cached'
          ? '游记缓存副本'
          : '游记离线快照'
    return `<p class="loft-panel-subtitle">${esc(state)}</p><div class="loft-panel-list">${games.map((g) => `<a class="loft-panel-card" href="${esc(g.source)}"><strong>${esc(g.title)}</strong><span>${esc(g.authoredDate || '')} · 打开游戏盒 ↗</span></a>`).join('')}</div><p class="loft-panel-links"><a href="${JOURNAL_BASE}">逛游戏柜 ↗</a><a href="${JOURNAL_BASE}#journey">读游历 ↗</a><a href="${JOURNAL_BASE}#album">翻相册 ↗</a></p>`
  }
  if (!content)
    return contentError
      ? `<p role="alert">房间内容暂时无法加载。</p><button type="button" data-retry>重试</button>${route.room === 'tools' ? '<p><a href="https://github.com/Llugaes/bilingual-sora-2nd">打开双语 MOD 项目 ↗</a></p>' : ''}`
      : '<p role="status">正在读取房间内容…</p>'
  const items = content[route.room]
  if (route.note) {
    const item = items.find((v) => v.id === route.note && !v.url)
    if (!item)
      return `<p>这条笔记不存在。</p><a href="${homeHash({ room: route.room })}">返回${esc(ROOMS[route.room].title)}</a>`
    return `<a class="loft-panel-back" href="${homeHash({ room: route.room })}">← 返回${esc(ROOMS[route.room].title)}</a><article class="loft-panel-note"><h3>${esc(item.title)}</h3>${item.date ? `<time datetime="${esc(item.date)}">${esc(item.date)}</time>` : ''}${item.body.map((p) => `<p>${esc(p)}</p>`).join('')}</article>`
  }
  if (!items.length) return `<p>${esc(ROOMS[route.room].empty || '暂无公开工具项目。')}</p>`
  return `<div class="loft-panel-list">${items.map((item) => `<a class="loft-panel-card" href="${esc(item.url || homeHash({ room: route.room, note: item.id }))}">${item.cover ? `<img src="${esc(item.cover)}" alt="${esc(item.coverAlt)}" loading="lazy">` : ''}<strong>${esc(item.title)}</strong>${item.date ? `<time>${esc(item.date)}</time>` : ''}${item.description ? `<span>${esc(item.description)}</span>` : ''}<span>${item.url ? '打开原文 ↗' : '阅读笔记 ↗'}</span></a>`).join('')}</div>`
}
function television() {
  body.innerHTML = `<p class="loft-panel-subtitle">收藏的预告片 · ${esc(TV_CONFIG.title)}</p><video class="loft-panel-video" muted playsinline loop preload="none" poster="./assets/journal/cover-4225980.webp" aria-label="空之轨迹 the 2nd 官方宣传片"></video><div class="loft-panel-tv-actions"><button type="button" data-tv-play>播放电视</button><span role="status" data-tv-status>点击后静音播放 Steam 官方宣传片。</span></div><p><a href="${esc(TV_CONFIG.officialURL)}" target="_blank" rel="noopener noreferrer">Steam 官方宣传片 · 非个人实录 ↗</a></p>`
  const video = body.querySelector('video'),
    play = body.querySelector('[data-tv-play]'),
    status = body.querySelector('[data-tv-status]')
  let player,
    started = false,
    dead = false,
    loading = false
  const fail = () => {
    if (!dead) {
      status.textContent = '视频暂时无法播放，可访问 Steam 官方页面。'
      play.textContent = '重试播放'
      started = false
      loading = false
    }
  }
  const start = async () => {
    if (dead || loading) return
    if (!video.paused) {
      video.pause()
      play.textContent = '继续播放'
      status.textContent = '电视已暂停。'
      return
    }
    loading = true
    play.disabled = true
    try {
      video.muted = true
      if (!started) {
        status.textContent = '正在连接 Steam 视频…'
        if (video.canPlayType('application/vnd.apple.mpegurl')) video.src = TV_CONFIG.hlsURL
        else {
          if (!window.Hls)
            await new Promise((resolve, reject) => {
              const script = document.createElement('script')
              script.src = './assets/art-study/vendor/hls.light-1.6.13.min.js'
              script.onload = resolve
              script.onerror = reject
              document.head.append(script)
            })
          if (dead) return
          if (!window.Hls?.isSupported()) throw Error('HLS unavailable')
          player = new window.Hls({
            enableWorker: true,
            maxBufferLength: 12,
            maxMaxBufferLength: 20,
            backBufferLength: 4,
            startLevel: 0,
          })
          player.on(window.Hls.Events.ERROR, (_, data) => {
            if (data.fatal) {
              player?.destroy()
              player = null
              fail()
            }
          })
          player.loadSource(TV_CONFIG.hlsURL)
          player.attachMedia(video)
        }
        started = true
      }
      await video.play()
      if (!dead) {
        play.textContent = '暂停电视'
        status.textContent = '静音播放 · Steam 官方宣传片'
      }
    } catch {
      fail()
    } finally {
      loading = false
      if (!dead) play.disabled = false
    }
  }
  play.addEventListener('click', start)
  video.addEventListener('error', fail)
  const visibility = () => {
    if (document.hidden) {
      video.pause()
      play.textContent = '继续播放'
      status.textContent = '电视已暂停。'
    }
  }
  document.addEventListener('visibilitychange', visibility)
  return () => {
    dead = true
    document.removeEventListener('visibilitychange', visibility)
    player?.destroy()
    video.pause()
    video.removeAttribute('src')
    video.load()
  }
}
function posterHTML() {
  return `<figure class="loft-panel-poster"><a href="./assets/art-study/sora2-official-portrait.jpg" target="_blank" rel="noopener noreferrer"><img src="./assets/art-study/sora2-official-portrait.jpg" alt="空之轨迹 the 2nd 官方竖版挂画"></a><figcaption>空之轨迹 the 2nd · 官方竖版挂画<br><a href="https://store.playstation.com/ja-jp/concept/10017650" target="_blank" rel="noopener noreferrer">©Falcom / 发行方 · 来源 ↗</a></figcaption></figure>`
}
function render() {
  const route = panelRoute(location.hash)
  if (!route || !root.open) return
  const oldFocus = document.activeElement
  if (videoDispose) {
    videoDispose()
    videoDispose = null
  }
  title.textContent =
    route.kind === 'room'
      ? ROOMS[route.room].title
      : route.kind === 'poster'
        ? '官方挂画'
        : '电视 · 静音宣传片'
  if (route.kind === 'room') body.innerHTML = roomHTML(route)
  else if (route.kind === 'poster') body.innerHTML = posterHTML()
  else videoDispose = television()
  renderNav(route)
  if (oldFocus && !oldFocus.isConnected) closeButton.focus({ preventScroll: true })
}
function sync() {
  if (current === location.hash) return
  current = location.hash
  const route = panelRoute(current)
  if (route) {
    if (!history.state?.[marker]) {
      const incoming = location.hash
      history.replaceState(history.state, '', location.pathname + location.search)
      history.pushState({ ...history.state, [marker]: { base: location.href, depth: 1 } }, '', incoming)
    }
    if (!root.open) {
      overflow = document.body.style.overflow
      root.showModal()
      document.body.style.overflow = 'hidden'
      closeButton.focus({ preventScroll: true })
    }
    if (route.kind === 'room' && route.room === 'games' && !journal && !journalRequest) loadJournal()
    if (!content && !contentError && !contentRequest) loadContent()
    render()
  } else if (root.open) {
    if (videoDispose) {
      videoDispose()
      videoDispose = null
    }
    root.close()
    document.body.style.overflow = overflow
    if (opener?.isConnected) opener.focus({ preventScroll: true })
    opener = null
  }
}
function navigate(hash, source) {
  if (hash === location.hash) return
  const prior = history.state?.[marker]
  if (!root.open) opener = source
  const base = prior?.base || location.href
  history.pushState({ ...history.state, [marker]: { base, depth: (prior?.depth || 0) + 1 } }, '', hash)
  sync()
}
function close() {
  const state = history.state?.[marker]
  if (state?.depth) history.go(-state.depth)
  else {
    history.replaceState(history.state, '', location.pathname + location.search)
    sync()
  }
}
document.addEventListener('click', (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return
  const a = event.target.closest?.('a[href]')
  if (!a || a.target || a.hasAttribute('download')) return
  const hash = a.getAttribute('href')
  if (!hash?.startsWith('#') || !panelRoute(hash)) return
  event.preventDefault()
  navigate(hash, a)
})
closeButton.addEventListener('click', close)
root.addEventListener('cancel', (event) => {
  event.preventDefault()
  close()
})
root.addEventListener('click', (event) => {
  if (event.target === root) close()
  if (event.target.closest?.('[data-retry]')) loadContent()
})
window.addEventListener('popstate', sync)
window.addEventListener('hashchange', sync)
sync()
