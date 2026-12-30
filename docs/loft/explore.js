import { geometry } from './compositions.js?v=25'
import { hideTag, lineup, presented } from './furniture.js?v=35'
import { byStation } from './programs.js?v=15'
import { admission } from './admission.js?v=36'
import { cue } from './sound.js?v=33'

// The little star in the title is the key to the room. All of the marks
// point to the real objects. No duplicate navigation or click-through layer.
export function explore(room, view, roomLink) {
  const root = document.documentElement
  const title = room.querySelector('h1')
  const star = document.createElement('button')
  star.type = 'button'
  star.dataset.explore = ''
  star.setAttribute('aria-label', '看看客厅里能做什么')
  star.setAttribute('aria-keyshortcuts', '?')
  star.setAttribute('aria-controls', 'room-map')
  star.setAttribute('aria-expanded', 'false')
  title.append(star)
  const map = document.createElement('div')
  map.id = 'room-map'
  map.className = 'room-map'
  map.hidden = true
  map.innerHTML = '<ul></ul><div class="map-tools">' +
    '<button type="button" data-view aria-keyshortcuts="H">只看风景</button>' +
    '<button type="button" data-leave-note>雨窗留画</button>' +
    '<button type="button" data-pass aria-keyshortcuts="I" aria-haspopup="dialog" title="取一张能扫码的放映票 · I">' +
      '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 2H22V6A3 3 0 0 0 22 12V16H2V12A3 3 0 0 0 2 6Z M15 3V5M15 8V10M15 13V15"/></svg>放映票</button>' +
    '<button type="button" data-link aria-live="polite">复制客厅链接</button>' +
    '<button type="button" data-fold aria-label="收起提示">×</button></div>'
  const back = document.createElement('button')
  back.type = 'button'
  back.className = 'restore-room'
  back.textContent = '点这里恢复文字'
  back.hidden = true
  room.append(map, back)
  const list = map.querySelector('ul')
  const tools = map.querySelector('.map-tools')
  const copy = map.querySelector('[data-link]')
  let timer, revision=0, shared=''
  function resetCopy() {
    revision++
    shared=''
    copy.textContent = lineup.first ? '复制客厅和片单' : '复制客厅链接'
    const field=tools.querySelector('input')
    if (!map.hidden && field===document.activeElement) copy.focus({preventScroll:true})
    field?.remove()
  }
  function arrange() {
    if (map.hidden) return
    if (shared && shared!==invitation()) resetCopy()
    list.replaceChildren()
    const { plan, x, y, scale } = geometry(view)
    const width = room.clientWidth, height = room.clientHeight
    const compact = width < 660 || height < 510
    const small = width < 510 || height < 415
    const rain = root.hasAttribute('data-rain')
    const night = root.dataset.light === 'off'
    const moving = root.dataset.motion === 'on'
    const projecting = room.hasAttribute('data-theater')
    const slide = room.dataset.slide
    const dial = matchMedia('(pointer:coarse)').matches ? '横滑换台' : '滚轮换台'
    const print = moving && room.querySelector('.stereo[data-recording]')
    const sky = [plan.bounds[0] + plan.bounds[2] * .42, plan.cloud[1] + 30]
    const water = [plan.boat[0] + plan.boat[2] * .32, plan.boat[1]]
    const marks = [
      ['.floor-case', compact ? '开盒 · 长按取盘' : '开盒后按住光盘或夹页拖出来', -1, -.8],
      moving && !slide && ['[data-slow]', compact ? '按住慢放' : print ? '按住慢放 · 横拨挑招 · V' : '按住慢放 · 横拨回看 · V', .84, 1.05],
      !compact && ['.console-slot','下拉取出 · E', -.41, 1.22],
      ['.screen-pull', projecting ? '收起投影幕 · C' : '拉下投影幕 · C', .7, -.9],
      ['.painted-rack', small || matchMedia('(pointer:coarse)').matches ? '长按抽盒' : '长按拉出书架 · R', .7, 1],
      !projecting && ['.line-stop', compact ? '拖列车选年份' : '拖列车选年份 · 轻点抽票', .9, .88],
      ['.stack', lineup.first ? '调整接播顺序' : '摞上去接着放', -1, .93],
      projecting && ['.screen-face', slide ? '可拖去画框、日历或主机' : print ? '按住拖到画框留一帧' : '拖一盒过来放映', .73, -.82],
      projecting && ['.disc-dial', '转光盘找画面', -.72, -.86],
      !projecting && moving && [sky, rain ? '轻点留爪印 · 划开水汽' : '横拖天空换昼夜', -.6, -1],
      ['[data-weather]', rain ? '点云放晴' : '点云下雨', .8, -.85],
      ['[data-pet]', '按住来回摸头', -1, -.86],
      ['.stereo', slide ? moving ? '横拖胶片 · 点中间连放' : '横拖胶片 · 点中间挂画' : print && !projecting ? dial + ' · 上拖挂画' : dial, -.7, .55],
      !rain && !projecting && ['.mail-boat', compact ? '拖船挑照片' : '拖船挑照片 · M 做明信片', .73, -1],
      !small && ['.today', '翻看评测和截图的日期', -.8, -.85],
      ['.framed', room.querySelector('.framed[data-reel=playing]') ? '放大后按住拨动图' :
        room.querySelector('.framed[data-still]') ? '点开回到这一帧' :
        room.querySelector('.framed.landscape-print') ? '把相片拖到铜环' : '把相片挂在这', .92, -.86],
      ['[data-pad]', '按住连打 · 左右压手柄', -.8, 1],
      moving && ['[data-poke=near]', '戳戳肉垫', .7, 1],
      ['[data-headphones]', '听听客厅', -.8, -.84],
      !small && ['.tea', '翻游历', .84, -.86],
      !projecting && !compact && moving && !rain && [water, '点出水花', -.8, -.9],
      !compact && ['.camera-roll', '相册 · 放幻灯片', -.8, 1],
      !projecting && !compact && moving && !rain && [[sky[0] + 80, sky[1] + 94], night ? '点出流星' : '惊起飞鸟', 1, .93],
    ].filter(Boolean)
    const occupied = [title, room.querySelector('.welcome p'), room.querySelector('[data-pet]'), tools, ...tools.querySelectorAll('input'), document.querySelector('.mast.over'),
      ...room.querySelectorAll('.room-controls button')].map((el) => el.getBoundingClientRect())
    const collides = (left, top, w, h) => occupied.some((r) =>
      left < r.right + 5 && left + w > r.left - 5 && top < r.bottom + 5 && top + h > r.top - 5)
    const span = compact ? 23 : Math.min(60, width * .035)
    const limit = small ? 10 : compact ? 12 : 15
    for (const [target, label, dx, dy] of marks) {
      if (list.childElementCount >= limit) break
      const rect = typeof target === 'string' ? room.querySelector(target)?.getBoundingClientRect() : null
      if (typeof target === 'string' && !rect?.width) continue
      const cx = rect ? rect.left + rect.width / 2 : view.offsetLeft + x + target[0] * scale
      const cy = rect ? rect.top + rect.height / 2 : view.offsetTop + y + target[1] * scale
      if (cx < 0 || cy < 0 || cx > width || cy > height) continue
      const tag = document.createElement('li')
      tag.textContent = label
      list.append(tag)
      const w = tag.offsetWidth, h = tag.offsetHeight
      const space = Math.min(span * 1.52, span * .79 + (rect?.height || 0) * .28)
      let ok = false
      const anchors = [[dx,dy],[-dx,dy],[dx,-dy],[-dx,-dy],[0,-1.65],[0,1.65]]
      if (target === '.painted-rack') {
        const cat = room.querySelector('[data-pet]').getBoundingClientRect()
        anchors.unshift([0,(cat.top - cy - h/2 - 12)/space])
      }
      for (const [a, b] of anchors) {
        const left = Math.min(width - w - 8, Math.max(8, cx + a * (span + w / 2) - w / 2))
        const top = cy + b * space - h / 2
        if (top < 6 || top + h > height - 8 || collides(left,top,w,h)) continue
        const u = Math.min(left + w - 9, Math.max(left + 9, cx))
        const v = top + h / 2
        const line = document.createElement('i')
        line.style.left = cx - left + 'px'
        line.style.top = cy - top + 'px'
        line.style.width = Math.hypot(u - cx, v - cy) + 'px'
        line.style.rotate = Math.atan2(v - cy, u - cx) + 'rad'
        tag.style.left = left + 'px'
        tag.style.top = top + 'px'
        tag.style.animationDelay = list.childElementCount * 28 + 'ms'
        tag.append(line)
        occupied.push({left, top, right: left + w, bottom: top + h})
        ok = true
        break
      }
      if (!ok) tag.remove()
    }
  }
  function unfold(on) {
    if (on === !map.hidden) return
    hideTag()
    root.toggleAttribute('data-exploring', on)
    map.hidden = !on
    star.setAttribute('aria-expanded', String(on))
    resetCopy()
    if (on) {
      arrange()
      cue('sheet', .16)
    }
  }
  function rest() {
    if (back.hidden) return
    root.removeAttribute('data-resting')
    clearTimeout(timer)
    timer = setTimeout(() => root.setAttribute('data-resting',''), 2400)
  }
  function scenery(on) {
    unfold(false)
    clearTimeout(timer)
    back.hidden = !on
    root.toggleAttribute('data-scenery', on)
    root.removeAttribute('data-resting')
    if (on) {
      back.focus({preventScroll: true})
      rest()
    } else star.focus({preventScroll: true})
  }
  function dismiss() {
    unfold(false)
    star.focus({ preventScroll: true })
  }
  star.onclick = () => unfold(map.hidden)
  map.querySelector('[data-fold]').onclick = dismiss
  map.querySelector('[data-view]').onclick = () => scenery(true)
  map.querySelector('[data-leave-note]').onclick = (ev) => {
    const keys = ev.detail === 0 && ev.target.matches(':focus-visible')
    unfold(false)
    room.dispatchEvent(new CustomEvent('loft:write', { detail: { roomLink, keys } }))
  }
  back.onclick = () => scenery(false)
  function invitation() {
    const down = room.querySelector('.screen-pull').getAttribute('aria-pressed')==='true'
    return roomLink() + (down ? '&screen=down' : '') +
      (down && room.dataset.slide ? '&slide='+encodeURIComponent(room.dataset.slide) : '')
  }
  const pass=map.querySelector('[data-pass]')
  admission(pass,{
    capture(){
      if (room.matches('[inert],[data-grip],[data-picking],[data-lifting],[data-sorting],[data-ejecting],[data-shelf-out],[data-departing]') ||
          root.matches('[data-writing],[data-passing],[data-scenery]') || room.querySelector('.disc-dial[data-held]')) return
      const href=invitation()
      const params=new URL(href).searchParams
      const items=new Map()
      for (const id of [params.get('play'),...(params.get('next') || '').split('.')].filter(Boolean)) {
        const movie=byStation.get(id)
        items.set(id,movie ? {title:movie.title,kind:movie.src?'实录':movie.scenes?'官网片段':'预告'} :
          {title:presented().title,kind:'游戏盒'})
      }
      return {href,items}
    },
    load:()=>import('./pass-print.js?v=36'),
    assets:{day:'./loft/bay/day.webp',night:'./loft/bay/night.webp',cat:'./loft/bay/lounger-still.webp'},
    cue,returnTo:star,
  })
  copy.onclick = async () => {
    const link=invitation(), request=++revision
    shared=link
    const current=()=>request===revision && !map.hidden && invitation()===link
    try {
      await navigator.clipboard.writeText(link)
      if (!current()) return
      tools.querySelector('input')?.remove()
      copy.textContent = lineup.first ? '客厅和片单已复制' : '客厅链接已复制'
      cue('stamp', .23)
    } catch {
      if (!current()) return
      copy.textContent='已选中，请复制'
      const field = tools.querySelector('input') || document.createElement('input')
      field.setAttribute('aria-label','客厅链接，可直接复制')
      field.readOnly = true
      field.value = link
      tools.append(field)
      field.focus({preventScroll:true})
      field.select()
    }
    arrange()
  }
  document.addEventListener('pointerdown', (ev) => {
    rest()
    if (!map.hidden && !map.contains(ev.target) && ev.target !== star) unfold(false)
  }, true)
  document.addEventListener('pointermove', rest, { passive: true })
  document.addEventListener('keydown', (ev) => {
    if (root.hasAttribute('data-writing') || ev.defaultPrevented || ev.repeat || ev.altKey || ev.ctrlKey || ev.metaKey ||
        room.hasAttribute('data-picking') || document.querySelector('dialog[open]')) return
    if (ev.key === 'Escape') {
      if (!map.hidden) dismiss()
      else if (!back.hidden) scenery(false)
      return
    }
    if (ev.target.matches('input, textarea, select, [contenteditable]')) return
    if (ev.key.toLowerCase()==='i' && back.hidden && !room.hasAttribute('data-shelf-out') && !ev.isComposing) {
      pass.click()
    } else if (ev.key === '?' || ev.key === '？') {
      if (!back.hidden) scenery(false)
      unfold(map.hidden)
    } else if (ev.key.toLowerCase() === 'h') scenery(back.hidden)
    else if (ev.key === 'Tab' && !back.hidden) scenery(false)
  })
  new MutationObserver(() => {
    if (document.querySelector('dialog[open]')) unfold(false)
  }).observe(document.body, { subtree: true, attributeFilter: ['open'] })
  new MutationObserver(arrange).observe(root, { attributeFilter: ['data-light','data-rain','data-motion'] })
  new MutationObserver(arrange).observe(room.querySelector('.screen-face'), { attributeFilter:['hidden'] })
  window.addEventListener('loft:change',arrange)
  window.addEventListener('loft:print',arrange)
  lineup.addEventListener('change', () => {
    if (map.hidden) return
    resetCopy()
    arrange()
  })
  window.addEventListener('resize', () => { if (!map.hidden) requestAnimationFrame(arrange) })
}
