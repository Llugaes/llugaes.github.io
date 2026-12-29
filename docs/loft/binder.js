import { clips as actions } from './tabby.js?v=15'
import { renderPose, fetchPose, slot, frameAt, liveModel, continuous } from './sprites.js?v=15'

const tips = {
  idle: '停下鼠标，蛋白的耳朵和尾巴还在动。',
  walk: '慢慢移动鼠标，四只爪子交替落地。',
  run: '快速移动鼠标，蛋白会蹬地跑起来。',
  sit: '停一会儿，蛋白会坐下来。',
  load: '等待读盘时，三颗星星在头顶打转。',
  lie: '鼠标歇久了，小蛋白会就地趴下。',
  sleep: '小蛋白打个盹，沙发上的蛋白还在通宵打游戏。',
  wake: '轻轻挪一下鼠标，把小蛋白叫醒。',
  left: '按左键，蛋白抬高左爪再拍下。',
  right: '按右键，蛋白抬高右爪再拍下。按住 Shift 可打开右键菜单。',
  both: '按下鼠标中键，蛋白张开两只前爪，再一起扑下。',
  dizzy: '快速左右晃动鼠标，蛋白会转晕。',
  purr: '轻轻来回晃动鼠标，蛋白会转身蹭蹭。',
  stretch: '等一等，看它把前爪伸到最远。',
  call: '张嘴打个招呼。',
  roll: '滚轮控制翻滚方向。连续滚动时，蛋白会蜷成一团。',
  push: '拖动地毯上的游戏盒，让小蛋白把它推到手柄边。',
}
let lastFrame = '',
  loading = ''
const directions3D = [-3, 4, 3, -2, 0, 2, -1, 0, 1]
const get = (id) => document.getElementById(id)
const view = get('main-pose')
const ctx = view.getContext('2d')
const root = document.documentElement
const names = Object.keys(actions)
const directions = ['左上', '向上', '右上', '向左', '正面', '向右', '左下', '向下', '右下']
const choices = document.querySelector('.choices')
const compass = document.querySelector('.compass')
const valid = (key) => (Object.hasOwn(actions, key) ? key : 'run')
let key = valid(location.hash.slice(1)),
  debug = false,
  elapsed = 0,
  speed = 1,
  dir = 3,
  playing = root.dataset.motion === 'on',
  last = 0,
  raf = 0
const frames = () => actions[key][2]
const film = get('film')
let printed = '',
  selected = null

function markFrame(i) {
  const tile = film.children[i]
  if (!tile) return
  if (selected !== tile) {
    selected?.removeAttribute('aria-current')
    tile.setAttribute('aria-current', 'true')
    selected = tile
  }
  if (!playing) {
    if (tile.offsetLeft < film.scrollLeft) film.scrollLeft = tile.offsetLeft
    else if (tile.offsetLeft + tile.offsetWidth > film.scrollLeft + film.clientWidth)
      film.scrollLeft = tile.offsetLeft + tile.offsetWidth - film.clientWidth
  }
}
async function printFrames() {
  const action = key
  const d = directions3D[dir]
  const token = [key, d, debug].join('/')
  if (token === printed) return
  printed = token
  const list = document.createDocumentFragment()
  film.replaceChildren()
  if (!(await fetchPose(action)) || printed !== token) return
  for (let i = 0; i < frames(); i++) {
    const tile = document.createElement('button')
    tile.type = 'button'
    tile.setAttribute('aria-label', actions[action][0] + ' 第 ' + (i + 1) + ' 帧')
    tile.tabIndex = i === 0 ? 0 : -1
    const thumb = document.createElement('canvas')
    thumb.setAttribute('aria-hidden', 'true')
    thumb.width = 150
    thumb.height = 134
    const c = thumb.getContext('2d')
    c.translate(75, 73)
    renderPose(c, action, i, d, 176, debug)
    tile.append(thumb, String(i + 1).padStart(2, '0'))
    tile.onclick = () => {
      playing = false
      elapsed = ((i + 0.00001) / frames()) * actions[key][1]
      sync()
    }
    tile.onfocus = () => {
      const old = film.querySelector('button[tabindex="0"]')
      if (old) old.tabIndex = -1
      tile.tabIndex = 0
    }
    tile.onkeydown = (e) => {
      const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: frames() - 1 }[e.key]
      if (next === undefined) return
      e.preventDefault()
      const current = film.children[(next + frames()) % frames()]
      current.focus({ preventScroll: true })
      current.click()
    }
    list.append(tile)
  }
  film.append(list)
  film.scrollLeft = 0
  markFrame(Number(get('seek').value))
}
function draw() {
  const [label, length] = actions[key]
  const n = frames(),
    i = Math.min(n - 1, Math.floor((elapsed * n) / length))
  const d = directions3D[dir]
  const time = playing && continuous() ? elapsed / length : i / (n - 1)
  const token = [key, d, i, time, debug].join('/')
  if (token === lastFrame) return
  const { kind } = slot(key, i, d)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, view.width, view.height)
  ctx.translate(475, 346)
  if (renderPose(ctx, key, i, d, 733, debug, playing ? { at: time } : {})) lastFrame = token
  else if (loading !== kind) {
    loading = kind
    fetchPose(kind).then((sheet) => {
      if (loading !== kind) return
      loading = ''
      if (sheet) draw()
      else get('tip').textContent = '动作图暂时没有加载，稍后可以重试。'
    })
  }
  get('seek').value = String(i)
  get('seek').setAttribute('aria-valuetext', label + ' 第 ' + (i + 1) + ' 帧')
  get('frames').textContent = i + 1 + ' / ' + n
  markFrame(i)
}
function loop(now) {
  raf = 0
  if (!playing || document.hidden) return
  if (!last || now - last >= 1000 / 60 - 1.7) {
    if (last) elapsed = (elapsed + Math.min(0.08, (now - last) * 0.001) * speed) % actions[key][1]
    last = now
    draw()
  }
  raf = requestAnimationFrame(loop)
}
function sync() {
  if (raf) cancelAnimationFrame(raf)
  raf = last = 0
  get('pause').textContent = playing ? '暂停' : '播放'
  get('bones').textContent = debug ? '隐藏骨骼' : '显示骨骼'
  get('bones').setAttribute('aria-pressed', String(debug))
  for (const button of choices.children)
    button.setAttribute('aria-pressed', String(button.dataset.name === key))
  for (const [i, button] of [...compass.children].entries())
    button.setAttribute('aria-pressed', String(i === dir))
  for (const button of document.querySelectorAll('[data-rate]'))
    button.setAttribute('aria-pressed', String(speed === Number(button.dataset.rate)))
  const [label, length] = actions[key]
  get('pose-name').textContent = label
  document.querySelector('.scene-title small').textContent =
    String(names.indexOf(key) + 1).padStart(2, '0') + '　/　' + length + ' s'
  get('tip').textContent = tips[key]
  get('seek').max = String(frames() - 1)
  printFrames()
  draw()
  if (!playing) markFrame(Number(get('seek').value))
  if (playing && !document.hidden) raf = requestAnimationFrame(loop)
}
function select(name) {
  key = name
  elapsed = playing ? 0 : actions[key][1] * 0.31
  if (key === 'roll') dir = 5
  else if (!['walk', 'push', 'run', 'stretch', 'left', 'right'].includes(key)) dir = 4
  else if (dir === 4) dir = 3
  sync()
}
if (ctx && typeof Path2D === 'function') {
  await liveModel
  for (const name of names) {
    const [label, length] = actions[name]
    const button = document.createElement('button')
    button.dataset.name = name
    button.type = 'button'
    const thumb = document.createElement('canvas')
    thumb.width = 232
    thumb.height = 210
    thumb.setAttribute('aria-hidden', 'true')
    const c = thumb.getContext('2d')
    c.translate(117, 117)
    c.scale(1.1, 1.1)
    const preview = {
      dizzy: 0.57,
      lie: 0.69,
      roll: 0.37,
      stretch: 0.48,
      both: 0.24,
      left: 0.24,
      right: 0.24,
      walk: 0.04,
      run: 0.78,
      load: 0.2,
      purr: 0.11,
    }
    const index = frameAt(name, (preview[name] ?? 0.28) * length)
    const d = ['walk', 'run', 'push', 'stretch', 'left', 'right'].includes(name)
      ? -2
      : name === 'both'
        ? 0
        : -1
    const { kind } = slot(name, index, d)
    fetchPose(kind).then((sheet) => {
      if (sheet) renderPose(c, name, index, d, 266)
    })
    button.append(thumb, label)
    button.onclick = () => {
      select(name)
      try {
        history.replaceState(null, '', '#' + name)
      } catch {}
      if (view.getBoundingClientRect().top < -8)
        document.querySelector('.studio').scrollIntoView({ block: 'start' })
    }
    choices.append(button)
  }
  for (const [i, heading] of directions.entries()) {
    const btn = document.createElement('button')
    btn.textContent = '↖↑↗←•→↙↓↘'[i]
    btn.setAttribute('aria-label', heading)
    btn.title = heading
    btn.onclick = () => {
      dir = i
      sync()
    }
    compass.append(btn)
  }
  function step(delta) {
    playing = false
    const n = frames(),
      length = actions[key][1]
    elapsed = ((((Math.floor((elapsed * n) / length) + n + delta) % n) + 0.00001) / n) * length
    sync()
  }
  get('prev').onclick = () => step(-1)
  get('next').onclick = () => step(1)
  get('seek').oninput = () => {
    playing = false
    elapsed = ((Number(get('seek').value) + 0.00001) / frames()) * actions[key][1]
    sync()
  }
  get('bones').onclick = () => {
    debug = !debug
    sync()
  }
  get('pause').onclick = () => {
    playing = !playing
    sync()
  }
  for (const btn of document.querySelectorAll('[data-rate]'))
    btn.onclick = () => {
      speed = Number(btn.dataset.rate)
      sync()
    }
  document.addEventListener('visibilitychange', sync)
  // Never interrupt manual frame stepping by starting playback from another tab.
  new MutationObserver(() => {
    if (root.dataset.motion === 'off' && playing) {
      playing = false
      sync()
    }
  }).observe(root, { attributes: true, attributeFilter: ['data-motion'] })
  window.addEventListener('hashchange', () => select(valid(location.hash.slice(1))))
  document.querySelector('.desk').hidden = false
  select(key)
}
