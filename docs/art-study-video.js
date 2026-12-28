import { TV_CONFIG as config } from './art-study-video-config.js'

export function attachTV(quiet, { autoplay = true } = {}) {
  const video = document.querySelector('#tv-video')
  const previewStart = 12
  const button = document.querySelector('#tv-toggle')
  const status = document.querySelector('#tv-status')
  let player = null
  let userPaused = !autoplay
  let state = 'idle'
  let error = ''
  let backend = ''
  let ready = false
  const blocked = () => quiet() || document.hidden || userPaused
  const label = () => {
    button.textContent = video.paused ? '播放电视' : '暂停电视'
    button.setAttribute('aria-pressed', String(!video.paused))
    status.textContent = state === 'playing' ? '静音播放 · Steam 官方宣传片' : state === 'error' ? `视频无法播放：${error}；可访问官方原站。` : state === 'paused' ? '电视已暂停' : '正在连接 Steam 视频…'
  }
  const fail = reason => { error = String(reason); state = 'error'; video.pause(); video.dataset.fallback = 'on'; document.documentElement.dataset.tv = 'fallback'; label() }
  async function play() {
    if (blocked()) { video.pause(); state = 'paused'; label(); return }
    try { await video.play(); state = video.paused ? 'paused' : 'playing'; error = ''; delete video.dataset.fallback; document.documentElement.dataset.tv = 'playing'; label() } catch (e) { state = e.name === 'NotAllowedError' ? 'blocked' : 'error'; error = `${e.name}: ${e.message}`; video.dataset.fallback = 'on'; document.documentElement.dataset.tv = 'fallback'; label() }
  }
  const sync = () => { if (state === 'idle') return; if (blocked()) { video.pause(); state = 'paused'; label() } else if (ready) play() }
  async function init() {
    try {
      if (window.Hls?.isSupported()) {
        backend = 'hls.js-1.6.13'
        player = new Hls({ enableWorker: true, maxBufferLength: 12, maxMaxBufferLength: 20, backBufferLength: 4, capLevelToPlayerSize: false, startLevel: 0, startPosition: previewStart })
        player.on(Hls.Events.MANIFEST_PARSED, () => { const levels = player.levels; let best = 0; levels.forEach((level, i) => { if (Math.abs(level.height - config.targetHeight) < Math.abs(levels[best].height - config.targetHeight)) best = i }); player.currentLevel = best; player.loadLevel = best; player.autoLevelCapping = best; ready = true; sync() })
        player.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) { fail(`${data.type}/${data.details}`); player.stopLoad() } })
        player.loadSource(config.hlsURL); player.attachMedia(video)
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        backend = 'native-hls'; video.src = config.hlsURL; video.addEventListener('loadedmetadata', () => { if (video.currentTime < 1) video.currentTime = previewStart }, { once: true }); ready = true; sync()
      } else fail('此浏览器不支持 HLS')
    } catch (e) { fail(e.message) }
  }
  button.onclick = () => { if (quiet()) { status.textContent = '请先恢复小屋动态。系统低动态模式下可打开官方链接。'; return } if (!video.paused) { userPaused = true; sync() } else { userPaused = false; if (state === 'idle' || state === 'error') { player?.destroy(); player = null; ready = false; state = 'loading'; label(); init() } else play() } }
  video.addEventListener('playing', () => { state = 'playing'; delete video.dataset.fallback; document.documentElement.dataset.tv = 'playing'; label() })
  video.addEventListener('pause', () => { if (state !== 'error' && state !== 'blocked') state = 'paused'; label() })
  video.addEventListener('error', () => fail(`media error ${video.error?.code || 'unknown'}`))
  document.addEventListener('visibilitychange', sync)
  document.querySelector('#tv-official').href = config.officialURL
  document.querySelector('#tv-label').textContent = `收藏的预告片 · ${config.title}`
  video.muted = true; document.documentElement.dataset.tv = 'fallback'; label()
  if (autoplay) { state = 'loading'; label(); init() }
  Object.defineProperty(window, 'artTVDiagnostics', { get: () => ({ state, error, backend, muted: video.muted, paused: video.paused, time: video.currentTime, readyState: video.readyState, width: video.videoWidth, height: video.videoHeight, frames: video.getVideoPlaybackQuality?.().totalVideoFrames || 0, level: player?.currentLevel, levelHeight: player?.levels[player.currentLevel]?.height }) })
  return { sync }
}
