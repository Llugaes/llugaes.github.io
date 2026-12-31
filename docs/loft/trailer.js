import { TV_CONFIG } from '../art-study-video-config.js?v=11'
import { capture } from './stills.js?v=35'
import { televisionAudio } from './tv-audio.js?v=39'

// One picture source serves both the glass in the painting and the enlarged
// player. Moving the video keeps the buffer, current time and user's pause.
const film = document.createElement('video')
film.id = 'tv-video'
film.muted = film.defaultMuted = film.playsInline = true
film.crossOrigin = 'anonymous'
film.preload = 'none'
film.disablePictureInPicture = true
const mount = document.createElement('div')
mount.className = 'television-glass'
mount.setAttribute('aria-hidden', 'true')
mount.append(film)
const initialChannel = {
  ...TV_CONFIG,
  poster: new URL('./frames/steam-3814504880.webp', import.meta.url).href,
  startSeconds: 32,
}
let channel = initialChannel
let alternate = ''
let sceneIndex = 0
let engine, script, panel, owner, observer, screen, initialSeek
let visible = false,
  paused = false
let state = 'idle',
  attempt = 0,
  frame = false,
  timeout = 0
let requested = false,
  pending = false
let jump
let transport = 0
// The same element can be retuned (or given a new frame in the same
// recording) while a grip is in flight. A previous grip must not seek it.
export function onGlass() {
  return frame && !paused && !panel && !edition() && channel && !film.error && !film.ended &&
    mount.hasAttribute('data-ready') ? { film, channel, transport } : null
}
function seekToPrint() {
  if (jump == null || !channel?.src || film.readyState < 1) return
  film.currentTime = jump
  jump = undefined
}
film.addEventListener('loadedmetadata', seekToPrint)
export function takePicture() {
  if (!frame || edition() || document.hidden) return null
  return capture(channel, film)
}
const edition = () => !!owner?.dataset.edition
const wanted = () =>
  channel &&
  !document.hidden &&
  !paused &&
  (panel ? requested : visible && !edition() && !navigator.connection?.saveData)
const hasDecodedFrame = () => film.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && film.videoWidth > 0
const audio = televisionAudio(film, () => state === 'playing' && frame && wanted() && channel, show)
film.addEventListener('play', () => {
  if (wanted() && !frame) audio.prepare(channel)
})
export function planNextAudio(upNext) {
  film.addEventListener('timeupdate', () => {
    if (!film.dataset.track || film.paused || film.seeking || film.ended || !continuousPlayback()) return
    if (channel?.scenes && sceneIndex + 1 < channel.scenes.length) return
    if (film.duration - film.currentTime <= 8) audio.prepare(upNext())
  })
}
// Only called after the visitor explicitly selects the embedded live player.
// Leave further volume changes to the player's own controls.
export function livePlayer(url) {
  const player = new URL(url)
  player.searchParams.set('mute', audio.unmuted() ? '0' : '1')
  return player.href
}

function describeChannel() {
  if (channel?.poster) film.poster = channel.poster
  else film.removeAttribute('poster')
  const label = channel?.src ? '本人实录' : channel?.scenes ? '官网片段' : 'Steam 官方宣传片'
  film.setAttribute('aria-label', channel ? channel.title + ' · ' + label : '电视')
}
describeChannel()

function releaseScreen() {
  screen?.removeAttribute('data-video')
  if (screen?.dataset.program === 'trailer') delete screen.dataset.program
}

function show() {
  audio.sync()
  const onGlass = frame && !!screen && !panel && !edition()
  mount.toggleAttribute('data-ready', onGlass)
  const waiting = channel && !frame && !panel && !edition() && visible
  if (waiting && (state === 'loading' || state === 'error' || state === 'blocked')) {
    mount.dataset.signal = state === 'loading' ? (alternate ? '切换线路' : '读取中') :
      state === 'blocked' ? '点电视播放' : '点电视重试'
  } else delete mount.dataset.signal
  if (onGlass) {
    screen.setAttribute('data-video', '')
    screen.dataset.program = 'trailer'
  } else releaseScreen()
  if (!panel) return
  panel.sound()
  const playing = !film.paused && state === 'playing'
  const connecting = requested && state === 'loading'
  const unsupported = state === 'unsupported'
  panel.button.hidden = panel.time.hidden = !channel || unsupported
  panel.button.textContent = playing
    ? '暂停'
    : connecting
      ? '取消加载'
      : state === 'error'
        ? '重试播放'
        : frame
          ? film.ended ? '重新播放' : '继续播放'
          : channel?.src
            ? '播放实录'
            : channel?.scenes ? '播放片段' : '播放预告片'
  panel.status.textContent = unsupported
    ? '这个浏览器无法播放这段视频，可以直接前往 Steam 观看。'
    : state === 'error'
      ? channel?.src || channel?.scenes
        ? '播放失败，可以重试。'
        : '连接失败，可以重试或去 Steam 看预告片。'
      : state === 'blocked'
        ? '浏览器暂停了自动播放，点播放即可继续。'
        : playing
          ? audio.status()
          : connecting
            ? channel?.src
              ? '正在加载实录…'
              : channel?.scenes ? '正在加载片段…' : '正在连接 Steam…'
            : frame
              ? film.ended ? '本片已放完' : '已暂停'
              : channel
                ? '点播放开始'
                : ''
  panel.time.disabled = !frame
  if (panel.camera) {
    panel.camera.hidden = !channel?.src
    panel.camera.disabled = !frame
  }
}
function resetSource(next) {
  audio.reset()
  transport++
  if (film.playbackRate !== 1) film.playbackRate = 1
  attempt++
  jump = undefined
  if (initialSeek) film.removeEventListener('loadedmetadata', initialSeek)
  initialSeek = null
  clearTimeout(timeout)
  pending = false
  state = next
  requested = false
  frame = false
  film.pause()
  const previous = engine
  engine = null
  previous?.destroy()
  if (previous || film.hasAttribute('src')) {
    film.removeAttribute('src')
    film.load()
  }
  show()
}
function fail(reason = 'error') {
  const failed = channel
  const hostname = failed?.hlsURL?.match(/^https:\/\/video\.(akamai|fastly)\.steamstatic\.com\//)?.[1]
  if (hostname && !alternate && reason === 'error') {
    // Keep the exact trailer, track, and game even when a CDN loses a segment.
    // A late failure behind a lifted box must still arm the alternate.
    // update() defers loading until the television is visible again.
    const resume = requested
    alternate = failed.hlsURL.replace('.' + hostname + '.', hostname === 'akamai' ? '.fastly.' : '.akamai.')
    resetSource('loading')
    requested = resume
    update()
    return
  }
  const skip = !panel && wanted() && failed?.hlsURL
  resetSource(reason)
  if (skip) window.dispatchEvent(new CustomEvent('loft:no-signal', { detail: failed.gameId }))
}
function library() {
  if (window.Hls) return Promise.resolve(window.Hls)
  if (!script)
    script = new Promise((ok, no) => {
      const tag = document.createElement('script')
      tag.src = new URL('../assets/art-study/vendor/hls.light-1.6.13.min.js', import.meta.url).href
      tag.onload = () => ok(window.Hls)
      tag.onerror = () => {
        script = null
        tag.remove()
        no(Error('player'))
      }
      document.head.append(tag)
    })
  return script
}
async function start() {
  if (
    pending ||
    !wanted() ||
    !film.paused ||
    (film.ended && state === 'playing') ||
    state === 'error' ||
    state === 'blocked' ||
    state === 'unsupported'
  )
    return
  pending = true
  const id = ++attempt
  const { startSeconds: position = 0 } = channel
  const src = channel.scenes?.[sceneIndex] || channel.src
  const hlsURL = alternate || channel.hlsURL
  if (!frame) state = 'loading'
  clearTimeout(timeout)
  timeout = setTimeout(() => {
    if (id === attempt && wanted() && !frame) fail()
  }, hlsURL && !alternate ? 7800 : 15000)
  show()
  try {
    if (!engine && !film.hasAttribute('src')) {
      if (channel.scenes) film.removeAttribute('crossorigin')
      else film.crossOrigin = 'anonymous'
      if (src || film.canPlayType('application/vnd.apple.mpegurl')) {
        if (position) {
          initialSeek = () => {
            initialSeek = null
            if (film.currentTime < 1 && film.duration > position) film.currentTime = position
          }
          film.addEventListener('loadedmetadata', initialSeek, { once: true })
        }
        film.src = src || hlsURL
      } else {
        const Hls = await library()
        if (id !== attempt) return
        if (!wanted()) {
          state = 'idle'
          return
        }
        if (!Hls?.isSupported()) {
          fail('unsupported')
          return
        }
        const hls = (engine = new Hls({
          startPosition: position,
          maxBufferLength: 10,
          maxMaxBufferLength: 16,
          backBufferLength: 5,
          enableWorker: true,
          startLevel: 0,
          fragLoadingMaxRetry: 2,
        }))
        hls.on(Hls.Events.ERROR, (_, reason) => {
          if (reason.fatal && engine === hls) fail()
        })
        hls.loadSource(hlsURL)
        hls.attachMedia(film)
      }
    }
    if (!wanted() || id !== attempt) return
    await film.play()
    if (id === attempt && !wanted() && !film.paused) film.pause()
  } catch (e) {
    if (id !== attempt) return
    if (e.name === 'NotAllowedError') {
      state = 'blocked'
      clearTimeout(timeout)
    } else if (e.name !== 'AbortError') fail()
    else if (wanted()) requestAnimationFrame(update)
  } finally {
    if (id === attempt) {
      pending = false
      show()
    }
  }
}
function update() {
  if (!wanted()) {
    film.pause()
    clearTimeout(timeout)
    if (frame) state = 'paused'
  } else start()
  show()
}
film.addEventListener('playing', () => {
  if (!wanted()) {
    film.pause()
    return
  }
  if (film.paused || !hasDecodedFrame()) return
  clearTimeout(timeout)
  frame = true
  state = 'playing'
  show()
  window.dispatchEvent(new CustomEvent('loft:on-air', { detail: channel }))
})
film.addEventListener('pause', () => {
  show()
  // Closing the dialog while a seek resolves can deliver its queued pause
  // after the glass is visible again. Read the new owner on the next frame.
  if (wanted()) requestAnimationFrame(update)
})
film.addEventListener('timeupdate', () => {
  if (!panel || !Number.isFinite(film.duration)) return
  panel.time.max = film.duration
  panel.time.value = film.currentTime
})
let previousTime = -1
export function televisionBeat() {
  if (!frame || panel || !wanted() || edition() || film.seeking || film.paused) return false
  const now = film.currentTime
  const from = previousTime
  previousTime = now
  return now > from && now - from < .36 && channel.inputs?.some((t) => t > from && t <= now)
}
film.addEventListener('ended', () => {
  if (!channel || !frame || !film.ended) return
  const id = attempt
  // Several official reels are made of short consecutive shots. Only the
  // last shot ends the program (also for a one-off, reduced-motion play).
  if (!channel.scenes || sceneIndex + 1 >= channel.scenes.length) {
    window.dispatchEvent(new CustomEvent('loft:ended', { detail: String(channel.gameId) }))
    if (id === attempt && panel && !continuousPlayback()) {
      requested = false
      paused = true
      state = 'paused'
      show()
      return
    }
  }
  if (id === attempt && wanted()) {
    if (channel.scenes?.length > 1) {
      sceneIndex = (sceneIndex + 1) % channel.scenes.length
      const resume = requested
      resetSource('idle')
      requested = resume
      update()
      return
    }
    film.currentTime = 0
    state = 'paused'
    update()
  }
})
film.addEventListener('error', () => {
  if (channel && film.hasAttribute('src') && state !== 'error' && film.error) fail()
})
document.addEventListener('visibilitychange', update)
window.addEventListener('pagehide', () => {
  visible = false
  film.pause()
})
window.addEventListener('pageshow', update)

export function fitTelevision(view, nextScreen) {
  if (screen !== nextScreen) {
    releaseScreen()
    screen = nextScreen
  }
  Object.assign(mount.style, {
    transform: screen.style.transform,
    clipPath: screen.style.clipPath,
    transformOrigin: '0 0',
    width: screen.style.width,
    height: screen.style.height,
  })
  if (mount.parentElement !== view) view.append(mount)
  if (view !== owner) {
    owner = view
    observer?.disconnect()
    observer = new MutationObserver(update)
    observer.observe(view, { attributes: true, attributeFilter: ['data-edition'] })
    update()
  }
  show()
  return mount.getBoundingClientRect()
}
export function clearTelevision() {
  visible = false
  releaseScreen()
  screen = null
  update()
}
export function liveTelevision(active) {
  visible = Boolean(active)
  update()
}
export const continuousPlayback = () =>
  document.documentElement.dataset.motion === 'on' && !navigator.connection?.saveData

function rewindEndedFilm() {
  if (!film.ended || !frame) return
  if (sceneIndex) {
    sceneIndex = 0
    resetSource('idle')
  } else film.currentTime = 0
}
export function tuneTelevision(config, { play = false, seek } = {}) {
  if (play || Number.isFinite(seek)) transport++
  const sameChannel =
    config?.gameId === channel?.gameId && config?.src === channel?.src && config?.hlsURL === channel?.hlsURL
  channel = config
  if (!sameChannel) {
    alternate = ''
    sceneIndex = 0
    paused = false
    previousTime = -1
    resetSource('idle')
  }
  describeChannel()
  if (panel && !sameChannel) {
    panel.time.max = channel?.durationSeconds ?? 0
    panel.time.value = 0
  }
  if (channel && play) {
    rewindEndedFilm()
    requested = !!panel
    paused = false
    if (state === 'error' || state === 'blocked') {
      alternate = ''
      state = 'idle'
    }
  }
  if (channel?.src && Number.isFinite(seek)) {
    jump = seek
    seekToPrint()
  }
  update()
}
export function enlargeTelevision(body) {
  const controls = body.querySelector('.loft-panel-tv-actions')
  const button = controls.querySelector('[data-tv-play]')
  const time = controls.querySelector('[data-tv-time]')
  const currentPanel = (panel = { button, status: controls.querySelector('[role=status]'), time,
    camera: controls.querySelector('[data-snap]'), sound: audio.bind(controls) })
  // Opening the poster temporarily pauses a playing TV. Going from there
  // to its trailer continues the same scene, unless the viewer paused it.
  requested =
    !paused &&
    (!film.paused ||
      ((frame || state === 'loading' || state === 'idle') &&
        state !== 'blocked' &&
        continuousPlayback()))
  time.max = Number.isFinite(film.duration) ? film.duration : (channel?.durationSeconds ?? 0)
  time.value = film.currentTime
  film.className = 'loft-panel-video'
  controls.before(film)
  button.onclick = () => {
    if (!channel || panel !== currentPanel) return
    if (requested && state === 'loading') {
      paused = true
      resetSource('idle')
      return
    }
    if (!film.paused) {
      requested = false
      paused = true
    } else {
      rewindEndedFilm()
      requested = true
      paused = false
      if (state === 'error' || state === 'blocked') {
        alternate = ''
        state = 'idle'
      }
    }
    update()
  }
  time.oninput = () => {
    if (frame && panel === currentPanel) film.currentTime = Number(time.value)
  }
  update()
  return () => {
    if (panel !== currentPanel) return
    panel = null
    requested = false
    film.className = ''
    mount.append(film)
    // Let the dialog close and release inert state before resuming inline.
    show()
    requestAnimationFrame(update)
  }
}
