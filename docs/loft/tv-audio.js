import { roomAudio } from './sound.js?v=38'

// The TV still has exactly one picture clock. A print decoder, the slide
// projector and a second edition of the same game must never acquire its voice.
function trackFor(channel) {
  return channel.src?.match(/\/(blade|silk|sora|sword|duel)\.mp4$/)?.[1] || 'effects'
}
const assetFor = track => track === 'effects' ? 'tv-air' : 'tv-' + track

// The store supplies picture-only renditions. Make quiet cuts from the
// *displayed* frames. No second player, audio playlist or cross-origin read.
function foley(film, mix, ctx) {
  let previous, cuts, last = -Infinity, sample
  if (film.crossOrigin) {
    const canvas = document.createElement('canvas')
    canvas.width = 8
    canvas.height = 4
    sample = canvas.getContext('2d', { willReadFrequently: true })
    roomAudio.load('tv-cuts').then(buffer => { cuts = buffer })
  }
  return () => {
    if (!sample) return
    let pixels
    try {
      sample.drawImage(film, 0, 0, 8, 4)
      pixels = sample.getImageData(0, 0, 8, 4).data
    } catch {
      sample = null
      return
    }
    const before = previous
    previous = pixels
    if (!before || !cuts || ctx.currentTime - last < .48) return
    let change = 0, flash = 0
    for (let i = 0; i < pixels.length; i += 4) {
      const delta = (pixels[i]-before[i] + 2*(pixels[i+1]-before[i+1]) + pixels[i+2]-before[i+2]) / 4
      change += Math.abs(delta) / 32
      flash += delta / 32
    }
    if (change < 32) return
    const [offset, length] = flash > 48 ? [2.51,.57] : change > 72 ? [0,1.08] :
      flash < -14 ? [1.09,.76] : [1.92,.52]
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = cuts
    source.playbackRate.value = (.89 + (change % 27) / 100) * film.playbackRate
    gain.gain.value = Math.min(.77, .22 + change / 180)
    source.connect(gain).connect(mix)
    last = ctx.currentTime
    source.start(last, offset, length)
  }
}

export function televisionAudio(film, playing, draw) {
  let level = .86, muted = false, waiting = false
  try {
    const stored = Number(localStorage.getItem('loft-tv-volume'))
    if (stored > 0 && stored <= 1) level = stored
    muted = localStorage.getItem('loft-tv-sound') === 'off'
  } catch {}
  let voice, loading, prepared, failed, retry, retried = false
  const live = () => !muted && roomAudio.ready && !waiting && !film.paused && !film.ended &&
    !film.seeking && film.readyState >= 2 && playing()

  function stop() {
    loading = null
    if (!voice) return
    const { ctx, mix, source, media } = voice
    voice = null
    delete film.dataset.track
    if (media) return media.pause()
    const t = ctx.currentTime
    mix.gain.cancelScheduledValues(t)
    mix.gain.setTargetAtTime(0, t, .004)
    source.stop(t + .025)
    source.onended = () => mix.disconnect()
  }
  function reset() {
    stop()
    clearTimeout(retry)
    retried = false
    waiting = false
    failed = null
  }
  function unavailable(channel) {
    failed = channel
    // One transient network loss must not leave a whole screening silent.
    if (!retried) {
      retried = true
      retry = setTimeout(() => {
        if (failed !== channel) return
        failed = null
        draw()
      }, 1600)
    }
    draw()
  }
  function follow(media) {
    if (!film.dataset.track) return
    const pos = media.loop && media.duration ? film.currentTime % media.duration : film.currentTime
    if (performance.now() >= voice.checkAfter && !media.seeking && Math.abs(media.currentTime - pos) > .085) {
      media.currentTime = pos
      voice.checkAfter = performance.now() + 280
    }
    if (media.playbackRate !== film.playbackRate) media.playbackRate = film.playbackRate
    media.volume = level * roomAudio.level
  }
  // Start the download alongside the picture, or in the last few seconds
  // of the preceding film. Only start() can route a sound to the speakers.
  function prepare(channel) {
    if (!channel || muted || !roomAudio.ready || navigator.connection?.saveData ||
        channel === failed || channel === voice?.channel || channel === loading?.channel) return
    const name = assetFor(trackFor(channel))
    if (prepared?.name === name) return
    if (roomAudio.context) prepared = { name, buffer: roomAudio.load(name) }
    else {
      const media = new Audio(roomAudio.file(name))
      media.preload = 'auto'
      prepared = { name, media }
    }
  }
  function nativeTrack(channel, track, media, loop) {
    media.loop = loop
    media.preservesPitch = false
    // On WebKit a seek on a fresh, cached MP3 can stall it permanently at
    // HAVE_CURRENT_DATA. Start at zero gain and seek only after play resolves.
    media.volume = 0
    voice = { channel, media, checkAfter: 0 }
    media.play().then(() => {
      if (voice?.media !== media) return media.pause()
      film.dataset.track = track
      follow(media)
      draw()
    }).catch(e => {
      if (voice?.media !== media) return
      stop()
      if (e.name === 'NotAllowedError') roomAudio.blocked()
      else unavailable(channel)
    })
  }
  function start(channel) {
    const track = trackFor(channel)
    const loop = track === 'effects'
    const name = assetFor(track)
    const ready = prepared?.name === name ? prepared : null
    prepared = null
    if (!roomAudio.context)
      return nativeTrack(channel, track, ready?.media || new Audio(roomAudio.file(name)), loop)
    const ticket = loading = { channel }
    const audio = ready?.buffer || roomAudio.load(name)
    audio.then(buffer => {
      if (loading !== ticket) return
      loading = null
      if (live() !== channel) return
      if (!buffer) return unavailable(channel)
      // Decoding may have overlapped a seek or late network response.
      // Read the playhead here, never from the time the request started.
      const offset = film.currentTime
      if (!loop && offset >= buffer.duration) return
      const ctx = roomAudio.context
      const mix = ctx.createGain()
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = loop
      source.playbackRate.value = film.playbackRate
      mix.gain.value = 0
      source.connect(mix).connect(roomAudio.output)
      const t = ctx.currentTime
      mix.gain.setTargetAtTime(level, t, .012)
      source.start(t, loop ? offset % buffer.duration : offset)
      voice = { channel, ctx, source, mix, offset, t, rate: film.playbackRate,
        sample: loop ? foley(film, mix, ctx) : null }
      film.dataset.track = track
      draw()
    })
  }
  function sync() {
    const channel = live()
    if (!channel || voice && voice.channel !== channel) stop()
    if (!channel || failed === channel) return
    if (voice?.media) return follow(voice.media)
    if (voice) {
      const { source, ctx, rate, t, offset } = voice
      const stamp = offset + (ctx.currentTime - t) * rate
      if (Math.abs(stamp - film.currentTime) > .085) stop()
      else {
        if (rate !== film.playbackRate) {
          voice.offset = stamp
          voice.t = ctx.currentTime
          source.playbackRate.value = voice.rate = film.playbackRate
        }
        return
      }
    }
    if (loading?.channel !== channel) start(channel)
  }
  function change() {
    clearTimeout(retry)
    try {
      localStorage.setItem('loft-tv-volume', String(level))
      localStorage.setItem('loft-tv-sound', muted ? 'off' : 'on')
    } catch {}
    failed = null
    if (!muted && !roomAudio.ready) roomAudio.enable()
    if (voice?.mix) voice.mix.gain.setTargetAtTime(level, voice.ctx.currentTime, .014)
    sync()
    draw()
  }
  function bind(controls) {
    const button = controls.querySelector('[data-tv-sound]')
    const slider = controls.querySelector('[data-tv-volume]')
    button.onclick = () => {
      muted = !muted && roomAudio.ready && !failed
      change()
    }
    slider.oninput = () => {
      muted = +slider.value === 0
      if (!muted) level = +slider.value / 100
      change()
    }
    return () => {
      const on = !muted && roomAudio.ready && !failed
      button.disabled = slider.disabled = !roomAudio.available
      button.setAttribute('aria-pressed', String(on))
      button.title = !roomAudio.available ? '声音暂时不可用' : failed ? '重试加载声音' :
        on ? '电视静音' : !roomAudio.enabled ? '打开客厅和电视声音' : '打开电视声音'
      button.setAttribute('aria-label', button.title)
      slider.value = String(muted ? 0 : Math.round(level * 100))
    }
  }
  function status() {
    if (!roomAudio.available) return '声音不可用'
    if (muted || !roomAudio.enabled) return '已静音'
    if (!roomAudio.ready) return '轻点开声'
    if (failed) return '点喇叭重试'
    if (waiting) return '缓冲中'
    if (!film.dataset.track) return '载入声音…'
    return ['effects', 'duel'].includes(film.dataset.track) ? '画面拟音' : '实录原声'
  }
  roomAudio.onChange(() => { sync(); draw() })
  film.addEventListener('waiting', () => { waiting = true; stop(); draw() })
  for (const ev of ['pause','ended','seeking','emptied'])
    film.addEventListener(ev, () => { if (!live()) stop() })
  for (const ev of ['playing','seeked','canplay'])
    film.addEventListener(ev, () => { waiting = false; sync() })
  film.addEventListener('ratechange', sync)
  film.addEventListener('timeupdate', () => {
    sync()
    voice?.sample?.()
  })
  return { sync, reset, prepare, bind, status, unmuted: () => !muted && roomAudio.ready }
}
