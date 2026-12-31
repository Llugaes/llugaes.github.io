import { cue } from './sound.js?v=38'
import { lookup, exhibit, hang, switchTo, discFilm } from './furniture.js?v=39'
import { channels, stationId } from './programs.js?v=15'
import { dayLink, openingLine } from './dates.js?v=31'
import { geometry } from './compositions.js?v=25'
import { tapActions } from './tap.js?v=22'

const forecasts = ['让海湾放晴','让海湾入夜','让海湾下雨']
const skies = ['day','night','rain']

// Hold the actual card over the room, or turn it over for the same choices.
// Merely opening or turning the card never changes the visitor's room.
export function reverse(office,ui,current,returning) {
  const dialog = office.closest('dialog')
  const room = document.querySelector('.vista')
  const view = room.querySelector('.panorama')
  const cloud = room.querySelector('[data-weather]')
  const frame = room.querySelector('.framed')
  const tv = room.querySelector('.stereo')
  const paper = office.querySelector('.mail-paper')
  const face = paper.firstElementChild
  const back = document.createElement('div')
  back.className='post-letter'
  back.inert=true
  back.innerHTML='<div class="post-words"><small></small><p></p><b>Llugaes</b></div>'+
    '<div class="post-places"><button data-return="wall">挂到墙上</button><button data-return="tv"></button><button data-return="cloud"></button></div>'
  paper.append(back)
  const flip = office.querySelector('[data-flip-post]')
  const tray = office.querySelector('.mail-tray')
  const paperLinks = document.createElement('div')
  paperLinks.className='letter-links'
  paperLinks.hidden=true
  paperLinks.innerHTML='<a data-letter-date></a><a data-letter-article>读游历</a><a data-letter-box>开游戏盒</a>'
  tray.append(paperLinks)
  const query = name=>office.querySelector(name)
  const wall = query('[data-return=wall]')
  const film = query('[data-return=tv]')
  const weather = query('[data-return=cloud]')
  const calendar = query('[data-letter-date]')
  const article = query('[data-letter-article]')
  const cover = query('[data-letter-box]')
  let reversed = false, press, disposed=false, placing=false
  let restore=returning?.postBack
  function sync() {
    const {picture:s,ink}=current()
    if (!s) return
    const key=s.gameId || s.film.gameId
    const game=lookup(key)
    const quote = game?.written && openingLine({text:game.review?.text,game})
    const text = s.caption || quote || s.film?.scene || game?.playtime || s.title
    const credit = s.caption?'截图手记':quote?'游历摘录':s.token?'实录片段':game?.playtime?'游戏时长':'游戏相册'
    const date=s.date || game?.written || ''
    const when = s.caption || !quote ? (s.date || s.stamp) : game.written
    query('.post-words small').textContent=credit+(when?'　'+when.replaceAll('-','.'):'')
    const lines=query('.post-words p')
    lines.textContent=text
    lines.scrollTop=0
    const link=date && dayLink(date,s.id || key)
    calendar.hidden=!link
    calendar.textContent='翻到那天'
    calendar.href=link || '#calendar'
    article.hidden=!game?.written
    article.href='#written='+key
    cover.href='#box='+key
    wall.disabled=!game
    film.disabled=!game
    film.textContent=s.token?'从这帧放映':game?.film?'放这款游戏':'看游戏画面'
    weather.textContent=forecasts[ink.style]
    weather.disabled=ink.style===2 && !ui.motion()
    if (weather.disabled) weather.textContent='动画已暂停'
    if (restore) {
      restore=false
      const target=[calendar,article,cover].find(a=>!a.hidden && a.hash===returning.href)
      if (target && dialog.querySelector('.loft-panel-head').contains(document.activeElement))
        target.focus({preventScroll:true})
    }
  }
  function side(value) {
    reversed=value
    face.inert=query('[data-postmark]').inert=reversed
    back.inert=!reversed
    paperLinks.hidden=!reversed
    query('.mail-actions').hidden=reversed
    office.toggleAttribute('data-back',reversed)
    flip.setAttribute('aria-pressed',String(reversed))
    flip.textContent=reversed?'翻回正面':'翻面'
    query('input').hidden=true
  }
  if (restore) side(true)
  function turn() {
    if (press || paper.hidden || !current().ready || room.hasAttribute('data-picking')) return
    office.dispatchEvent(new Event('loft:mail-turn'))
    const focus = paper.contains(document.activeElement) || paperLinks.contains(document.activeElement)
    side(!reversed)
    if (reversed) sync()
    cue('flap',.21,reversed ? .14 : -.14,0,reversed ? .92 : 1.08)
    if (focus) flip.focus({preventScroll:true})
  }
  function watch(s,show,source) {
    // Open the foreground player first. In Data Saver or reduced motion
    // merely routing to #tv selects a poster and will not start decoding.
    ui.open('#tv='+stationId(show)+(s.token?'-at-'+s.token:''),source)
    switchTo(channels.indexOf(show),true,true,s.time)
  }
  const original = query('[data-source-post]')
  original.onclick = event=>{
    const {picture}=current()
    if (!picture?.token || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    watch(picture,picture.film,original)
  }
  function place(zone,ghost,lifted) {
    if (disposed || !dialog.open || placing) return
    const {picture,ink,freeze}=current()
    const s=lifted || (zone===frame ? freeze() || picture : picture)
    const game = lookup(s.gameId || s.film.gameId)
    if (zone===cloud && ink.style===2 && !ui.motion()) return
    if (zone!==cloud && !game) return
    const film=s.film || (game && discFilm(game))
    if (zone===tv && (navigator.connection?.saveData || !ui.motion()) && film) return watch(s,film,face)
    // Keep a physical copy through history.go(), which closes the dialog
    // asynchronously. A card taken to the wall does not start its movie.
    const root=document.documentElement
    placing=true
    const sheet=ghost || current().paper()
    if (!ghost) {
      const r=paper.getBoundingClientRect()
      sheet.style.transform='translate3d('+(r.left+r.width/2)+'px,'+(r.top+r.height/2)+'px,0) translate(-50%,-50%)'
    }
    root.setAttribute('data-passing','')
    dialog.addEventListener('close',()=>{
      root.removeAttribute('data-passing')
      if (zone===cloud) {
        window.dispatchEvent(new CustomEvent('loft:post-weather',{detail:skies[ink.style]}))
        cue(ink.style===0?'chirp':ink.style===1?'meteor':'splash',.19,.22)
      } else if (zone===frame) {
        if (hang(game.id,s.id || '',s.token?s:null)) view.dispatchEvent(new Event('loft:hang'))
      } else {
        if (s.token) switchTo(channels.indexOf(s.film),true,true,s.time)
        else exhibit(game.id,true)
        view.dispatchEvent(new CustomEvent('loft:cartridge',{detail:{insert:true}}))
      }
      if (!ui.motion()) return
      const r=zone.getBoundingClientRect()
      document.body.append(sheet)
      const end='translate3d('+(r.left+r.width/2)+'px,'+(r.top+r.height/2)+'px,0) translate(-50%,-50%)'
      const a=sheet.animate([{transform:sheet.style.transform},
        {transform:end+' perspective(570px) rotateX(14deg) rotateY(-21deg) rotate(-12deg) scale(.68)',opacity:.86,offset:.72},
        {transform:end+' perspective(570px) rotateX(25deg) rotateY(-45deg) scale(.16)',opacity:0}],
        {duration:465,easing:'cubic-bezier(.25,.58,.19,1)',fill:'both'})
      a.onfinish=a.oncancel=()=>sheet.remove()
    },{once:true})
    ui.close()
  }
  function reset() {
    clearTimeout(press?.timer)
    press=null
  }
  function lift(e) {
    if (!press || !face.hasPointerCapture(press.id) || !dialog.open || disposed) return reset()
    const {picture,ink,paper:copy,freeze}=current()
    const shot=freeze() || picture
    const game=lookup(shot.gameId || shot.film.gameId)
    if (!game) return reset()
    const {id,x,y,touch}=press
    reset()
    const targets=[[frame,shot.token?'挂这一帧':'挂在这里'],[tv,shot.token?'从这帧放映':game.film?'放这款游戏':'看游戏画面']]
    if (!room.hasAttribute('data-theater') && !cloud.hidden) targets.push([cloud,forecasts[ink.style]])
    const {plan,scale,x:ox,y:oy}=geometry(view)
    const bounds = room.getBoundingClientRect()
    const left = bounds.left+view.offsetLeft+ox, top = bounds.top+view.offsetTop+oy
    const sky = new Path2D(plan.sky)
    const ghost=copy()
    const inside=e=>targets.length===3 && ghost.getContext('2d').isPointInPath(sky,
      (e.clientX-left)/scale,(e.clientY-top)/scale) ? cloud : null
    face.dispatchEvent(new CustomEvent('loft:carry-mail',{bubbles:true,
      detail:{id,x,y,touch,shot,game,ghost,start:e,targets,sky:inside,place:zone=>place(zone,ghost,shot)}}))
  }
  face.onpointerdown=e=>{
    if (!e.isPrimary || e.button || press || reversed || !current().ready) return
    face.setPointerCapture(e.pointerId)
    press={id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch',timer:setTimeout(()=>lift(e),325)}
  }
  face.onpointermove=e=>{
    if (press?.id!==e.pointerId || press.horizontal) return
    const x=Math.abs(e.clientX-press.x), y=Math.abs(e.clientY-press.y)
    if (Math.max(x,y)<(press.touch?11:7)) return
    if (x>y*1.35) {
      press.horizontal=true
      clearTimeout(press.timer)
    } else lift(e)
  }
  face.onpointerup=e=>{
    if (press?.id!==e.pointerId) return
    const {x,y,horizontal}=press
    reset()
    const dx=e.clientX-x
    if (horizontal && Math.abs(dx)>32) current().step(dx>0?-1:1)
    else if (Math.hypot(dx,e.clientY-y)<11) turn()
  }
  face.onpointercancel=face.onlostpointercapture=reset
  face.oncontextmenu=e=>e.preventDefault()
  face.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
  wall.onclick=()=>place(frame)
  film.onclick=()=>place(tv)
  weather.onclick=()=>place(cloud)
  flip.onclick=turn
  tapActions(back,'button')
  const escape=e=>{
    if (e.key==='Escape' && press) { e.preventDefault();reset() }
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input')) return
    if (e.key.toLowerCase()==='f') {e.preventDefault();turn()}
  }
  dialog.addEventListener('keydown',escape)
  for (const ev of ['resize','blur','pagehide']) window.addEventListener(ev,reset)
  return {
    sync,
    hang:()=>place(frame),
    get held(){return !!press || face.hasAttribute('data-carrying')},
    dispose(){
      disposed=true
      reset()
      face.dispatchEvent(new Event('loft:return',{bubbles:true}))
      dialog.removeEventListener('keydown',escape)
      for (const ev of ['resize','blur','pagehide']) window.removeEventListener(ev,reset)
    }
  }
}
