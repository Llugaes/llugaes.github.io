import { escapeHTML as e } from '../content.js'
import { channels, live, stationId, byStation } from './programs.js?v=14'
import { enlargeTelevision } from './trailer.js?v=14'
import { number, art, boxLink, photoLink, articleLink, jacket } from './collection.js?v=14'
import { lookup, presented, station, switchTo, hop, cycling, cycle, print, onWall } from './furniture.js?v=14'

function listen(node, f) {
  node.addEventListener('keydown', f)
  return () => node.removeEventListener('keydown', f)
}
export function screening(body, route, ui) {
  let release = null
  let bili = false
  const target = byStation.get(route.id)
  if (target && target !== channels[station()]) switchTo(channels.indexOf(target))
  const strip = (show, i) => {
    const kind = show.src ? '实录' : 'PV'
    return '<button type="button" ' + (show.src ? 'data-personal ' : '') + 'data-film="' + i + '" aria-label="' + kind + ' · ' + e(show.title) + '">' +
      '<img src="' + e(art(show.gameId)) + '" alt="" draggable="false" loading="lazy">' +
      '<i>' + number(i + 1) + '</i><b>' + kind + '</b></button>'
  }
  body.innerHTML = '<section class="cinema">' +
    '<div class="screening-room"><div class="cinema-screen"></div>' +
    '<div class="credits"><div><small></small><h3></h3></div><div class="show-links"></div></div></div>' +
    '<aside class="dial"><div class="dial-top"><button type="button" data-skip="-1" aria-label="上一个频道">‹</button>' +
      '<button type="button" data-cycle></button><button type="button" data-skip="1" aria-label="下一个频道">›</button></div>' +
      '<button class="bili-station" type="button" data-live><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="15" rx="4"/><path d="m7 2 4 4m6-4-4 4M8 12v3m8-3v3"/></svg> B 站直播间</button>' +
      '<div class="reel-slot">' + channels.map(strip).join('') + '</div></aside></section>'
  const room = body.querySelector('.cinema')
  const screen = room.querySelector('.cinema-screen')
  const legal = room.querySelector('.show-links')
  const cycleButton = room.querySelector('[data-cycle]')
  const liveButton = room.querySelector('[data-live]')
  const stamp = room.querySelector('.credits small')
  const name = room.querySelector('h3')
  const isFilm = () => station() >= 0 && !bili
  const mode = () => {
    cycleButton.textContent = cycling() ? '自动连播' : '单片循环'
    cycleButton.setAttribute('aria-pressed', String(cycling()))
  }
  function paint() {
    const game = presented()
    const playing = isFilm()
    const show = channels[station()]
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
    stamp.textContent = playing ? 'CH ' + number(station() + 1) + '　/　' + (show.src ? '我的实录　·　' + show.scene : 'Steam 官方预告') : '收藏画面'
    legal.innerHTML = '<a href="' + boxLink(game.id) + '">打开游戏盒</a><a href="#poster">看挂画</a>' +
      (game.written ? '<a href="' + articleLink(game.id) + '">读游历</a>' : '') +
      (game.shots.length ? '<a href="' + photoLink(game.shots[0].id) + '">看截图</a>' : '') +
      (show?.officialURL ? '<a href="' + e(show.officialURL) + '" target="_blank" rel="noopener noreferrer">Steam ↗</a>' : '')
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
        screen.innerHTML = '<img class="still-program" src="' + e(onWall()?.url || game.shots[0]?.url || game.cover) +
          '" alt="' + e(game.title) + '"><div class="bili-links"><button class="gold" data-retune>切到游戏频道</button></div>'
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
    if (!release) {
      if (station() < 0) switchTo(i)
      mount()
    }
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
    else if ('skip' in data) choose(Math.max(0, station()) + Number(data.skip))
  }
  const unlisten = listen(body.parentElement, (ev) => {
    if (ev.target.matches('input') || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return
    ev.preventDefault()
    if (isFilm()) hop(ev.key === 'ArrowLeft' ? -1 : 1, true)
    else choose(Math.max(0, station()))
  })
  const update = () => {
    if (isFilm()) {
      const hash = '#tv=' + stationId(channels[station()])
      if (location.hash !== hash) ui.replace(hash)
    }
    if (isFilm() && !release) mount()
    else paint()
  }
  window.addEventListener('loft:change', update)
  return () => {
    unlisten()
    window.removeEventListener('loft:change', update)
    if (release) release()
    screen.replaceChildren()
  }
}

export function framed(body) {
  function draw() {
    const game = presented()
    const shot = onWall()
    const url = print()
    const src = url === './assets/art-study/sora2-official-portrait.jpg'
      ? 'https://store.playstation.com/ja-jp/concept/10017650' : ''
    body.innerHTML = '<figure class="loft-panel-poster portrait-wall"><a href="' + e(url) +
      '" target="_blank" rel="noopener noreferrer"><img src="' + e(url) + '" alt="' + e(game.title) +
      (shot ? ' 个人截图' : ' 游戏挂画') + '"></a><figcaption><h3>' + e(game.title) + '</h3>' +
      (shot ? '<p>' + e(shot.caption || shot.date) + '</p>' : '') +
      '<div class="book-edges">' +
      (game.film ? '<a href="#tv">看' + (channels[station()]?.src ? '实录' : '预告片') + '</a>' : '') +
      '<a href="' + boxLink(game.id) + '">打开游戏盒</a>' +
      '<a href="#frames">从相册换画</a>' +
      (shot ? '<button data-take="' + e(game.id) + '">换回封面</button>' : '') +
      (src ? '<a href="' + src + '" target="_blank" rel="noopener noreferrer">© Falcom ↗</a>' : '') +
      '</div></figcaption></figure>'
  }
  draw()
  window.addEventListener('loft:change', draw)
  return () => window.removeEventListener('loft:change', draw)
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
  function receive(ev) {
    const message = ev.data
    if (ev.source !== frame.contentWindow || ev.origin !== origin || message?.type !== 'loft:case' || message.gameId !== id) return
    clearTimeout(timer)
    if (message.action === 'ready') {
      body.parentElement.dataset.arrival = 'ready'
      frame.focus({ preventScroll: true })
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
    window.removeEventListener('message', receive)
    frame.remove()
    delete body.parentElement.dataset.arrival
  }
}
