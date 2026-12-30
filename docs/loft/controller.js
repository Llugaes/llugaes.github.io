// The same buttons, history stack and same-origin 3D viewer are used by all
// input methods. Nothing is polled before a standard controller connects.
const home = {
  '.stereo': '电视', '.console-slot': '主机', '.collection': '游戏柜', '.floor-case': '地毯上的游戏盒',
  '.camera-roll': '相册', '.framed': '挂画', '.tea': '游历', '.today': '单机日历',
  '[data-pet]': '摸摸蛋白', '[data-pad]': '帮蛋白连按', '.line-stop': '抽张车票',
  '[data-poke=far]': '碰左边的肉垫', '[data-poke=near]': '碰右边的肉垫', '[data-poke=tail]': '摸尾巴尖',
  '[data-weather]': '海湾晴雨', '[data-lamp]': '开关灯', '.stack': '最近在玩', '[data-headphones]': '客厅声音',
  '.screen-pull': '收放投影幕',
  '.mail-boat': '做明信片',
}
const directions = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const commands = ['a','b','x','y','prev','next','snap','queue','rack','menu','pass','slow',...directions]
export function readPad(pad, picking=false) {
  const down = (i) => pad.buttons[i]?.pressed
  const [x = 0, y = 0] = pad.axes
  const result = new Set()
  for (const [i, key] of commands.entries()) if (key && down(i)) result.add(key)
  if (picking && down(11) && Math.abs(pad.axes[2] || 0)>.62) {
    result.add(pad.axes[2]<0 ? 'ArrowLeft' : 'ArrowRight')
  } else if (Math.max(Math.abs(x), Math.abs(y)) > .6) {
    result.add(Math.abs(x) > Math.abs(y) ? x < 0 ? 'ArrowLeft' : 'ArrowRight' : y < 0 ? 'ArrowUp' : 'ArrowDown')
  }
  return result
}

export function controller(shelf) {
  if (!navigator.getGamepads) return
  const room = document.querySelector('.vista')
  const scene = document.querySelector('.loft-rooms-panel')
  const pass = document.querySelector('.bay-pass')
  const remote = room.querySelector('[data-slow]')
  const stick = detail => !remote.dispatchEvent(new CustomEvent('loft:stick',{detail,cancelable:true}))
  const rail = document.createElement('div')
  rail.className = 'controller-hint'
  rail.setAttribute('role', 'status')
  let index, raf, last = new Set(), connected = false, target, expiry, repeat = 0
  const show = (message) => {
    const parent = document.querySelector('dialog[open]') || document.body
    if (rail.parentNode !== parent) parent.append(rail)
    rail.textContent = message
    rail.hidden = false
    clearTimeout(expiry)
    expiry = setTimeout(() => { rail.hidden = true }, 3650)
  }
  const clear = () => {
    pass?.removeAttribute('data-pass-pad')
    target?.removeAttribute('data-pointed')
    target = undefined
    rail.hidden = true
  }
  const key = (el, key) => el?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  const click = (el) => { if (el && !el.disabled && !el.hidden) el.click() }
  function point(next) {
    clear()
    target = next
    if (!target) return
    target.setAttribute('data-pointed', '')
    const name = Object.keys(home).find((s) => target.matches(s))
    const label = target.matches('.stack') && target.firstElementChild ? '片单和最近在玩' : home[name]
    show('A　' + label + (target.matches('[data-weather]') ? '　 ·　 X　雨窗留画' : target.matches('.console-slot') ?
      '　 ·　 X　取出来看看' : '　 ·　 Y　游戏柜　 ·　 View　书架　 ·　 LT　投影　 ·　 LB / RB　换台' +
        (target.matches('.stereo') ? '　 ·　 L3　放映票' + (!remote.hidden ? '　 ·　 R3　慢放' : '') : '')))
  }
  function aim(direction) {
    const horizontal = direction === 'ArrowLeft' || direction === 'ArrowRight'
    const sign = direction === 'ArrowLeft' || direction === 'ArrowUp' ? -1 : 1
    const center = (el) => {
      const { left, top, width, height } = el.getBoundingClientRect()
      return [left + width / 2, top + height / 2]
    }
    const from = target?.offsetWidth ? target : room.querySelector('.stereo')
    const [x, y] = center(from)
    let winner, score = Infinity
    for (const el of room.querySelectorAll(Object.keys(home).join(','))) {
      if (!el.offsetWidth || el === from) continue
      const [u, v] = center(el)
      const along = sign * (horizontal ? u - x : v - y)
      const across = Math.abs(horizontal ? v - y : u - x)
      const cost = Math.abs(along) + across * 2.4 + (along < 5 ? 2 * innerWidth + 2 * innerHeight : 0)
      if (cost < score) {
        winner = el
        score = cost
      }
    }
    point(winner)
  }
  function action(input) {
    if (input === 'menu') {
      stick('cancel')
      connected = !connected
      if (connected) guide()
      else { clear(); show('已放下手柄') }
      return
    }
    if (!connected || room.hasAttribute('data-picking')) return
    if (pass?.open) {
      if (input==='b' || input==='pass') {
        repeat=Infinity
        pass.close()
      }
      if (input==='a') click(pass.querySelector('[data-turn-pass]'))
      if (input==='x') click(pass.querySelector('[data-save-pass]'))
      if (input==='y' && pass.dataset.side==='front') click(pass.querySelector('[data-stamp-pass]'))
      if (directions.includes(input)) {
        if (pass.dataset.side==='back') pass.querySelector('.pass-list').scrollBy(0,/Up|Left/.test(input)?-52:52)
        else key(pass.querySelector('[data-stamp-pass]'),input)
      }
      return
    }
    if (input==='pass') {
      if (!document.querySelector('dialog[open]') && !shelf.active && !last.has('slow') &&
          !document.documentElement.matches('[data-writing],[data-scenery]')) click(room.querySelector('[data-pass]'))
      return
    }
    if (input==='slow') {
      if (scene.open && scene.dataset.inside==='post') {
        click(scene.querySelector('.post-office:not([data-back]) [data-motion-post]'))
        return
      }
      if (stick('down')) clear()
      return
    }
    if (last.has('slow') && stick('held')) {
      const cmd = {b:'cancel',ArrowLeft:'prev',ArrowRight:'next',prev:'prev',next:'next',x:'print'}[input]
      if (cmd) stick(cmd)
      return
    }
    const arrow = directions.includes(input)
    if (document.documentElement.hasAttribute('data-writing')) {
      if (input === 'b') click(room.querySelector('[data-done]'))
      if (input === 'a') click(room.querySelector('[data-replay]'))
      if (input === 'y') click(room.querySelector('[data-undo]'))
      if (arrow || input === 'x') key(room.querySelector('.mist-editor'), arrow ? input : ' ')
      return
    }
    const previous = input === 'prev' || input === 'ArrowLeft'
    const turn = previous ? '-1' : '1'
    const shoulder = input === 'prev' || input === 'next'
    const ticket = document.querySelector('.ticket[open]')
    if (ticket) {
      if (input === 'b') ticket.close()
      if (input === 'a') click(ticket.querySelector('footer a'))
      if (input === 'x') click(ticket.querySelector('footer button'))
      if (input === 'y') click(ticket.querySelector('[data-trip-day][href]'))
      if (input === 'snap') click(ticket.querySelector('.coupon'))
      if (input === 'queue') click(ticket.querySelector('[data-turn-ticket]'))
      if (shoulder && ticket.querySelector('[data-next-print]:not([hidden])')) key(ticket,previous?'[':']')
      else if (arrow || shoulder) key(ticket,shoulder ? previous ? 'ArrowLeft' : 'ArrowRight' : input)
      return
    }
    if (input === 'rack' && (!scene.open || scene.dataset.inside==='shelf')) {
      shelf.invite()
      return
    }
    if (!scene.open && shelf.active) {
      if (input === 'b') shelf.stow(true)
      else if (input === 'a') shelf.select()
      else if (input === 'x') shelf.undo()
      else if (input === 'queue') shelf.runRow()
      else if (arrow || shoulder) shelf.shift(previous ? -1 : 1, shoulder)
      return
    }
    if (!scene.open && room.dataset.slide) {
      const face = room.querySelector('.screen-face')
      if (arrow || shoulder) click(room.querySelector('[data-slide-step="'+(previous || input==='ArrowUp'?-1:1)+'"]'))
      if (input === 'a') click(room.querySelector('[data-slide-auto]'))
      if (input === 'x') key(face,'p')
      if (input === 'y') click(face)
      if (input === 'b' || input === 'snap') click(room.querySelector('.screen-pull'))
      return
    }
    if (!scene.open) {
      if (arrow) aim(input)
      if (input === 'a') click(target?.offsetWidth ? target : room.querySelector('.stereo'))
      if (input === 'b') {
        click(room.querySelector('.restore-room:not([hidden]),.room-map:not([hidden]) [data-fold]'))
        clear()
      }
      if (input === 'x' && target?.matches('.console-slot')) key(target,'e')
      else if (input === 'x') click(room.querySelector(target?.matches('[data-weather]') ? '[data-leave-note]' : '[data-pad]'))
      if (input === 'y') click(room.querySelector('.collection'))
      if (input === 'queue') click(room.querySelector('.stack'))
      if (input === 'snap') {
        click(room.querySelector('.screen-pull'))
        point(room.querySelector('.stereo'))
      }
      if (shoulder) {
        click(room.querySelector('[data-channel-step="' + turn + '"]'))
        point(room.querySelector('.stereo'))
      }
      return
    }
    const inside = scene.dataset.inside
    const find = (s) => scene.querySelector(s)
    const hit = (s) => click(find(s))
    if (inside==='post' && find('.post-office[data-reel]')) {
      if (input==='b') return hit('[data-motion-post]')
      if (input==='a') return hit('[data-spin]')
      if (input==='y') return hit('[data-keep-frame]')
      if (input==='ArrowUp') return hit('[data-hang-reel]')
      if (shoulder || input==='ArrowLeft' || input==='ArrowRight')
        return key(find('.post-track'),previous?'ArrowLeft':'ArrowRight')
    }
    if (input === 'b') {
      const back = find('.loft-panel-backstep')
      click(back.hidden ? find('.loft-panel-close') : back)
      return
    }
    if (input === 'queue' && (inside === 'shelf' || inside === 'tv')) {
      const button = find('[data-enqueue]')
      if (!button) return show('这个节目不能接播')
      click(button)
      show(button.getAttribute('aria-pressed') === 'true' ? button.textContent + '　·　RT 移出' : '已移出片单')
      return
    }
    if (inside === 'shelf') {
      if (input === 'snap') {
        hit('[data-side][aria-pressed=false]')
        const selected = find('[data-side][aria-pressed=true]')
        if (selected) show('这盒放' + selected.textContent + '　 ·　 X　放映　 ·　 RT　接播')
      }
      if (arrow) key(find('[data-pick][aria-pressed=true]'), input)
      if (shoulder) hit('[data-turn="' + turn + '"]')
      if (input === 'a') hit('.case-preview')
      if (input === 'x') hit('[data-take]')
      if (input === 'y') hit('.surprise')
    } else if (inside === 'box') {
      const book = find('.case-frame')?.contentDocument
      const bench = book?.querySelector('.bench')
      if (!bench || scene.dataset.arrival !== 'ready') return
      const state = bench.dataset.holding
      const row = (number) => click(bench.querySelector('.bench-row button:nth-child(' + number + ')'))
      if (arrow) key(bench.querySelector('.bench-stage'), input)
      if (input === 'a') row(state === 'media' || state === 'box' ? 1 : 2)
      if (input === 'x') row(3)
      if (input === 'y') key(bench.querySelector('.bench-stage'), 'p')
      if (shoulder) row(state === 'media' || state === 'leaf' ? 2 : 1)
    } else if (inside === 'tv') {
      if (input === 'snap') hit('[data-snap]')
      if (input === 'a') hit('[data-tv-play],[data-retune]')
      if (input === 'x') hit('[data-cycle]')
      if (input === 'y') hit('.show-links [href^="#box"]')
      if (shoulder || arrow) hit('[data-skip="' + turn + '"]')
    } else if (inside === 'playing' && find('.on-the-rug')) {
      const list = [...scene.querySelectorAll('.put-in')]
      const selected = list.indexOf(document.activeElement)
      if (shoulder || arrow) {
        const i = selected < 0 ? 0 : (selected + (previous || input === 'ArrowUp' ? -1 : 1) + list.length) % list.length
        list[i].focus()
      }
      const current = list[Math.max(0, selected)]
      if (input === 'a') click(current)
      if (input === 'x') click(current?.closest('li').querySelector('[data-remove]'))
      if (input === 'y') hit('[data-hold]')
    } else if (inside === 'post') {
      if (input === 'snap') return hit('[data-flip-post]')
      if (shoulder) hit('[data-mail-step="' + turn + '"]')
      if (find('.post-office[data-back]')) {
        if (input === 'a') hit('[data-return=tv]')
        if (input === 'x') hit('[data-return=wall]')
        if (input === 'y') hit('[data-return=cloud]')
        if (input === 'queue') hit('[data-letter-box]')
        return
      }
      if (arrow) key(find('[data-postmark]'),input)
      if (input === 'a') hit('[data-read-mail]:not([hidden]),[data-change-ink]')
      if (input === 'x') hit('[data-save-post]')
      if (input === 'y') hit('[data-source-post]')
      if (input === 'queue') hit('[data-copy-post]')
    } else if (inside === 'frames') {
      if (input === 'queue') hit('[href^="#post="]')
      if (input === 'snap') hit('[data-project-shot]')
      if (arrow || shoulder) hit(previous ? '.turn-prev' : '.turn-next')
      if (input === 'a') hit('.print-card')
      if (input === 'x') hit('[data-photo-id]')
      if (input === 'y') hit('.album-actions [href^="#box"]')
    } else if (inside === 'written') {
      if (shoulder || input === 'ArrowLeft' || input === 'ArrowRight') hit('.leaf header [data-index="' + turn + '"]')
      if (input === 'ArrowUp' || input === 'ArrowDown') {
        const page = find('.handwritten')
        if (page) page.scrollBy(0, page.clientHeight * (input === 'ArrowUp' ? -.48 : .48))
      }
      if (input === 'a') hit('.bookmark')
      if (input === 'x') hit('details.spoiler summary')
    } else if (inside === 'calendar') {
      if (shoulder || arrow) key(find('.daybook'), shoulder ? previous ? 'ArrowLeft' : 'ArrowRight' : input)
      if (input === 'a') hit('[data-day-open]')
      if (input === 'x') hit('.daybook [data-take]')
      if (input === 'y') hit('.daybook [href^="#box"]')
    } else if (inside === 'poster') {
      if (input==='ArrowLeft' || input==='ArrowRight') key(find('[data-magnify]'), input)
      if (input === 'snap') hit('[data-wall-motion]')
      if (input === 'queue') hit('[href^="#post="]')
      if (input === 'a') hit('.book-edges [href^="#tv"]')
      if (input === 'x') hit('.book-edges [href^="#frames"]')
      if (input === 'y') hit('.book-edges [href^="#box"]')
    } else if (input === 'a') hit('a[href^="#box"],.book-edges a[href^="#"]')
  }
  const guide = () => {
    if (!connected) return
    if (pass?.open) {
      clear()
      pass.setAttribute('data-pass-pad','')
      return
    }
    if (document.documentElement.hasAttribute('data-writing')) {
      clear()
      return show('方向键　移动　 ·　 X　爪印　 ·　 Y　撤销　 ·　 A　回放　 ·　 B　返回')
    }
    if (document.querySelector('.ticket[open]')) return show('左右换篇　上下换年　RT 翻面　A 游历　X 抽票　Y 日历　LT 票根　B 返回')
    if (!scene.open && shelf.active) {
      clear()
      return show(shelf.choosing ? '左右　选位置　 ·　 A　放上书架　 ·　 B　返回' :
        '左右　挑盒　 ·　 A　开盒　 ·　 LB / RB　换位　 ·　 RT　整排接播　 ·　 X　撤回　 ·　 B　返回')
    }
    if (!scene.open && room.dataset.slide) {
      clear()
      return show('左右　换图　 ·　 A　' + (room.querySelector('[data-slide-auto]').getAttribute('aria-label')==='自动换片'?'连放或暂停':'挂画') + '　 ·　 X　挂画　 ·　 Y　相册　 ·　 B　收幕')
    }
    if (!scene.open) return point(target?.offsetWidth ? target : room.querySelector('.stereo'))
    const line = {
      shelf: '方向键　挑盒　 ·　 A　开盒　 ·　 X　放映　 ·　 Y　抽一盒　 ·　 RT　接播　 ·　 View　上架' +
        (scene.querySelector('[data-side]') ? '　 ·　 LT　换片源' : ''),
      playing: scene.querySelector('.on-the-rug') ? '左右　选片　 ·　 A　放映　 ·　 X　移出　 ·　 Y　暂停接播' : '',
      box: '方向键　转动　 ·　 A　取出或插入　 ·　 X　翻面　 ·　 Y　夹页',
      tv: 'A　播放　 ·　 LB / RB　换台　 ·　 RT　接播' + (scene.querySelector('[data-snap]:not([hidden])') ? '　 ·　 LT　挂画' : ''),
      frames: 'A　翻面　 ·　 X　挂画　 ·　 LB / RB　换图　 ·　 LT　放幻灯片　 ·　 RT　明信片',
      post: scene.querySelector('.post-office[data-back]') ? 'LT　翻面　 ·　 A　放映　 ·　 X　挂画　 ·　 Y　换天气　 ·　 RT　开盒' :
        scene.querySelector('.post-office[data-reel]') ? '左右　拨胶片　 ·　 ↑　挂动图　 ·　 A　播放或暂停　 ·　 Y　留这帧　 ·　 X　保存 GIF' :
        'LT　翻面　 ·　 方向键　挪邮票　 ·　 A　换票　 ·　 X　保存　 ·　 Y　原片　 ·　 RT　复制链接'+
        (scene.querySelector('[data-motion-post]:not([hidden])')?'　 ·　 R3　做动图':''),
      written: '上下　阅读　 ·　 左右　换篇　 ·　 A　开盒',
      calendar: '左右　翻日历　 ·　 上下　换记录　 ·　 A　查看　 ·　 Y　开盒',
      poster: 'A　电视　 ·　 X　相册　 ·　 Y　开盒'+(scene.querySelector('[data-wall-motion]')?'　 ·　 LT　动图或定格　 ·　 左右　拨动图':''),
    }[scene.dataset.inside]
    show((line ? line + '　 ·　 ' : '') + 'B　返回')
  }
  const dialogs = new MutationObserver(guide)
  dialogs.observe(document.documentElement, { attributeFilter: ['data-writing'] })
  dialogs.observe(scene, { subtree:true,attributeFilter:['open','data-inside','data-back','data-reel'] })
  dialogs.observe(room, { attributeFilter: ['data-shelf-out','data-slide'] })
  dialogs.observe(room.querySelector('.display-shelf'), { attributeFilter: ['data-offered'] })
  dialogs.observe(document.querySelector('.ticket'), { attributeFilter: ['open'] })
  if (pass) dialogs.observe(pass,{attributeFilter:['open']})
  function pads() {
    try { return [...navigator.getGamepads()] } catch { return [] }
  }
  // Only a replay deliberately started with this pad can tap it back.
  // A keyboard shortcut, a shared link or an ordinary screening never can.
  remote.addEventListener('loft:impact',()=>{
    if (!connected || !document.hasFocus() || document.hidden || scene.open) return
    const pad = pads()[index]
    if (!pad?.connected || pad.mapping!=='standard') return
    try {
      pad.vibrationActuator?.playEffect?.('dual-rumble',{
        startDelay:0, duration:64, strongMagnitude:.095, weakMagnitude:.23
      })?.catch(()=>{})
    } catch { /* haptics unavailable */ }
  })
  function stop() {
    stick('cancel')
    cancelAnimationFrame(raf)
    raf = 0
    last.clear()
    connected = false
    clear()
  }
  function poll(now) {
    raf = 0
    if (document.hidden || !document.hasFocus()) return stop()
    const pad = pads()[index]
    if (!pad?.connected || pad.mapping !== 'standard') return stop()
    const pressed = readPad(pad,connected && last.has('slow') && stick('held'))
    // One action per frame. A simultaneous Back cancels Confirm. Consume the
    // whole chord so a held face button never fires in the next dialog.
    const first = ['menu','b','slow','rack','pass','a','x','y','prev','next','snap','queue',...directions].find((k) => pressed.has(k) && !last.has(k))
    const released = last.has('slow') && !pressed.has('slow') &&
      stick(first==='menu' || first==='b' ? 'cancel' : 'up')
    const key = first || (now > repeat && directions.find((k) => pressed.has(k)))
    if (key && (!released || first==='menu')) {
      repeat = now + (first ? 385 : 154)
      action(key)
    }
    last = pressed
    raf = requestAnimationFrame(poll)
  }
  function wake() {
    if (raf || document.hidden || !document.hasFocus()) return
    const pad = pads().find((p) => p?.connected && p.mapping === 'standard')
    if (!pad) return
    index = pad.index
    show('按手柄菜单键，接管客厅')
    raf = requestAnimationFrame(poll)
  }
  window.addEventListener('gamepadconnected', wake)
  window.addEventListener('gamepaddisconnected', (ev) => {
    if (ev.gamepad.index === index) { stop(); wake() }
  })
  window.addEventListener('pageshow', wake)
  window.addEventListener('focus', wake)
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : wake())
  for (const event of ['pointerdown','keydown']) document.addEventListener(event, (ev) => {
    if (!ev.isTrusted || !connected) return
    stick('cancel')
    connected = false
    clear()
  }, { capture: true, passive: true })
  wake()
}
