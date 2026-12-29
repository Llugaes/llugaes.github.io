import { escapeHTML as e } from '../content.js'
import { channels, featured, publisher, live, stationId, byStation, filmLabel } from './programs.js?v=15'
import { enlargeTelevision, continuousPlayback } from './trailer.js?v=19'
import { number, art, boxLink, photoLink, articleLink, jacket } from './collection.js?v=15'
import { lookup, presented, station, switchTo, dialIndex, cycling, cycle, print, onWall, wallGame, pinned, lineup } from './furniture.js?v=19'
import { updateStackButton, bindStackButton } from './next-cases.js?v=19'
import { cue } from './sound.js?v=16'

function listen(node, f) {
  node.addEventListener('keydown', f)
  return () => node.removeEventListener('keydown', f)
}
export function screening(body, route, ui) {
  let release = null
  let bili = false
  const target = byStation.get(route.id)
  if (target && target !== channels[station()]) switchTo(channels.indexOf(target), false, true)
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
        '<span role="status" data-tv-status></span></div>'
      release = enlargeTelevision(screen)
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
    if ('live' in data) {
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
    if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey ||
        ev.target.matches('input') || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return
    ev.preventDefault()
    choose(dialIndex(ev.key === 'ArrowLeft' ? -1 : 1))
  })
  const update = () => {
    if (isFilm()) {
      const hash = '#tv=' + stationId(channels[station()])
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

export function framed(body) {
  function draw() {
    const game = wallGame()
    const shot = onWall()
    const url = print()
    const src = url === './assets/art-study/sora2-official-portrait.jpg'
      ? 'https://store.playstation.com/ja-jp/concept/10017650' : ''
    body.innerHTML = '<figure class="loft-panel-poster portrait-wall"><a href="' + e(url) +
      '" target="_blank" rel="noopener noreferrer"><img src="' + e(url) + '" alt="' + e(game.title) +
      (shot ? ' 个人截图' : ' 游戏挂画') + '"></a><figcaption><h3>' + e(game.title) + '</h3>' +
      (shot ? '<p>' + e(shot.caption || shot.date) + '</p>' : '') +
      '<div class="book-edges">' +
      (game.film ? '<a href="#tv=' + game.id + '">看' + (game.film.src ? '实录' : game.film.scenes ? '片段' : '预告片') + '</a>' : '') +
      '<a href="' + boxLink(game.id) + '">打开游戏盒</a>' +
      '<a href="#frames">从相册换画</a>' +
      (shot ? '<button data-take="' + e(game.id) + '" data-photo-id="">换回封面</button>' : '') +
      (pinned() ? '<button data-take="' + presented().id + '" data-follow>跟随电视</button>' : '') +
      (src ? '<a href="' + src + '" target="_blank" rel="noopener noreferrer">© Falcom ↗</a>' : '') +
      '</div></figcaption></figure>'
  }
  draw()
  window.addEventListener('loft:change', draw)
  window.addEventListener('loft:print', draw)
  return () => {
    window.removeEventListener('loft:change', draw)
    window.removeEventListener('loft:print', draw)
  }
}

export function inspect(body, {id}, ui) {
  const origin = location.origin
  const game = lookup(id)
  body.innerHTML = '<div class="arriving"><div>' +
    (game ? jacket(game, 'big-sleeve') : '') + '</div><p role="status">正在取出游戏盒…</p><a href="./game-journal/#game=' +
    id + '&amp;inspect=open">去游戏柜打开 ↗</a></div>'
  const frame = document.createElement('iframe')
  frame.className = 'case-frame'
  frame.title = (game?.title || '收藏') + ' · 立体游戏盒'
  frame.src = './game-journal/?embed=loft#game=' + id + '&inspect=open'
  const fail = () => {
    body.querySelector('.arriving p').textContent = '游戏盒暂时没能打开。'
    body.parentElement.dataset.arrival = 'error'
  }
  const timer = setTimeout(fail, 16000)
  let sounds
  function receive(ev) {
    const message = ev.data
    if (ev.source !== frame.contentWindow || ev.origin !== origin || message?.type !== 'loft:case' || message.gameId !== id) return
    clearTimeout(timer)
    if (message.action === 'ready') {
      body.parentElement.dataset.arrival = 'ready'
      frame.focus({ preventScroll: true })
      const model = frame.contentDocument?.querySelector('[data-holding]')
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
    window.removeEventListener('message', receive)
    frame.remove()
    delete body.parentElement.dataset.arrival
  }
}
