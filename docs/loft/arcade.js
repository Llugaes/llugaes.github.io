import { brush } from './paint.js'
import { cartridge, kitten } from './kitten.js'
import { round, drawPrize, duration, goal } from './round.js'

const { sin, cos, PI } = Math
const sparkle = 'M0 -8 Q1.2 -1.4 7 0 Q1.3 1 0 8 Q-1 1 -7 0 Q-1 -1 0 -8'
function harbor(ctx, w, h, dark) {
  const { oval, grad, glow, draw, at, alpha } = brush(ctx, dark ? 1 : 0)
  const sky = dark
    ? ['#080c34', '#1a2772', '#585ca5', '#ad7792']
    : ['#121537', '#363575', '#b46591', '#ffc183']
  ctx.fillStyle = grad(0, 0, 0, h * 0.71, ...sky)
  ctx.fillRect(0, 0, w, h)
  const mx = w * 0.825,
    my = h * 0.289,
    r = Math.min(w, h) * 0.073
  oval(mx, my, r * 4, r * 4, glow(mx, my, r * 4, dark ? '#9bb5fc88' : '#ffda8088', '#fdd5a200'))
  at(mx, my, 0, r, r, () => {
    const crescent = new Path2D()
    crescent.arc(0, 0, 1, 0.47, -1.86)
    crescent.bezierCurveTo(-0.68, -0.07, 0.1, 0.72, 0.9, 0.44)
    draw(crescent, '#fff3cb')
  })
  for (let i = 0; i < 70; i++) {
    const x = (i * 133.7) % w,
      y = (i * 31.98) % (h * 0.55)
    const z = i % 7 === 0 ? 0.86 : 0.32
    alpha(0.45 + 0.36 * cos(i * 22.614), () => at(x, y, 0, z, z, () => draw(sparkle, white)))
  }
  for (let j = 0; j < 2; j++) {
    const path = new Path2D()
    path.moveTo(0, h)
    for (let i = 0; i <= 80; i++) {
      const ridge =
        0.6 +
        0.075 * j +
        0.046 * sin(i * 0.15 + 0.8 * j) -
        0.023 * cos(i * 0.34 + j * 8) -
        0.012 * sin(i * 0.93)
      path.lineTo((i * w) / 80, ridge * h)
    }
    path.lineTo(w, h)
    path.closePath()
    draw(path, j ? '#262659' : '#474281')
  }
  const horizon = h * 0.68
  ctx.fillStyle = grad(0, horizon, 0, h, '#514995', '#292562', '#11163b')
  ctx.fillRect(0, horizon, w, h)
  for (let i = 0; i < 105; i++) {
    const x = w * ((i * 0.6158) % 1)
    const y = horizon + ((8.187 * i) % (h * 0.28))
    const warm = Math.abs(x - mx) < w * 0.074
    ctx.fillStyle = warm ? '#ffd88599' : '#acb2f342'
    ctx.fillRect(x, y, 4 + 9 * (1 + sin(i * 0.4)), 1.4)
  }
  for (let i = 0; i < 57; i++) {
    const x = (i * w) / 56
    if (x > w * 0.58 && x < w * 0.89) continue
    const width = 8 + 4 * (1 + sin(i * 3.9))
    const top = horizon - 15 - 21 * Math.abs(cos(i * 2.8)) - 0.055 * Math.abs(x - w * 0.43)
    const path = new Path2D()
    path.moveTo(x - width, top + 6)
    path.lineTo(x - 1, top - 5)
    path.lineTo(x + width, top + 6)
    path.lineTo(x + width, horizon + 5)
    path.lineTo(x - width, horizon + 5)
    draw(path, i % 3 ? '#232046' : '#1e244f')
    ctx.fillStyle = i % 3 ? '#ffd489' : '#ffdaca'
    ctx.fillRect(x - 4, top + 10, 4, 5)
    if (i % 2 === 0) ctx.fillRect(x + 2, top + 10, 4, 5)
    alpha(0.57, () => oval(x - 1, top + 11, 11, 11, glow(x - 1, top + 11, 12, '#ffbb5688', '#ffb25d00')))
  }
  ctx.fillStyle = '#171937'
  ctx.fillRect(0, h * 0.93, w, h * 0.09)
  ctx.fillStyle = grad(0, h * 0.93, w, h * 0.93, '#8d6e9a', '#f6c68e', '#89739e')
  ctx.fillRect(0, h * 0.93, w, 4)
  ctx.fillStyle = '#383051'
  ctx.fillRect(0, h * 0.93 + 6, w, 4)
  for (let i = 0; i < w; i += 64) ctx.fillRect(i, h * 0.93 + 5, 3, h * 0.07)
}
const white = '#fff4de'
function burr(b) {
  const { draw, oval } = b
  const p = new Path2D()
  for (let k = 0; k < 22; k++) {
    const a = (PI * k) / 11
    const r = k % 2 ? 16 : 24
    p.lineTo(cos(a) * r, sin(a) * r)
  }
  p.closePath()
  draw(p, '#2b1f45', '#ffa4ae', 2.4)
  oval(0, 0, 15, 15, '#3b2d60')
  draw('M-11 -4 L-4 0 M11 -4 L4 0', null, '#ff9794', 4.3)
  draw('M-4 8 Q0 3 4 8', null, '#fdb899', 2.1)
}
function gameView(canvas) {
  const ctx = canvas.getContext('2d')
  const sky = document.createElement('canvas')
  let w, h, scale
  const resize = () => {
    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(devicePixelRatio || 1, 2)
    w = canvas.width = sky.width = Math.round(rect.width * dpr)
    h = canvas.height = sky.height = Math.round(rect.height * dpr)
    scale = Math.min(w / 720, h / 460)
    if (h > w) scale = w / 487
    if (!scale) return
    const backdrop = sky.getContext('2d')
    backdrop.scale(scale, scale)
    harbor(backdrop, w / scale, h / scale, document.documentElement.dataset.light === 'off')
  }
  const particles = []
  function burst(events, clock) {
    for (const e of events)
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4,
          v = 42 + Math.random() * 135
        particles.push({
          x: e.x,
          y: e.y,
          vx: cos(a) * v,
          vy: sin(a) * v - 82,
          bad: e.type === 'bump',
          born: clock,
        })
      }
  }
  function paint(stage, state, clock, quiet) {
    if (!scale) return
    const { time, x, drops, hit } = state
    ctx.drawImage(sky, 0, 0)
    const b = brush(ctx, 0)
    const { at, alpha, oval, glow, draw } = b
    const play = stage === 'running' || stage === 'paused'
    const win = stage === 'won'
    const px = play ? x : 0.5
    if (play)
      for (const d of drops) {
        const emerge = quiet ? 1 : Math.min(1, 0.48 + d.age * 3.24)
        at(
          d.x * w,
          d.y * h,
          quiet ? 0 : d.turn + sin(d.age * 4.1) * 0.12,
          scale * emerge,
          scale * emerge,
          () => {
            if (d.bad) burr(b)
            else {
              oval(0, 0, 46, 46, glow(0, 0, 46, '#ffce6f62', '#fee84100'))
              cartridge(b)
              at(18, -17, 0, 1, 1, () => draw(sparkle, '#fff9b7'))
            }
          }
        )
      }
    else if (stage === 'intro') {
      for (const k of [-1, 1])
        at(
          w * (0.5 + k * 0.28),
          h * 0.77 + sin(clock * 2 + k) * 5 * scale,
          k * 0.27,
          1.02 * scale,
          1.02 * scale,
          () => (k === 1 ? burr(b) : cartridge(b))
        )
    }
    const mode = win
      ? 'cheer'
      : stage === 'lost'
        ? 'dizzy'
        : stage === 'paused'
          ? 'sit'
          : play
            ? 'ride'
            : 'sit'
    const size = scale * (play ? 1.08 : Math.min(1.14, (h / scale) * 0.00227))
    const dash = play && !quiet && time - hit < 0.42 ? 0.18 * sin((time - hit) * 45) : 0
    const baseY = h * 0.93 - 51 * size
    at(w * px, baseY, dash, size, size, () =>
      kitten(
        ctx,
        mode,
        quiet ? 0.42 : clock % (win ? 1.32 : mode === 'dizzy' ? 2.36 : 1.6),
        -0.2,
        1,
        quiet ? 0 : clock
      )
    )
    if (quiet) return
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i],
        age = clock - p.born
      if (age >= 0.64) {
        particles.splice(i, 1)
        continue
      }
      alpha(1 - age / 0.64, () => {
        at(
          p.x * w + p.vx * age * scale,
          p.y * h + (p.vy * age + 210 * age * age) * scale,
          age * 4,
          scale,
          scale,
          () => {
            draw(sparkle, p.bad ? '#ff939e' : '#ffe891')
          }
        )
      })
    }
  }
  return {
    paint,
    resize,
    burst,
    clear() {
      particles.length = 0
    },
  }
}

export function createArcade(dialog, getSnapshot) {
  const query = (name) => dialog.querySelector(name)
  const canvas = query('.playfield'),
    screen = query('.game-screen')
  const view = gameView(canvas),
    panel = query('.round-panel'),
    action = query('[data-start]')
  const title = query('[data-banner]'),
    tip = query('[data-tip]'),
    kicker = query('.game-kicker')
  const pause = query('[data-game-pause]'),
    reward = query('[data-prize]'),
    score = query('.play-score')
  const tally = query('[data-tally]'),
    time = query('[data-time]'),
    chain = query('[data-chain]'),
    note = query('[data-score-note]')
  let game,
    stage = '',
    clock = 0,
    raf = 0,
    last = 0,
    prior = 0,
    recent = []
  const keys = new Set()
  const media = matchMedia('(prefers-reduced-motion:reduce)')
  const still = () => media.matches || document.documentElement.dataset.motion === 'off'
  const redraw = () => {
    if (dialog.open) view.paint(stage, game.state(), clock, still())
  }
  const render = (now) => {
    raf = 0
    if (!dialog.open || document.hidden) return
    const live = stage === 'running'
    if (!prior || now - prior >= 1000 / (live ? 60 : 24) - 1.3) {
      const dt = last ? Math.min(0.09, (now - last) / 1000) : 0
      last = prior = now
      clock += dt
      if (live) {
        const dir =
          Number(keys.has('ArrowRight') || keys.has('KeyD')) -
          Number(keys.has('ArrowLeft') || keys.has('KeyA'))
        game.step(dt, dir)
        const state = game.state()
        const remaining = Math.ceil(duration - state.time) + ' s'
        if (time.textContent !== remaining) time.textContent = remaining
        if (state.events.length) {
          if (!still()) view.burst(state.events, clock)
          const lastEvent = state.events.at(-1)
          note.textContent =
            lastEvent.type === 'get' ? '已接到 ' + state.caught + ' 张卡带' : '碰到刺球，连击中断'
        }
        const progress = state.caught + ' / ' + goal
        if (tally.textContent !== progress) tally.textContent = progress
        const combo =
          state.time - state.hit < 0.62 ? '连击中断' : state.combo > 1 ? state.combo + ' 连击' : ''
        if (chain.textContent !== combo) chain.textContent = combo
        if (state.result) {
          setStage(state.result)
          return
        }
      }
      redraw()
    }
    if (live || (!still() && stage !== 'paused')) raf = requestAnimationFrame(render)
  }
  function restartFrames() {
    if (raf) cancelAnimationFrame(raf)
    raf = last = prior = 0
    redraw()
    if (stage === 'running' || (!still() && stage !== 'paused')) raf = requestAnimationFrame(render)
  }
  function setStage(next) {
    stage = screen.dataset.stage = next
    keys.clear()
    const state = game.state()
    pause.hidden = score.hidden = next !== 'running'
    panel.hidden = next === 'running'
    reward.hidden = true
    reward.removeAttribute('href')
    if (next === 'intro') {
      title.textContent = '今晚玩什么？'
      tip.textContent = '24 秒接住 5 张金色卡带，抽一篇游戏评测。'
      kicker.textContent = 'DANBAI　✦　ARCADE'
      action.textContent = '开始游戏'
      action.focus({ preventScroll: true })
    }
    if (next === 'paused') {
      title.textContent = '中场休息'
      kicker.textContent = 'PAUSE'
      tip.textContent = '已接 ' + state.caught + ' 张　·　还剩 ' + Math.ceil(duration - state.time) + ' 秒'
      action.textContent = '继续游戏'
      action.focus({ preventScroll: true })
    }
    if (next === 'running') {
      tally.textContent = state.caught + ' / ' + goal
      time.textContent = Math.ceil(duration - state.time) + ' s'
      chain.textContent = ''
      canvas.focus({ preventScroll: true })
    }
    if (next === 'won') {
      const pick = drawPrize(getSnapshot(), recent)
      kicker.textContent = '过关！　最高 ' + state.best + ' 连击'
      title.textContent = pick.archive ? '一起翻翻游历' : pick.title
      tip.textContent = pick.archive
        ? '暂时没有读到评测列表。'
        : pick.article
          ? pick.live
            ? '蛋白从游戏柜里抽到了这篇评测。'
            : '这篇评测来自上次保存的游戏柜。'
          : '从本机留存的目录里抽了一盒游戏。'
      reward.href = pick.href
      reward.textContent = pick.archive ? '看游历 ↗' : pick.article ? '读评测 ↗' : '打开游戏盒 ↗'
      reward.hidden = false
      action.textContent = '再来一局'
      reward.focus({ preventScroll: true })
    }
    if (next === 'lost') {
      title.textContent = '还差 ' + (goal - state.caught) + ' 张！'
      kicker.textContent = 'TIME UP'
      tip.textContent = '这次接到了 ' + state.caught + ' 张。碰到刺球只会打断连击。'
      action.textContent = '再来一局'
      action.focus({ preventScroll: true })
    }
    if (next !== 'running') note.textContent = title.textContent + '。' + tip.textContent
    restartFrames()
  }
  function start() {
    if (stage !== 'paused') {
      game = round()
      view.clear()
      clock = 0
    }
    setStage('running')
  }
  function open() {
    if (dialog.open) return
    game = round()
    view.clear()
    clock = 0
    dialog.showModal()
    view.resize()
    setStage('intro')
  }
  function reset() {
    // The previous close event can arrive after a quick Forward navigation.
    if (dialog.open) return
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    keys.clear()
  }
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse' || e.buttons) aim(e)
    },
    { passive: true }
  )
  function aim(e) {
    if (stage !== 'running') return
    const box = canvas.getBoundingClientRect()
    game.steer((e.clientX - box.x) / box.width)
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (stage !== 'running') return
    canvas.setPointerCapture(e.pointerId)
    aim(e)
  })
  dialog.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    if (stage === 'running' && e.target === canvas && [' ', 'p', 'P'].includes(e.key)) {
      e.preventDefault()
      if (!e.repeat) setStage('paused')
      return
    }
    if (stage === 'running' && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
      e.preventDefault()
      keys.add(e.code)
    }
  })
  dialog.addEventListener('keyup', (e) => keys.delete(e.code))
  function rest() {
    if (dialog.open && stage === 'running') setStage('paused')
    keys.clear()
  }
  window.addEventListener('blur', rest)
  window.addEventListener('pagehide', rest)
  media.addEventListener('change', () => {
    if (dialog.open) restartFrames()
  })
  document.addEventListener('visibilitychange', () => {
    if (!dialog.open) return
    if (document.hidden) rest()
    else restartFrames()
  })
  new ResizeObserver(() => {
    if (dialog.open) {
      view.resize()
      redraw()
    }
  }).observe(canvas)
  dialog.addEventListener('close', reset)
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close()
  })
  query('[data-game-close]').addEventListener('click', () => dialog.close())
  pause.addEventListener('click', rest)
  action.addEventListener('click', start)
  return { open }
}
