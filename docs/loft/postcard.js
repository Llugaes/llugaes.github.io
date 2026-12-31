import { library, wallStill } from './furniture.js?v=39'
import { loadingLibrary } from './welcome.js?v=14'
import { cue } from './sound.js?v=38'
import { develop, frameStep } from './stills.js?v=35'
import { address, photos, wrap, seal, mailLink, readMail, freshPrint } from './postage.js?v=35'
import { tapActions } from './tap.js?v=22'
import { reverse } from './postback.js?v=39'
import { flipbook } from './flipbook.js?v=38'

const names = ['晴湾','月夜','雨港']
const same = (a,b) => a.style===b.style && a.x===b.x && a.y===b.y
const root = document.documentElement
const weather = () => root.hasAttribute('data-rain') ? 2 : root.dataset.light==='off' ? 1 : 0
let workshop
function press() {
  return workshop ??= import('./press.js?v=31').then(async api=>({ ...api,cat:await api.materials() }))
    .catch(error=>{ workshop=null; throw error })
}

export function postcard(body, {id}, ui, returning) {
  const order = readMail(id,weather())
  if (!order) {
    body.innerHTML = '<div class="recover" role="alert"><p>这张明信片的编号或邮戳不完整。</p><a href="#frames">去相册选一张</a></div>'
    return
  }
  const dialog = body.parentElement
  const cached = freshPrint(order.still) || wallStill()
  const available = order.still && cached?.url && address(cached)===address(order.still)
  let ink = order.ink, hand, link, picture, api, serial=0, release, timer, blockClick, reel
  let waiting = false, active = true
  body.innerHTML = '<section class="post-office">' +
    '<div class="mail-stage"><div class="mail-paper" hidden>' +
    '<canvas width="1800" height="1260" role="img"></canvas>' +
    '<button type="button" data-postmark aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown">' +
    '<canvas width="400" height="320" aria-hidden="true"></canvas></button></div>' +
    '<div class="mail-wait"><p role="status"></p><button class="gold" data-read-mail hidden>重试</button> <a href="#frames">去相册选一张</a></div></div>' +
    '<div class="mail-tray" hidden><div class="mail-date"><button data-mail-step="-1">‹</button><span></span><button data-mail-step="1">›</button></div>' +
    '<div class="mail-actions"><button data-change-ink>换邮票</button>' +
    '<button data-save-post class="gold">保存图片</button>' +
    '<button data-motion-post aria-keyshortcuts="G" aria-expanded="false" hidden>做动图</button><button data-copy-post>复制链接</button></div>' +
    '<div class="mail-details"><button data-flip-post aria-keyshortcuts="F" aria-pressed="false">翻面</button><span role="status"></span><a data-source-post></a></div>'+
    '<input type="text" readonly hidden aria-label="这张明信片的链接"></div></section>'
  const office = body.firstElementChild
  const find = s=>office.querySelector(s)
  const paper = find('.mail-paper')
  const main = paper.firstElementChild
  const mark = find('[data-postmark]')
  const stamps = mark.firstElementChild
  const tray = find('.mail-tray')
  const info = find('.mail-details span')
  const label = find('.mail-date span')
  const back = find('[data-source-post]')
  const field = find('input')
  const status = find('.mail-wait')
  const retry = find('[data-read-mail]')
  const actions = office.querySelectorAll('.mail-actions button')
  function copy() {
    const out=document.createElement('canvas')
    out.className='carried-edition posted-sheet'
    out.width=1800
    out.height=1260
    const ctx=out.getContext('2d')
    ctx.drawImage(main,0,0)
    const preview=office.querySelector('.post-screen:not([hidden]) canvas')
    if (preview) ctx.drawImage(preview,60,60,1680,945)
    ctx.drawImage(stamps,ink.x-(ink.x<900 ? 116 : 284),ink.y-160)
    return out
  }
  const letter=reverse(office,ui,()=>({picture,ink,paper:copy,step,ready:!hand && !mark.disabled,freeze:()=>reel?.freeze()}),returning)
  const busy = value=>{
    paper.setAttribute('aria-busy',String(value))
    mark.disabled=value
    for (const action of actions) action.disabled=value
    for (const control of office.querySelectorAll('[data-return],[data-flip-post]')) control.disabled=value
    if (!value) letter.sync()
  }
  const note = (text='')=>{
    clearTimeout(timer)
    info.textContent = text || (office.hasAttribute('data-reel') ? '拨胶片挑帧 · 扫码回原图' : names[ink.style]+' · 按住拖回客厅')
    if (text) timer=setTimeout(()=>note(),3200)
  }
  if (order.still) reel=flipbook(office,{
    current:()=>({picture,ink,ready:active && !paper.hidden && !hand && !mark.disabled && !letter.held}),
    keep:step, save:blob=>download(blob,'gif'), note, cue, hang:letter.hang
  })
  find('[data-motion-post]').hidden=!reel
  const message = (text,fn,button='重试')=>{
    status.firstElementChild.textContent=text
    status.hidden=false
    retry.hidden=!fn
    retry.onclick=fn || null
    retry.textContent=button
    paper.hidden=tray.hidden=true
  }
  function at(next) {
    const left = next.x<900
    const key = next.style+'-'+left
    if (key!==stamps.dataset.view) {
      api.stamp(stamps.getContext('2d'),api.cat,next.style,left)
      stamps.dataset.view=key
    }
    mark.style.left = next.x/18+'%'
    mark.style.top = next.y/12.6+'%'
    mark.setAttribute('aria-label',names[next.style]+'蛋白邮票，按方向键移动，轻点换一枚')
  }
  function set(next,animate=true) {
    reel?.invalidate()
    ink=next
    at(ink)
    field.hidden=true
    const hash = mailLink(picture,ink)
    const url = new URL(location.pathname,location.origin)
    // The weather lives on the stamp. Let the receiver bring it into
    // their own sky, instead of changing their room at scan time.
    url.hash = hash
    link = url.href
    api.printCode(main.getContext('2d'),link)
    if (location.hash!==hash) ui.replace(hash)
    note()
    if (animate) {
      cue('seal',.31,ink.x/1800-.5)
      if (ui.motion()) {
        stamps.getAnimations().forEach(a=>a.cancel())
        stamps.animate([
          {transform:'scale(1.31) rotate(-8deg)',opacity:.58},
          {transform:'scale(.92)',opacity:1,offset:.44},
          {transform:'scale(1.035)',offset:.69},
          {transform:'none'}],{duration:345,easing:'ease-out'})
      }
    }
  }
  function source(next) {
    const still = !!next.token
    const all = photos(library())
    const n = all.findIndex(p=>p.id===next.id)
    const title = still ? next.film.title : next.title
    label.textContent = title
    label.title = title
    main.setAttribute('aria-label',title+' · '+(next.stamp || next.date)+' 的海湾明信片，轻点翻面，按住拖回客厅')
    back.href = still ? '#tv='+address(next) : '#frames='+next.id
    back.textContent = still ? '从 '+next.stamp+' 播放' : '回相册 '+(n+1)+' / '+all.length
    for (const button of office.querySelectorAll('[data-mail-step]')) {
      const dir = +button.dataset.mailStep
      button.setAttribute('aria-label',(dir<0?'上一':'下一')+(still?'帧':'张'))
      button.disabled = still ? frameStep(next.film,next.time,dir).token===next.token : all.length<2
    }
  }
  async function print(next,dir=0) {
    if (!active || hand) return
    reel?.close()
    release?.()
    release=null
    const index=++serial
    const valid = ()=>active && index===serial
    busy(true)
    waiting=false
    if (!dir) message('正在冲印…')
    else note('正在冲印…')
    field.hidden=true
    const again = ()=>print(next)
    try {
      let src = next.url
      if (next.token && (!src || next.verify)) {
        const decoded = await new Promise(resolve=>{
          release = develop(next,(url,match)=>resolve({url,match}))
        })
        if (!valid()) return
        release=null
        if (!decoded.url) return message('这一帧暂时没能洗出来。',again,'重新读取')
        next={...decoded.match,url:decoded.url}
        src=decoded.url
      }
      const photo = new Image()
      if (!src.startsWith('data:')) photo.crossOrigin='anonymous'
      photo.src=src
      const [printer] = await Promise.all([press(),photo.decode()])
      if (!valid()) return
      if (!photo.naturalWidth) throw Error('Missing photograph')
      api=printer
      picture=next
      api.printFront(main.getContext('2d'),photo,picture)
      source(next)
      set(ink,false)
      office.dataset.picture=address(next)
      paper.hidden=tray.hidden=false
      status.hidden=true
      cue('card',.205,dir*.18)
      if (ui.motion() && !office.hasAttribute('data-back')) {
        paper.getAnimations().forEach(a=>a.cancel())
        paper.animate([
          {transform:'perspective(960px) rotateY('+(dir?dir*24:-17)+'deg) rotateX(8deg) rotate('+(dir||-1)*5+'deg) translateX('+(dir*14)+'%)',opacity:.2},
          {transform:'perspective(960px) rotateY(0deg) rotateX(0deg) rotate(0deg) translateX(0)',opacity:1}],
          {duration:dir?385:595,easing:'cubic-bezier(.2,.88,.28,1)'})
      }
    } catch {
      if (valid()) message('相片或邮票暂时没能送到。',again)
    } finally {
      if (valid()) busy(false)
    }
  }
  function first() {
    if (order.still) {
      if (!available && navigator.connection?.saveData)
        return message('省流模式下，点一下再从实录取出这一帧。',()=>print(order.still),'读取定格')
      return print(available?cached:order.still)
    }
    const shot = photos(library()).find(s=>s.id===order.key)
    if (shot) return print(shot)
    waiting = true
    if (loadingLibrary()) message('正在相册里找这张照片…')
    else message('相册里暂时找不到这张照片。',()=>location.reload(),'重新加载')
  }
  function refresh() {
    if (waiting) first()
    else if (picture && !paper.hidden) {
      source(picture)
      if (!mark.disabled) letter.sync()
    }
  }
  function step(dir) {
    if (paper.hidden || !picture || hand || mark.disabled || letter.held) return
    if (picture.token) {
      const next = frameStep(picture.film,picture.time,dir)
      if (next && next.token!==picture.token) print(next,dir)
      return
    }
    const list = photos(library())
    const i = list.findIndex(p=>p.id===picture.id)
    if (i>=0 && list.length>1) print(list[wrap(i+dir,list.length)],dir)
  }
  function stop() {
    if (!hand) return
    const {id}=hand
    hand=null
    blockClick=true
    delete mark.dataset.lifted
    for (const action of actions) action.disabled=false
    if (reel?.loading) find('[data-save-post]').disabled=true
    if (mark.hasPointerCapture(id)) mark.releasePointerCapture(id)
    at(ink)
  }
  function locate(e) {
    const {rect,x,y} = hand
    return seal(ink.style,ink.x+(e.clientX-x)*1800/rect.width,ink.y+(e.clientY-y)*1260/rect.height)
  }
  mark.onpointerdown = e=>{
    if (!e.isPrimary || e.button || hand || mark.disabled || letter.held) return
    reel?.invalidate()
    blockClick=false
    hand={id:e.pointerId,x:e.clientX,y:e.clientY,rect:paper.getBoundingClientRect()}
    mark.setPointerCapture(e.pointerId)
    for (const action of actions) action.disabled=true
  }
  mark.onpointermove = e=>{
    if (hand?.id!==e.pointerId) return
    if (!hand.moved && Math.hypot(e.clientX-hand.x,e.clientY-hand.y)<4) return
    if (!hand.moved) {
      mark.dataset.lifted=''
      cue('sheet',.19,ink.x/1800-.5,0,1.3)
      hand.moved=true
    }
    at(locate(e))
  }
  mark.onpointerup = e=>{
    if (hand?.id!==e.pointerId) return
    const next = hand.moved ? locate(e) : seal(ink.style+1,ink.x,ink.y)
    stop()
    set(next)
  }
  mark.oncontextmenu = e=>e.preventDefault()
  mark.addEventListener('touchend',e=>{ if (e.cancelable) e.preventDefault() },{passive:false})
  for (const type of ['pointercancel','lostpointercapture']) mark.addEventListener(type,e=>{
    if (hand?.id===e.pointerId) stop()
  })
  const cycle = ()=>{ if (!hand && !letter.held && !mark.disabled && !paper.hidden) set(seal(ink.style+1,ink.x,ink.y)) }
  mark.onclick = e=>{ if (!blockClick || !e.detail) cycle() }
  find('[data-change-ink]').onclick=cycle
  for (const button of office.querySelectorAll('[data-mail-step]')) button.onclick=()=>step(+button.dataset.mailStep)
  function keys(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || paper.hidden || e.target===field) return
    if (e.key==='Escape' && hand) {
      e.preventDefault()
      stop()
      return
    }
    if (hand || mark.disabled || letter.held) return
    if (reel?.keys(e)) return
    const n=e.shiftKey?8:72
    const delta={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]}[e.key]
    if (!delta) return
    if (e.target===mark) {
      e.preventDefault()
      const next=seal(ink.style,ink.x+delta[0],ink.y+delta[1])
      if (!same(ink,next)) set(next)
    } else if (delta[0]) {
      e.preventDefault()
      step(Math.sign(delta[0]))
    }
  }
  find('[data-copy-post]').onclick=async()=>{
    const copy=link
    try {
      await navigator.clipboard.writeText(copy)
      if (active && copy===link) { cue('mail',.26); note('已复制这张明信片的链接') }
    } catch {
      if (!active || copy!==link) return
      field.hidden=false
      field.value=copy
      field.select()
    }
  }
  function download(blob,ext) {
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='海湾明信片·'+label.textContent.replace(/[\\/:*?"<>|]/g,'')+'·'+(picture.stamp || picture.date).replace(':','-')+'.'+ext
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    cue('mail',.27,.1)
    note(ext==='gif'?'已生成 900 × 630 动图':'已生成 1800 × 1260 图片')
  }
  find('[data-save-post]').onclick=()=>{
    if (reel?.open) return reel.exportGIF()
    const index=serial
    const address=link
    const out=copy()
    const warn=()=>note('未能生成图片，请重试')
    try {
      out.toBlob(blob=>{
        if (!active || index!==serial || address!==link || reel?.open) return
        if (!blob) return warn()
        download(blob,'png')
      },'image/png')
    } catch { warn() }
  }
  tapActions(tray,'button,a')
  dialog.addEventListener('keydown',keys)
  window.addEventListener('loft:library',refresh)
  const reset=['blur','resize','pagehide']
  for (const event of reset) window.addEventListener(event,stop)
  document.addEventListener('visibilitychange',stop)
  first()
  return ()=>{
    active=false
    reel?.dispose()
    clearTimeout(timer)
    release?.()
    letter.dispose()
    stop()
    dialog.removeEventListener('keydown',keys)
    window.removeEventListener('loft:library',refresh)
    for (const event of reset) window.removeEventListener(event,stop)
    document.removeEventListener('visibilitychange',stop)
  }
}
