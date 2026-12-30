// Web Audio shares the room clock for the train and controller. Nothing is
// fetched and no context is created until the visitor asks for sound.
const cues = {
  hit: [0, .103], key: [.203, .101], press: [.404, .157],
  plastic: [.661, .28], catch: [1.041, .372], slide: [1.513, .549], click: [2.162, .275],
  sheet: [2.537, .541], stamp: [3.178, .359], close: [3.637, .503], cup: [4.24, .55],
  splash: [4.89, 1.06], mew: [6.05, .93], chirp: [7.08, .619], purr: [7.799, 5.718], train: [13.617, 6.5],
  flight: [0, 1.9, 'air'], left: [2, .27, 'air'], right: [2.37, .29, 'air'],
  both: [2.76, .26, 'air'], meteor: [3.12, 1.72, 'air'],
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
let ctx, bus, enabled = false, level = .58, sleep, purring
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
const hidden = () => !enabled || document.hidden
const modal = () => !!document.querySelector('dialog[open]')
function load(name) {
  if (!cache.has(name)) {
    const resource = fetch(new URL('./sound/' + name + '.mp3', import.meta.url))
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
  if (!buffer || beds.has(name)) return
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
export function cue(name, amount = .34, pan = 0, delay = 0, rate = 1) {
  if (!ctx || hidden() || !cues[name]) return
  const now = performance.now()
  const id = generation
  const interval = name === 'ding' ? 1750 : ['flight','meteor','issue'].includes(name) ? 870 : 72
  if (now - (recent.get(name) ?? -Infinity) < interval) return
  recent.set(name, now)
  const [start, length, pack = 'touch'] = cues[name]
  load(pack).then((buffer) => {
    if (!buffer || hidden() || generation !== id || performance.now() - now > 800) return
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
function sync() {
  if (!ctx) return
  clearTimeout(sleep)
  fade(bus, hidden() ? 0 : level, .023)
  if (hidden()) {
    generation++
    for (const source of effects) source.stop(ctx.currentTime + .075)
    glass = null
    purring = null
    recent.clear()
    sleep = setTimeout(() => { if (hidden()) ctx.suspend().catch(() => {}) }, 140)
    return
  }
  ctx.resume().catch(() => {})
  load('touch')
  load('air')
  if (!navigator.connection?.saveData) {
    load('station')
    load('drive')
    load('harbor')
    load('trigger')
  }
  bed('bay')
  bed('night')
  if (raining()) bed('rain')
}
function arm() {
  if (!enabled || document.hidden) return
  if (!ctx) {
    try {
      ctx = new Context()
      bus = ctx.createGain()
      bus.gain.value = 0
      bus.connect(ctx.destination)
      sync()
    } catch {
      enabled = false
      label()
      button.title = '声音暂时不可用'
      return
    }
  } else if (ctx.state !== 'running') sync()
}
function label() {
  button.setAttribute('aria-pressed', String(enabled))
  button.title = enabled ? '关闭客厅声音' : '打开客厅声音'
  button.setAttribute('aria-label', button.title)
  volume.value = enabled ? String(Math.round(level * 100)) : '0'
  if (headphones) {
    headphones.setAttribute('aria-pressed', String(enabled))
    headphones.setAttribute('aria-label', button.title)
    headphones.dataset.tag = (enabled ? '收起声音' : '听听客厅') + ' · 滚轮调音量'
  }
}
function change() {
  try {
    localStorage.setItem('loft-sound', enabled ? 'on' : 'off')
    localStorage.setItem('loft-volume', String(level))
  } catch {}
  label()
  arm()
  sync()
}
let tapped = false, lastTrain, taps = 0
export function roomSounds(m) {
  if (!ctx || hidden()) return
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
  if (!Context || !button || !volume || !view) return
  try {
    enabled = localStorage.getItem('loft-sound') === 'on'
    const stored = Number(localStorage.getItem('loft-volume'))
    if (stored >= .01 && stored <= 1) level = stored
  } catch {}
  button.parentElement.hidden = false
  label()
  const speaker = button.parentElement
  function toggle() {
    enabled = !enabled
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
  // A stored preference can resume only after this page gets a real gesture.
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, arm, { capture: true, passive: true })
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pageshow', sync)
  window.addEventListener('pagehide', () => ctx?.suspend().catch(() => {}))
  new MutationObserver(() => {
    if (root.dataset.motion !== 'on') twilight = undefined
    if (ctx && !hidden() && raining()) bed('rain')
    blend()
  }).observe(root, { attributeFilter: ['data-light', 'data-rain', 'data-motion'] })
  new MutationObserver(blend).observe(document.body, { subtree: true, attributeFilter: ['open'] })

  let stroke = 0, voice = 0
  // Listen just until this paw reaches the painted touch point. The real
  // animation may still be finishing an earlier tap when input arrives.
  const pointer = document.querySelector('[data-companion]')
  let landing, pan = 0
  const contact = new MutationObserver(() => {
    const { action, frame } = pointer.dataset
    const index = { left: 8, right: 8, both: 10 }[action]
    if (Number(frame) !== index || pointer.hidden) return
    cue(action, action === 'both' ? .24 : .17, pan)
    contact.disconnect()
    clearTimeout(landing)
  })
  document.querySelector('.vista').addEventListener('pointerdown', (ev) => {
    if (hidden() || !pointer || root.dataset.player !== 'active' || ev.pointerType !== 'mouse' ||
        ev.target !== ev.currentTarget || ev.button > 2) return
    pan = (ev.clientX / innerWidth - .5) * 1.32
    contact.observe(pointer, { attributeFilter: ['data-frame'] })
    clearTimeout(landing)
    landing = setTimeout(() => contact.disconnect(), 740)
  }, { passive: true })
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
