import { TV_CONFIG } from '../art-study-video-config.js?v=11'

// One picture source serves both the glass in the painting and the enlarged
// player. Moving the video keeps the buffer, current time and user's pause.
const film = document.createElement('video')
film.id = 'tv-video'
film.muted = film.defaultMuted = film.playsInline = film.loop = true
film.crossOrigin = 'anonymous'
film.preload = 'none'
film.poster = new URL('./frames/steam-3814504880.webp', import.meta.url).href
film.disablePictureInPicture = true
film.setAttribute('aria-label', TV_CONFIG.title + ' · Steam 官方宣传片')
const mount = document.createElement('div')
mount.className = 'television-glass'
mount.setAttribute('aria-hidden', 'true')
mount.append(film)
const leadIn = 32
let engine, script, panel, owner, fallback, initialSeek
let visible = false,
  edition = false,
  paused = false
let state = 'idle',
  attempt = 0,
  frame = false,
  timeout = 0
let requested = false,
  pending = false
const wanted = () =>
  !document.hidden && !paused && (panel ? requested : visible && !edition && !navigator.connection?.saveData)

function show() {
  const onGlass = frame && !!fallback && !panel && !edition
  mount.toggleAttribute('data-ready', onGlass)
  if (fallback) {
    fallback.toggleAttribute('data-video', onGlass)
    if (onGlass) fallback.dataset.program = 'trailer'
  }
  if (!panel) return
  const playing = !film.paused && state === 'playing'
  const connecting = requested && state === 'loading'
  const unsupported = state === 'unsupported'
  panel.button.hidden = panel.time.hidden = unsupported
  panel.button.textContent = playing
    ? '暂停'
    : connecting
      ? '取消加载'
      : state === 'error'
        ? '重试播放'
        : frame
          ? '继续播放'
          : '播放预告片'
  panel.status.textContent = unsupported
    ? '这个浏览器无法播放这段视频，可以直接前往 Steam 观看。'
    : state === 'error'
      ? '连接失败，可以重试或去 Steam 看预告片。'
      : state === 'blocked'
        ? '浏览器暂停了自动播放，点播放即可继续。'
        : playing
          ? '正在静音播放'
          : connecting
            ? '正在连接 Steam…'
            : frame
              ? '已暂停'
              : '点击播放，全程静音。'
  panel.time.disabled = !frame
}
function resetSource(next) {
  attempt++
  if (initialSeek) film.removeEventListener('loadedmetadata', initialSeek)
  initialSeek = null
  clearTimeout(timeout)
  pending = false
  state = next
  requested = false
  frame = false
  film.pause()
  engine?.destroy()
  engine = null
  film.removeAttribute('src')
  film.load()
  show()
}
const fail = () => resetSource('error')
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
    state === 'error' ||
    state === 'blocked' ||
    state === 'unsupported'
  )
    return
  pending = true
  const id = ++attempt
  if (!frame) state = 'loading'
  clearTimeout(timeout)
  timeout = setTimeout(() => {
    if (id === attempt && wanted() && !frame) fail()
  }, 15000)
  show()
  try {
    if (!engine && !film.hasAttribute('src')) {
      const position = panel ? 0 : leadIn
      if (film.canPlayType('application/vnd.apple.mpegurl')) {
        if (position) {
          initialSeek = () => {
            initialSeek = null
            if (film.currentTime < 1 && film.duration > position) film.currentTime = position
          }
          film.addEventListener('loadedmetadata', initialSeek, { once: true })
        }
        film.src = TV_CONFIG.hlsURL
      } else {
        const Hls = await library()
        if (id !== attempt) return
        if (!wanted()) {
          state = 'idle'
          return
        }
        if (!Hls?.isSupported()) {
          resetSource('unsupported')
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
        hls.loadSource(TV_CONFIG.hlsURL)
        hls.attachMedia(film)
      }
    }
    if (!wanted() || id !== attempt) return
    await film.play()
    if (!wanted() && !film.paused) film.pause()
  } catch (e) {
    if (id !== attempt) return
    if (e.name === 'NotAllowedError') {
      state = 'blocked'
      clearTimeout(timeout)
    } else if (e.name !== 'AbortError') fail()
    else if (wanted()) requestAnimationFrame(update)
  } finally {
    if (id === attempt) pending = false
    show()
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
  clearTimeout(timeout)
  frame = true
  state = 'playing'
  show()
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
film.addEventListener('error', () => {
  if (state !== 'error' && film.error) fail()
})
document.addEventListener('visibilitychange', update)
window.addEventListener('pagehide', () => {
  visible = false
  film.pause()
})
window.addEventListener('pageshow', update)

export function fitTelevision(view, screen) {
  fallback = screen
  Object.assign(mount.style, {
    transform: screen.style.transform,
    clipPath: screen.style.clipPath,
    transformOrigin: '0 0',
    width: screen.style.width,
    height: screen.style.height,
  })
  if (!mount.isConnected) view.append(mount)
  if (view !== owner) {
    owner = view
    const swap = () => {
      edition = !!view.dataset.edition
      update()
    }
    new MutationObserver(swap).observe(view, { attributes: true, attributeFilter: ['data-edition'] })
    swap()
  }
  show()
  return mount.getBoundingClientRect()
}
export function clearTelevision() {
  visible = false
  fallback = null
  update()
}
export function liveTelevision(active) {
  visible = Boolean(active)
  update()
}
export function enlargeTelevision(body) {
  const controls = body.querySelector('.loft-panel-tv-actions')
  const button = controls.querySelector('button')
  const time = body.querySelector('input[type=range]')
  panel = { button, status: controls.querySelector('[role=status]'), time }
  // Opening the poster temporarily pauses a playing TV. Going from there
  // to its trailer continues the same scene, unless the viewer paused it.
  requested =
    !paused &&
    (!film.paused ||
      ((frame || state === 'loading') &&
        state !== 'blocked' &&
        document.documentElement.dataset.motion !== 'off' &&
        !matchMedia('(prefers-reduced-motion:reduce)').matches &&
        !navigator.connection?.saveData))
  time.max = Number.isFinite(film.duration) ? film.duration : TV_CONFIG.durationSeconds
  time.value = film.currentTime
  film.className = 'loft-panel-video'
  controls.before(film)
  button.onclick = () => {
    if (requested && state === 'loading') {
      paused = true
      resetSource('idle')
      return
    }
    if (!film.paused) {
      requested = false
      paused = true
    } else {
      requested = true
      paused = false
      if (state === 'error' || state === 'blocked') state = 'idle'
    }
    update()
  }
  time.oninput = () => {
    if (frame) film.currentTime = Number(time.value)
  }
  update()
  return () => {
    panel = null
    requested = false
    film.className = ''
    mount.append(film)
    // Let the dialog close and release inert state before resuming inline.
    show()
    requestAnimationFrame(update)
  }
}
