import { actions } from './puppet.js'
import { kitten } from './kitten.js'

const tips = {
  idle: '稍微停一下，看看蛋白在等谁。',
  walk: '慢慢移动鼠标，四只爪子交替落地。',
  run: '快速移动，后腿蹬地，尾巴转向。',
  sit: '移到游戏封面上，抱好手柄等你选。',
  load: '读盘时头顶的星星会转起来。',
  lie: '关灯，蛋白就慢慢趴下。',
  sleep: '停久一点，它会抱着手柄睡着。',
  wake: '再动一下鼠标，把它叫醒。',
  left: '按鼠标左键，左爪出招。',
  right: '按右键抬爪格挡，浏览器菜单照常打开。',
  both: '按中键，或者帮沙发上的蛋白按手柄。',
  dizzy: '快速来回晃动鼠标，小心它转晕。',
  purr: '摸摸大蛋白，或小幅来回晃动鼠标。',
  stretch: '开着灯等一会儿，看看它怎么伸懒腰。',
  call: '这是蛋白无声的招呼。',
  roll: '滚动页面时，它也跟着翻个跟头。',
  carry: '把窗边的游戏盒拖到大蛋白的手柄上。',
  book: '移到游历或评测上，翻开那一页。',
  camera: '移到相册上，蛋白举起相机。',
  calendar: '停在单机日历上，看看下个发售日。',
  ride: '小游戏里，站上手柄去接卡带。',
  cheer: '接到 5 张卡带就能看到它庆祝。',
}
const get = (id) => document.getElementById(id)
const view = get('main-pose')
const ctx = view.getContext('2d')
const reduce = matchMedia('(prefers-reduced-motion:reduce)')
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
  playing = !reduce.matches && document.documentElement.dataset.motion !== 'off',
  last = 0,
  raf = 0
const frames = () => Math.max(12, Math.round(actions[key][1] * 30))
function draw() {
  const [label, length] = actions[key]
  const n = frames(),
    i = Math.min(n - 1, Math.floor((elapsed * n) / length))
  const x = (dir % 3) - 1,
    y = Math.floor(dir / 3) - 1
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, view.width, view.height)
  ctx.translate(475, 346)
  ctx.scale(3.75, 3.75)
  kitten(ctx, key, elapsed, x, y, elapsed, debug)
  get('seek').value = String(i)
  get('seek').setAttribute('aria-valuetext', label + ' 第 ' + (i + 1) + ' 帧')
  get('frames').textContent = i + 1 + ' / ' + n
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
  draw()
  if (playing && !document.hidden) raf = requestAnimationFrame(loop)
}
function select(name) {
  key = name
  elapsed = playing ? 0 : actions[key][1] * 0.31
  if (!['walk', 'carry', 'run', 'stretch'].includes(key)) dir = 4
  else if (dir === 4) dir = 3
  sync()
}
if (ctx && typeof Path2D === 'function') {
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
    c.scale(1.34, 1.34)
    kitten(
      c,
      name,
      name === 'dizzy' ? 1.31 : name === 'lie' ? 1.28 : name === 'roll' ? 0.255 : length * 0.276,
      -1,
      0.2,
      1.4
    )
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
  reduce.addEventListener('change', () => {
    if (reduce.matches) playing = false
    sync()
  })
  window.addEventListener('hashchange', () => select(valid(location.hash.slice(1))))
  document.querySelector('.desk').hidden = false
  select(key)
}
