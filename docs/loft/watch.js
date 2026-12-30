import { escapeHTML as e } from '../content.js'
import { channels, featured, publisher, live, stationId, byStation, filmLabel } from './programs.js?v=15'
import { enlargeTelevision, continuousPlayback, takePicture } from './trailer.js?v=35'
import { number, art, boxLink, photoLink, articleLink, jacket } from './collection.js?v=31'
import { lookup, presented, station, switchTo, dialIndex, cycling, cycle, print, onWall, wallGame, pinned, lineup, hang, wallStill, replayPrint, developWall, loopingWall, changeWallLoop } from './furniture.js?v=35'
import { updateStackButton, bindStackButton } from './next-cases.js?v=35'
import { cue } from './sound.js?v=33'
import { readStill, frameStep } from './stills.js?v=35'
import { tapActions } from './tap.js?v=22'

function listen(node, f) {
  node.addEventListener('keydown', f)
  return () => node.removeEventListener('keydown', f)
}

// A short horizontal pull on the paused recording moves its film one frame
// at a time. The range below it remains the coarse control for long seeks.
function jogWheel(screen) {
  const video = screen.querySelector('video')
  const counter = document.createElement('div')
  counter.className = 'film-jog'
  counter.hidden = true
  counter.innerHTML = '<button type="button" aria-label="上一帧" aria-keyshortcuts=",">‹</button>' +
    '<time title="左右拖动画面逐帧选"></time><button type="button" aria-label="下一帧" aria-keyshortcuts=".">›</button>'
  screen.append(counter)
  const [back, display, forward] = counter.children
  const signal = new AbortController()
  const bind = (name, fn) => video.addEventListener(name, fn, {signal:signal.signal})
  const now = () => video.paused && video.readyState >= 1 && screen.querySelector('[data-snap]:enabled:not([hidden])') &&
    channels[station()]
  let drag, pulled
  function paint() {
    const film = now()
    const current = film && frameStep(film,video.currentTime,0)
    counter.hidden = !current
    if (!current) return
    display.textContent = current.stamp
    back.disabled = frameStep(film,current.time,-1).time === current.time
    forward.disabled = frameStep(film,current.time,1).time === current.time
  }
  function nudge(delta, origin = video.currentTime) {
    const film = now()
    const next = film && frameStep(film,origin,delta)
    if (!next || Math.abs(next.time-video.currentTime)<.0005) return
    video.currentTime = next.time
    paint()
    cue('key', .115, 0, 0, delta<0 ? .82 : 1.12)
  }
  back.onclick = () => nudge(-1)
  forward.onclick = () => nudge(1)
  for (const type of ['pause','playing','seeked','timeupdate','emptied','ended']) bind(type,paint)
  bind('pointerdown', ev => {
    pulled = false
    if (drag || !ev.isPrimary || ev.button || counter.hidden) return
    drag = { id:ev.pointerId, x:ev.clientX, origin:video.currentTime, film:now() }
    video.setPointerCapture(ev.pointerId)
  })
  bind('pointermove', ev => {
    if (ev.pointerId !== drag?.id || now() !== drag.film) return
    const distance = ev.clientX-drag.x
    if (!pulled && Math.abs(distance)<6) return
    pulled = true
    const pitch = Math.max(5,Math.min(11,video.clientWidth/65))
    nudge(Math.round(distance/pitch),drag.origin)
  })
  for (const type of ['lostpointercapture','pointercancel','pointerup']) bind(type,ev => {
    if (drag?.id === ev.pointerId) drag = null
  })
  bind('click',ev => {
    if (!pulled && !ev.ctrlKey && !ev.metaKey) screen.querySelector('[data-tv-play]').click()
  })
  paint()
  return {
    nudge, paint,
    close() { signal.abort(); counter.remove() },
  }
}
export function screening(body, route, ui) {
  let release = null
  let bili = false
  const moment = route.id.match(/^([a-z0-9-]+)-at-([a-z]+-\d+)$/)
  const jump = moment && readStill(moment[1], moment[2])
  const target = jump?.film || byStation.get(route.id)
  if (target && (jump || target !== channels[station()])) switchTo(channels.indexOf(target), false, true, jump?.time)
  const strip = (show, i) => {
    const kind = show.src ? '实录' : show.scenes ? '片段' : 'PV'
    const label = (show.edition ? filmLabel(show) : kind) + ' · ' + show.title
    return '<button type="button" ' + (show.src ? 'data-personal ' : '') + 'data-film="' + i + '" aria-label="' + e(label) + '">' +
      '<img src="' + e(art(show.gameId)) + '" alt="" draggable="false" loading="lazy">' +
      '<i>' + number(i + 1) + '</i><b>' + kind + '</b></button>'
  }
  body.innerHTML = '<section class="cinema">' +
    '<div class="screening-room"><div class="cinema-screen"></div>' +
    '<div class="credits"><div><small></small><h3></h3></div><div class="show-links"></div></div></div>' +
    '<aside class="dial"><div class="dial-top"><button type="button" data-skip="-1" aria-label="上一个频道">‹</button>' +
      '<button type="button" data-cycle></button><button type="button" data-skip="1" aria-label="下一个频道">›</button></div>' +
      '<button class="bili-station" type="button" data-live><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="15" rx="4"/><path d="m7 2 4 4m6-4-4 4M8 12v3m8-3v3"/></svg> B 站直播间</button>' +
      '<div class="reel-slot">' + featured.map(strip).join('') + '</div></aside></section>'
  const room = body.querySelector('.cinema')
  const screen = room.querySelector('.cinema-screen')
  const legal = room.querySelector('.show-links')
  const cycleButton = room.querySelector('[data-cycle]')
  const liveButton = room.querySelector('[data-live]')
  const stamp = room.querySelector('.credits small')
  const name = room.querySelector('h3')
  const isFilm = () => station() >= 0 && !bili
  let fadePrint, wheel, pendingShot
  function pin() {
    const snap = screen.querySelector('[data-snap]')
    if (!isFilm() || !snap || snap.hidden || snap.disabled) return
    const video = screen.querySelector('video')
    if (video?.seeking) {
      if (pendingShot) return
      const onSeek = () => {
        pendingShot = null
        pin()
      }
      video.addEventListener('seeked', onSeek, {once:true})
      pendingShot = () => video.removeEventListener('seeked',onSeek)
      return
    }
    const print = takePicture()
    if (!print || !hang(print.film.gameId,'',print)) {
      screen.querySelector('[data-tv-status]').textContent = '等画面停稳再拍'
      return
    }
    const photo = document.createElement('a')
    photo.href = '#poster'
    photo.className = 'fresh-print'
    photo.setAttribute('aria-label','看刚挂上墙的定格，' + print.stamp)
    const image = new Image()
    image.alt = ''
    image.src = print.url
    photo.append(image, '已挂墙 · ' + print.stamp)
    screen.querySelector('.fresh-print')?.remove()
    screen.append(photo)
    cue('catch', .26, -.22, 0, 1.42)
    cue('sheet', .23, -.37, .11)
    clearTimeout(fadePrint)
    fadePrint = setTimeout(() => {
      if (photo.matches(':focus-visible')) photo.addEventListener('blur', () => photo.remove(), {once:true})
      else photo.remove()
    }, 3200)
  }
  const mode = () => {
    const single = !continuousPlayback()
    cycleButton.textContent = single ? '单次放映' : cycling() ? lineup.first ? '按片单放' : '自动连播' : '单片循环'
    cycleButton.setAttribute('aria-pressed', String(!single && cycling()))
    cycleButton.disabled = single
    cycleButton.title = single ? '已暂停动画或开启省流，点封面逐片播放' : ''
  }
  function paint() {
    const game = presented()
    const playing = isFilm()
    const show = channels[station()]
    mode()
    const reel = room.querySelector('.reel-slot')
    const extra = reel.querySelector('[data-request]')
    if (extra && Number(extra.dataset.film) !== station()) extra.remove()
    if (station() >= featured.length && !reel.querySelector('[data-request]')) {
      reel.insertAdjacentHTML('afterbegin', strip(show, station()))
      reel.firstElementChild.dataset.request = ''
      reel.firstElementChild.querySelector('i').textContent = '点播'
    }
    for (const btn of room.querySelectorAll('[data-film]')) {
      const active = playing && Number(btn.dataset.film) === station()
      btn.setAttribute('aria-pressed', String(active))
      if (active) {
        const reel = btn.parentElement
        const portrait = reel.scrollWidth > reel.clientWidth + 2
        if (portrait) reel.scrollLeft = btn.offsetLeft - reel.clientWidth / 2 + btn.offsetWidth / 2
        else reel.scrollTop = btn.offsetTop - reel.clientHeight / 2 + btn.offsetHeight / 2
      }
    }
    liveButton.setAttribute('aria-pressed', String(bili))
    if (bili) {
      name.textContent = 'B 站直播间'
      stamp.textContent = 'Llugaes　/　724418'
      legal.innerHTML = '<a href="' + live.room + '" target="_blank" rel="noopener noreferrer">进入直播间 ↗</a>' +
        '<a href="' + live.space + '" target="_blank" rel="noopener noreferrer">个人空间 ↗</a>'
      return
    }
    name.textContent = game.title
    const mark = station() >= featured.length ? '柜中点播' : 'CH ' + number(station() + 1)
    stamp.textContent = playing ? mark + '　/　' + filmLabel(show) + (show.src ? '　·　' + show.scene : '') : game.shots.length ? '游戏截图' : '封面收藏'
    const source = show?.officialURL || (!show && publisher(game.id))
    legal.innerHTML = (show ? '<button type="button" data-enqueue="' + stationId(show) + '"></button>' : '') +
      '<a href="#playing" data-list-link></a>' +
      '<a href="' + boxLink(game.id) + '">打开游戏盒</a><a href="#poster">看挂画</a>' +
      (game.written ? '<a href="' + articleLink(game.id) + '">读游历</a>' : '') +
      (game.shots.length ? '<a href="' + photoLink(game.shots[0].id) + '">看截图</a>' : '') +
      (source ? '<a href="' + e(source) + '" target="_blank" rel="noopener noreferrer">' + (source.includes('steampowered.com') ? 'Steam' : '游戏官网') + ' ↗</a>' : '')
    updateStackButton(legal)
  }
  function mount() {
    if (!isFilm()) {
      clearTimeout(fadePrint)
      pendingShot?.()
      pendingShot = null
      wheel?.close()
      wheel = null
      if (release) release()
      release = null
      if (bili) {
        screen.innerHTML = '<iframe title="Llugaes 的 B 站直播间" class="bili-screen" src="' + e(live.player) +
          '" allow="autoplay; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
          '<div class="bili-links"><a class="outline" href="' + live.room +
          '" target="_blank" rel="noopener noreferrer">在 B 站观看 ↗</a><button class="gold" data-retune>返回游戏频道</button></div>'
      } else {
        const game = presented()
        screen.innerHTML = '<img class="still-program" src="' + e(game.shots[0]?.url || game.cover) +
          '" alt="' + e(game.title) + '"><div class="bili-links"><span>暂无可播放的片源</span><button class="gold" data-retune>切到游戏频道</button></div>'
      }
    } else if (!release) {
      screen.innerHTML = '<div class="loft-panel-tv-actions"><button type="button" data-tv-play>播放</button>' +
        '<input type="range" aria-label="播放进度（秒）" step="0.1" min="0" value="0" disabled>' +
        '<button type="button" data-snap hidden disabled aria-keyshortcuts="P" title="把这一帧挂到墙上（P）">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/></svg>挂这一帧</button>' +
        '<span role="status" data-tv-status></span></div>'
      release = enlargeTelevision(screen)
      wheel = jogWheel(screen)
    }
    paint()
  }
  function choose(i) {
    bili = false
    if (station() < 0) switchTo(i)
    if (!release) mount()
    switchTo(i, true)
  }
  mode()
  mount()
  room.onclick = (ev) => {
    const btn = ev.target.closest('button')
    if (!btn) return
    const data = btn.dataset
    if ('snap' in data) pin()
    else if ('live' in data) {
      if (bili) return
      bili = true
      mount()
    } else if ('retune' in data && bili) {
      bili = false
      mount()
    } else if ('retune' in data) choose(Math.max(0, station()))
    else if ('cycle' in data) { cycle(!cycling()); mode() }
    else if ('film' in data) choose(Number(data.film))
    else if ('skip' in data) choose(dialIndex(Number(data.skip)))
  }
  const unlisten = listen(body.parentElement, (ev) => {
    if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return
    if (ev.key.toLowerCase() === 'p' && !ev.repeat) return pin()
    if (ev.key === ',' || ev.key === '.') return wheel?.nudge(ev.key === ',' ? -1 : 1)
    if (ev.target.matches('input') || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return
    ev.preventDefault()
    choose(dialIndex(ev.key === 'ArrowLeft' ? -1 : 1))
  })
  const update = () => {
    pendingShot?.()
    pendingShot = null
    wheel?.paint()
    screen.querySelector('.fresh-print')?.remove()
    clearTimeout(fadePrint)
    if (isFilm()) {
      // Starting deliberate playback emits a second channel update after
      // mount. Retain the frame in the address until an actual retune.
      const fromPrint = jump && jump.film===channels[station()] && location.hash==='#tv='+route.id
      const hash = '#tv=' + (fromPrint ? route.id : stationId(channels[station()]))
      if (location.hash !== hash) ui.replace(hash)
    }
    if (!bili && (!release || !isFilm())) mount()
    else paint()
  }
  window.addEventListener('loft:change', update)
  const off = bindStackButton(legal)
  lineup.addEventListener('change', mode)
  const motion = new MutationObserver(mode)
  motion.observe(document.documentElement, { attributeFilter: ['data-motion'] })
  navigator.connection?.addEventListener?.('change', mode)
  return () => {
    clearTimeout(fadePrint)
    pendingShot?.()
    wheel?.close()
    off()
    motion.disconnect()
    navigator.connection?.removeEventListener?.('change', mode)
    lineup.removeEventListener('change', mode)
    unlisten()
    window.removeEventListener('loft:change', update)
    if (release) release()
    screen.replaceChildren()
  }
}

export function framed(body, route, ui) {
  function showStatus() {
    const btn=body.querySelector('[data-wall-motion]')
    const shot=wallStill()
    if (!btn || !shot) return
    const on=loopingWall()
    const status=document.querySelector('.framed').dataset.reel
    const label={loading:'正在取帧…',failed:'未能播放，已保留定格',playing:'实录动图 · 按住左右拨',paused:navigator.connection?.saveData?'省流模式 · 定格':'动画已暂停',idle:'实录动图'}
    body.querySelector('.film-time').textContent=(on ? label[status] || '实录动图' : '实录定格')+'　'+shot.stamp
    btn.textContent=on?'换回定格':'让画动起来'
    btn.setAttribute('aria-pressed',String(on))
  }
  function draw() {
    const game = wallGame()
    const focus=body.contains(document.activeElement) ? document.activeElement : null
    const selector=focus && ['[data-wall-motion]','[data-develop]','[data-follow]',
      '[data-take]:not([data-follow])','figure > a','.book-edges [data-moment]',
      '[href^="#post="]','[href^="#box="]','[href="#frames"]','.book-edges [href^="#tv="]',
      '.book-edges [target="_blank"]'].find(s=>focus.matches(s))
    const shot = onWall()
    const still = wallStill()
    const url = print()
    const src = url === './assets/art-study/sora2-official-portrait.jpg'
      ? 'https://store.playstation.com/ja-jp/concept/10017650' : ''
    const tv = '#tv=' + game.id + (still ? '-at-' + still.token : '')
    const caption = still?.url ? '实录定格　' + still.stamp : still?.state === 'loading' ? '正在冲印…' :
      still?.state === 'deferred' ? '省流模式下暂用封面' : '暂时没取到这一帧'
    body.innerHTML = '<figure class="loft-panel-poster portrait-wall">' +
      (still ? '<a data-moment href="' + tv + '" aria-label="从 ' + still.stamp + ' 播放实录">' :
        '<a href="' + e(url) + '" target="_blank" rel="noopener noreferrer">') +
      '<img src="' + e(url) + '" alt="' + e(game.title) +
      (shot ? ' 个人截图' : ' 游戏挂画') + '"></a><figcaption><h3>' + e(game.title) + '</h3>' +
      (still ? '<p class="film-time" role="status">' + caption + '</p>' : '') +
      (shot ? '<p>' + e(shot.caption || shot.date) + '</p>' : '') +
      '<div class="book-edges">' +
      (still ? '<a data-moment href="' + tv + '">从这帧播放</a>' :
        game.film ? '<a href="' + tv + '">看' + (game.film.src ? '实录' : game.film.scenes ? '片段' : '预告片') + '</a>' : '') +
      (still && !still.url && still.state !== 'loading' ? '<button data-develop>读取定格</button>' : '') +
      (still?.url ? '<button data-wall-motion></button>' : '') +
      (shot || still ? '<a href="#post=' + e(shot?.id || game.id+'-at-'+still.token) + '">做明信片</a>' : '') +
      '<a href="' + boxLink(game.id) + '">打开游戏盒</a>' +
      '<a href="#frames">从相册换画</a>' +
      (shot || still ? '<button data-take="' + e(game.id) + '" data-photo-id="">换回封面</button>' : '') +
      (pinned() ? '<button data-take="' + presented().id + '" data-follow>跟随电视</button>' : '') +
      (src ? '<a href="' + src + '" target="_blank" rel="noopener noreferrer">© Falcom ↗</a>' : '') +
      '</div></figcaption></figure>'
    if (still) {
      tapActions(body.querySelector('.portrait-wall'),'[data-moment],.book-edges button,.book-edges a')
      for (const link of body.querySelectorAll('[data-moment]')) link.onclick = (ev) => {
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return
        ev.preventDefault()
        ui.open(tv, link)
        replayPrint()
      }
      body.querySelector('[data-develop]')?.addEventListener('click',developWall)
      body.querySelector('[data-wall-motion]')?.addEventListener('click',changeWallLoop)
      showStatus()
    }
    if (selector) (body.querySelector(selector) || body.querySelector('figure > a'))?.focus({preventScroll:true})
  }
  draw()
  window.addEventListener('loft:change', draw)
  window.addEventListener('loft:print', draw)
  window.addEventListener('loft:wall-reel',showStatus)
  return () => {
    window.removeEventListener('loft:change', draw)
    window.removeEventListener('loft:print', draw)
    window.removeEventListener('loft:wall-reel',showStatus)
  }
}

export function inspect(body, {id,inspect: mode = 'open'}, ui) {
  const origin = location.origin
  const game = lookup(id)
  body.innerHTML = '<div class="arriving"><div>' +
    (game ? jacket(game, 'big-sleeve') : '') + '</div><p role="status">正在取出游戏盒…</p><a href="./game-journal/#game=' +
    id + '&amp;inspect=' + mode + '">去游戏柜打开 ↗</a></div>'
  const frame = document.createElement('iframe')
  frame.className = 'case-frame'
  frame.title = (game?.title || '收藏') + ' · 立体游戏盒'
  frame.src = './game-journal/?embed=loft#game=' + id + '&inspect=' + mode
  const fail = () => {
    body.querySelector('.arriving p').textContent = '游戏盒暂时没能打开。'
    body.parentElement.dataset.arrival = 'error'
  }
  const timer = setTimeout(fail, 16000)
  let sounds, unplug, linkedStage
  function receive(ev) {
    const message = ev.data
    if (ev.source !== frame.contentWindow || ev.origin !== origin || message?.type !== 'loft:case' || message.gameId !== id) return
    clearTimeout(timer)
    if (message.action === 'ready') {
      body.parentElement.dataset.arrival = 'ready'
      frame.focus({ preventScroll: true })
      const model = frame.contentDocument?.querySelector('[data-holding]')
      const stage = model?.querySelector('.bench-stage')
      if (linkedStage !== stage) unplug?.()
      if (stage && !linkedStage) {
        // Only a verified same-origin, matching game may lend its canvas.
        // Keep the pointer captured by the inspector until release.
        const borrow = (event) => {
          if (stage.ownerDocument !== frame.contentDocument || !frame.isConnected) return
          frame.dispatchEvent(new CustomEvent('loft:borrow', { bubbles:true, detail:{ id, item:event.detail } }))
        }
        linkedStage = stage
        stage.addEventListener('loft:take-out', borrow)
        stage.dispatchEvent(new Event('loft:slot'))
        unplug = () => {
          linkedStage = null
          sounds?.disconnect()
          sounds = unplug = null
          stage.removeEventListener('loft:take-out', borrow)
          frame.dispatchEvent(new Event('loft:return', { bubbles:true }))
        }
      }
      if (model && !sounds) {
        cue('plastic', .24)
        sounds = new MutationObserver(() => {
          const sound = { box: 'catch', open: 'plastic', media: 'slide', leaf: 'sheet' }[model.dataset.holding]
          if (sound) cue(sound, .29)
        })
        sounds.observe(model, { attributeFilter: ['data-holding'] })
      }
    } else if (message.action === 'close') ui.back()
    else if (message.action === 'insert') ui.insert(id)
    else if (message.action === 'photo') {
      const shot = new URLSearchParams(String(message.href).slice(1)).get('photo')
      ui.open(photoLink(/^steam-\d+$/.test(shot) ? shot : id))
    } else if (message.action === 'read') ui.open(articleLink(id))
    else if (message.action === 'error') fail()
  }
  window.addEventListener('message', receive)
  body.append(frame)
  return () => {
    clearTimeout(timer)
    sounds?.disconnect()
    unplug?.()
    window.removeEventListener('message', receive)
    frame.remove()
    delete body.parentElement.dataset.arrival
  }
}
