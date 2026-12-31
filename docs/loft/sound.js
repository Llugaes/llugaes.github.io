// One master for the room, the pointer and the TV. A suspended Web Audio
// context is a request for a gesture, never evidence of audible playback.
const cues = {
  hit: [0, .103], key: [.203, .101], press: [.404, .157],
  plastic: [.661, .28], catch: [1.041, .372], slide: [1.513, .549], click: [2.162, .275],
  sheet: [2.537, .541], stamp: [3.178, .359], close: [3.637, .503], cup: [4.24, .55],
  splash: [4.89, 1.06], mew: [6.05, .93], chirp: [7.08, .619], purr: [7.799, 5.718], train: [13.617, 6.5],
  flight: [0, 1.9, 'air'], left: [2, .27, 'air'], right: [2.37, .29, 'air'],
  both: [2.76, .26, 'air'], meteor: [3.12, 1.72, 'air'],
  tumble: [0, .72, 'paws'], toe: [.8, .32, 'paws'], land: [1.23, .51, 'paws'],
  flap: [0, .22, 'station'], issue: [.32, 1.2, 'station'], snip: [1.62, .68, 'station'],
  ding: [2.4, 1.85, 'station'], punch: [4.35, .24, 'station'],
  unclip: [0, .28, 'drive'], seat: [.38, .32, 'drive'], hub: [.8, .37, 'drive'],
  lock: [1.27, .39, 'drive'], rollers: [1.76, .52, 'drive'], whir: [2.38, 1.7, 'drive'],
  ferry: [0, 1.85, 'harbor'], card: [1.95, .85, 'harbor'],
  seal: [2.9, .45, 'harbor'], mail: [3.45, .9, 'harbor'],
  trigger: [0, .22, 'trigger'], stick: [.32, .21, 'trigger'],
  dilate: [.63, 1, 'trigger'], returnTime: [1.73, 1.27, 'trigger'],
}
const root = document.documentElement
const view = document.querySelector('.panorama')
const button = document.querySelector('[data-sound]')
const volume = document.querySelector('[data-volume]')
const headphones = document.querySelector('[data-headphones]')
const Context = window.AudioContext || window.webkitAudioContext
let ctx, bus, enabled = true, level = .58, sleep, purring
const mediaSupport = typeof Audio === 'function' && !!new Audio().canPlayType('audio/mpeg')
let saver = !!navigator.connection?.saveData, unavailable = !Context && !mediaSupport
let native = !Context && mediaSupport, blocked = false
const clips = new Set()
const file = name => new URL('./sound/' + name + '.mp3', import.meta.url).href
const changes = new EventTarget()
const cache = new Map()
const beds = new Map()
const loops = new Set()
let breeze = 1
export function slowRoom(speed) {
  const target = .65 + .35 * speed
  if (target === breeze || (target !== 1 && Math.abs(target-breeze)<.025)) return
  breeze = target
  for (const source of loops) {
    source.playbackRate.cancelScheduledValues(ctx.currentTime)
    source.playbackRate.setTargetAtTime(target,ctx.currentTime,.085)
  }
}
const recent = new Map()
const effects = new Set()
const raining = () => root.hasAttribute('data-rain') && root.dataset.motion === 'on'
let generation = 0, twilight
let glass, grain
const hidden = () => !enabled || document.hidden || saver
const audible = () => !hidden() && (native ? !blocked : ctx?.state === 'running')
export const roomAudio = {
  get ready() { return audible() },
  get enabled() { return enabled && !unavailable },
  get available() { return !unavailable },
  get context() { return ctx },
  get output() { return bus },
  get level() { return level },
  file, load,
  blocked() { blocked = true; refresh() },
  onChange(fn) { changes.addEventListener('change', fn) },
  enable() {
    if (unavailable) return
    enabled = true
    change()
  },
}
const modal = () => !!document.querySelector('dialog[open]')
function load(name) {
  if (!cache.has(name)) {
    const resource = fetch(file(name))
      .then((response) => {
        if (!response.ok) throw Error(name)
        return response.arrayBuffer()
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch(() => {
        cache.delete(name)
        return null
      })
    cache.set(name, resource)
  }
  return cache.get(name)
}
function fade(node, to, seconds) {
  const gain = node.gain
  gain.cancelScheduledValues(ctx.currentTime)
  gain.setTargetAtTime(to, ctx.currentTime, seconds)
}
function blend() {
  const dark = twilight ?? Number(root.dataset.light === 'off')
  const amount = modal() ? .31 : 1
  const wet = raining()
  for (const [name, gain] of beds) {
    const target = name === 'rain' ? (wet ? .35 : 0) :
      name === 'bay' ? (.16 - .065 * dark) * (wet ? .58 : 1) : wet ? 0 : .073 * dark
    fade(gain, amount * target, .44)
  }
}
async function bed(name) {
  if (beds.has(name)) return
  const buffer = await load(name)
  if (!buffer || beds.has(name) || !audible()) return
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  gain.gain.value = 0
  source.buffer = buffer
  source.loop = true
  source.playbackRate.value = breeze
  loops.add(source)
  source.connect(gain).connect(bus)
  source.start()
  beds.set(name, gain)
  blend()
}
// Some embedded browsers can play MP3 but do not expose AudioContext.
// Bound both ends of each sprite so a delayed cue cannot play the next one.
function nativeCue(pack, start, length, amount, delay, rate) {
  const audio = new Audio()
  let timer
  const clip = { audio, amount, stop() {
    clearTimeout(timer)
    audio.pause()
    clips.delete(clip)
  } }
  if (clips.size >= 6) clips.values().next().value.stop()
  clips.add(clip)
  const play = () => {
    audio.src = file(pack)
    audio.volume = level * Math.min(1, amount)
    audio.currentTime = start
    audio.playbackRate = rate
    audio.onplaying = () => {
      clearTimeout(timer)
      timer = setTimeout(clip.stop, 1000 * length / rate)
    }
    audio.onended = audio.onerror = clip.stop
    audio.play().catch(clip.stop)
  }
  if (delay) timer = setTimeout(play, delay * 1000)
  else play()
}
export function cue(name, amount = .34, pan = 0, delay = 0, rate = 1) {
  if (!audible() || !cues[name]) return
  const now = performance.now()
  const id = generation
  const interval = name === 'ding' ? 1750 : ['flight','meteor','issue'].includes(name) ? 870 : 72
  if (now - (recent.get(name) ?? -Infinity) < interval) return
  recent.set(name, now)
  const [start, length, pack = 'touch'] = cues[name]
  if (native) return nativeCue(pack, start, length, amount, delay, rate)
  load(pack).then((buffer) => {
    if (!buffer || !audible() || generation !== id || performance.now() - now > 800) return
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = amount
    source.connect(gain)
    if (pan && ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner()
      stereo.pan.value = pan
      if (['train','flight','meteor','ferry'].includes(name)) stereo.pan.linearRampToValueAtTime(-pan, ctx.currentTime + length)
      gain.connect(stereo).connect(bus)
    } else gain.connect(bus)
    if (name === 'purr') {
      if (purring) fade(purring, 0, .05)
      purring = gain
    }
    effects.add(source)
    source.start(ctx.currentTime + delay, start, length)
    source.onended = () => {
      effects.delete(source)
      if (gain === purring) purring = null
      source.disconnect()
      gain.disconnect()
    }
  })
}
let lastFoot = 0, lastVoice = -Infinity, stride = 0
export function cursorSound(action, x) {
  if (!audible()) return
  const pan = (Math.min(1, Math.max(0, x / innerWidth)) - .5) * 1.32
  const now = performance.now()
  if (action === 'roll') return cue('tumble', .64, pan)
  if (action === 'walk' || action === 'run') {
    if (now - lastFoot < 142) return
    lastFoot = now
    return cue('toe', action === 'run' ? .16 : .11, pan, 0, ++stride % 2 ? 1.19 : 1.35)
  }
  if (action === 'call' || action === 'purr') {
    if (now - lastVoice < 12000) return
    lastVoice = now
    return cue(action === 'call' ? 'chirp' : 'purr', .23, pan)
  }
  cue(action, .39, pan)
  cue(action === 'both' ? 'land' : 'toe', .7, pan, 0, action === 'right' ? .91 : 1)
}
// A fingertip pushes a thin film of water across the pane. Move one short
// band of friction with the pen. A stopped, cancelled or hidden pointer
// cannot leave a sustaining source behind.
export function wipe(distance, position) {
  if (!ctx || hidden() || !raining() || ctx.state !== 'running' || distance < .0008) return
  const now = ctx.currentTime
  if (!glass || now - glass.last > .115) {
    if (!grain) {
      grain = ctx.createBuffer(1, Math.round(ctx.sampleRate * .46), ctx.sampleRate)
      const samples = grain.getChannelData(0)
      for (let i=0; i<samples.length; i++) samples[i] = Math.random() * 2 - 1
    }
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
    const gain = ctx.createGain(), pan = ctx.createStereoPanner?.()
    source.buffer = grain
    source.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = 850
    filter.Q.value = 1.35
    gain.gain.value = 0
    source.connect(filter).connect(gain)
    if (pan) gain.connect(pan).connect(bus)
    else gain.connect(bus)
    glass = {source, filter, gain, pan, last: now - .03}
    effects.add(source)
    source.onended = () => {
      effects.delete(source)
      if (glass?.source === source) glass = null
      source.disconnect()
      filter.disconnect()
      gain.disconnect()
      pan?.disconnect()
    }
    source.start()
  }
  const { source, filter, gain, pan, last } = glass
  const speed = Math.min(1, distance / Math.max(.012, now - last))
  glass.last = now
  filter.frequency.setTargetAtTime(560 + speed * 1260, now, .027)
  pan?.pan.setTargetAtTime(Math.min(.64, Math.max(-.64, (position-.5)*1.3)),now,.045)
  fade(gain, .035 + speed * .092, .012)
  gain.gain.setTargetAtTime(0, now + .028, .018)
  source.stop(now + .15)
}
function refresh() {
  label()
  changes.dispatchEvent(new Event('change'))
  if (native) {
    for (const clip of clips) {
      if (!audible()) clip.stop()
      else clip.audio.volume = level * Math.min(1, clip.amount)
    }
    return
  }
  if (!audible()) return
  load('paws')
  load('touch')
  load('air')
  if (!navigator.connection?.saveData) {
    load('station')
    load('drive')
    load('harbor')
    load('trigger')
    bed('bay')
    bed('night')
  }
  if (raining()) bed('rain')
}
function sync() {
  if (!ctx) return refresh()
  clearTimeout(sleep)
  fade(bus, hidden() ? 0 : level, .023)
  if (hidden()) {
    generation++
    for (const source of effects) source.stop(ctx.currentTime + .075)
    glass = null
    purring = null
    recent.clear()
    sleep = setTimeout(() => { if (hidden()) ctx.suspend().catch(() => {}) }, 140)
  } else if (ctx.state !== 'running') ctx.resume().catch(refresh)
  refresh()
}
function arm() {
  if (hidden() || unavailable) return
  if (native) {
    blocked = false
    return refresh()
  }
  if (!ctx) {
    try {
      ctx = new Context()
      bus = ctx.createGain()
      bus.gain.value = 0
      bus.connect(ctx.destination)
      ctx.addEventListener('statechange', refresh)
      sync()
    } catch {
      ctx = null
      native = mediaSupport
      unavailable = !native
      enabled = native
      refresh()
      return
    }
  } else if (ctx.state !== 'running') sync()
}
function label() {
  const waiting = enabled && !audible() && !document.hidden
  button.setAttribute('aria-pressed', String(enabled))
  button.toggleAttribute('data-waiting', waiting)
  button.title = unavailable ? '声音暂时不可用' : waiting ? '轻点开启声音' : enabled ? '关闭客厅声音' : '打开客厅声音'
  button.setAttribute('aria-label', button.title)
  if (waiting) button.dataset.waiting = saver ? '点此开声' : '轻点页面开声'
  volume.value = enabled ? String(Math.round(level * 100)) : '0'
  if (headphones) {
    headphones.setAttribute('aria-pressed', String(enabled))
    headphones.setAttribute('aria-label', button.title)
    headphones.dataset.tag = (audible() ? '收起声音' : '听听客厅') + ' · 滚轮调音量'
  }
}
function change() {
  saver = false
  try {
    localStorage.setItem('loft-sound', enabled ? 'on' : 'off')
    localStorage.setItem('loft-volume', String(level))
  } catch {}
  if (enabled && !ctx) arm()
  else sync()
}
let tapped = false, lastTrain, taps = 0
export function roomSounds(m) {
  if (!audible()) return
  if (twilight === undefined || Math.abs(m.light - twilight) > .05 || (m.light !== twilight && (m.light === 0 || m.light === 1))) {
    twilight = m.light
    blend()
  }
  const distance = m.train.pos * m.train.direction
  if (lastTrain > 130 && distance <= 130) cue('train', .115, .53 * m.train.direction)
  lastTrain = distance
  if (m.buttons > .48 && !tapped) {
    const key = ['hit', 'key', 'press'][taps++ % 3]
    cue(key, m.rally > .16 ? .175 : .095, .36, 0, .93 + (taps % 5) * .034)
    tapped = true
  } else if (m.buttons < .24) tapped = false
}
function listen() {
  if (unavailable || !button || !volume || !view) return
  try {
    enabled = localStorage.getItem('loft-sound') !== 'off'
    const stored = Number(localStorage.getItem('loft-volume'))
    if (stored >= .01 && stored <= 1) level = stored
  } catch {}
  button.parentElement.hidden = false
  label()
  const speaker = button.parentElement
  function toggle() {
    enabled = !audible()
    change()
    if (enabled) cue('chirp', .26, .35)
  }
  button.onclick = toggle
  if (headphones) {
    headphones.onclick = toggle
    headphones.addEventListener('wheel', (ev) => {
      if (ev.ctrlKey || ev.metaKey || !ev.deltaY || !enabled) return
      ev.preventDefault()
      level = Math.round(Math.max(.01, Math.min(1, level - Math.sign(ev.deltaY) * .04)) * 100) / 100
      change()
      reveal()
    }, { passive: false })
  }
  let timer
  function reveal() {
    speaker.setAttribute('data-volume-up', '')
    clearTimeout(timer)
    timer = setTimeout(() => speaker.removeAttribute('data-volume-up'), 2300)
  }
  document.addEventListener('pointerdown', (e) => {
    if (speaker.contains(e.target)) {
      if (e.pointerType === 'touch') reveal()
    } else speaker.removeAttribute('data-volume-up')
  }, { passive: true })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && speaker.contains(document.activeElement)) {
      speaker.removeAttribute('data-volume-up')
      button.focus({ preventScroll: true })
    }
  })
  volume.oninput = () => {
    enabled = Number(volume.value) > 0
    if (enabled) level = Number(volume.value) / 100
    change()
    if (speaker.hasAttribute('data-volume-up')) reveal()
  }
  volume.onchange = () => cue('key', .26)
  // The first press on a speaker should unlock it, not unlock on pointerdown
  // then immediately turn it off on click. Touch unlocks on release on iOS.
  function gesture(e) {
    if (audible() || !enabled || e.repeat || !e.isTrusted) return
    if (e.target.closest?.('[data-sound],[data-headphones],[data-tv-sound]')) return
    if (saver && e.target.closest?.('[data-tv-play],[data-film]')) saver = false
    arm()
  }
  for (const ev of ['pointerdown', 'keydown', 'touchend', 'click'])
    document.addEventListener(ev, gesture, { capture: true, passive: true })
  function restore() {
    if (!ctx && !hidden()) arm()
    else sync()
  }
  document.addEventListener('visibilitychange', restore)
  window.addEventListener('pageshow', restore)
  window.addEventListener('pagehide', () => {
    for (const clip of clips) clip.stop()
    ctx?.suspend().catch(() => {})
  })
  arm()
  new MutationObserver(() => {
    if (root.dataset.motion !== 'on') twilight = undefined
    if (audible() && raining()) bed('rain')
    blend()
  }).observe(root, { attributeFilter: ['data-light', 'data-rain', 'data-motion'] })
  new MutationObserver(blend).observe(document.body, { subtree: true, attributeFilter: ['open'] })

  let stroke = 0, voice = 0
  const pet = document.querySelector('[data-pet]')
  pet.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return
    stroke = performance.now()
    cue('purr', .245, .31)
  })
  document.addEventListener('click', (event) => {
    const el = event.target.closest('a,button')
    if (!el || hidden()) return
    if (el === pet) {
      if (!event.detail) cue('purr', .245, .31)
      if (!event.detail || performance.now() - stroke < 440) {
        cue(++voice % 3 ? 'chirp' : 'mew', .24, .32)
      }
    } else if (el.matches('[data-pad]')) {
      cue('press', .27, .35)
    } else if (el.matches('[data-lamp],[data-switch-light]')) {
      cue('click', .27, .44)
    } else if (el.matches('.tea')) {
      cue('cup', .35, .14)
    } else if (el.matches('.ticket footer button')) {
      cue('sheet', .23)
      cue('stamp', .26, 0, .265)
    } else if (el.matches('.ticket [data-stop],.ticket [data-send-ticket],.ticket [data-turn-ticket],.ticket [data-next-print]')) {
      // The station handles its own navigation and copy confirmation.
      return
    } else if (el.matches('.ticket button,.ticket a,.today,[data-turn],.contact-strip button,.contents button,.framed,.camera-roll')) {
      cue('sheet', .22)
    } else if (el.matches('.console-slot,.collection,.stack,.painted-rack a,[data-pick],.surprise')) {
      cue('plastic', .3)
    } else if (el.matches('[data-film],[data-skip],[data-channel-step],.stereo')) {
      cue('key', .25, -.35)
    } else if (el.matches('.floor-case,.case-preview,.bookmark')) cue('close', .25)
  }, { capture: true })
  view.addEventListener('loft:hang', () => cue('sheet', .27, -.34))
  view.addEventListener('loft:cartridge', (ev) => {
    const insert = ev.detail?.insert
    if (!insert) return cue('sheet', .27)
    if (document.querySelector('.console-slot')?.dataset.medium === 'card') {
      cue('slide', .16, -.29, 0, 1.68)
      cue('seat', .34, -.38, .24)
      return
    }
    cue('rollers', .33, -.32)
    cue('whir', .066, -.37, .29)
  })
}
listen()
