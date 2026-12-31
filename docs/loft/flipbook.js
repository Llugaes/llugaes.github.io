import { exposures, expose } from './contact.js?v=35'
import { frameStep } from './stills.js?v=35'

function sheet(w,h,read=false) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  return canvas.getContext('2d',{alpha:false,willReadFrequently:read})
}

function stampAt(ctx,mark,ink) {
  ctx.drawImage(mark,(ink.x-(ink.x<900?116:284))/2,(ink.y-160)/2,200,160)
}

// A separate layer covers only the photograph. The original print and
// its address never change until the viewer deliberately keeps a new frame.
export function flipbook(office,{current,keep,save,note,cue,hang}) {
  const find=s=>office.querySelector(s)
  const main=find('.mail-paper > canvas')
  const stamp=find('[data-postmark] canvas')
  const saveButton=find('[data-save-post]')
  const toggle=find('[data-motion-post]')
  const row=document.createElement('div')
  row.className='post-reel'
  row.hidden=true
  row.innerHTML='<button data-spin disabled>暂停</button>' +
    '<div class="post-track" role="slider" aria-label="左右拨动实录胶片" tabindex="0" aria-valuemin="1" aria-valuemax="25">' +
      '<canvas width="896" height="72" aria-hidden="true"></canvas><i></i></div>' +
    '<button data-keep-frame disabled>留这帧</button>'
  find('.mail-date').after(row)
  const track=find('.post-track')
  const contact=find('.post-track canvas').getContext('2d',{alpha:false})
  const spin=find('[data-spin]')
  const use=find('[data-keep-frame]')
  const mount=document.createElement('button')
  mount.dataset.hangFrame=''
  mount.textContent='挂这一帧'
  mount.setAttribute('aria-keyshortcuts','P')
  mount.title='把当前这一帧挂到墙上 · P'
  mount.onclick=()=>{if (valid() && !roll.worker) hang()}
  find('.mail-details').append(mount)
  const windowpane=document.createElement('div')
  windowpane.className='post-screen'
  windowpane.hidden=true
  windowpane.setAttribute('aria-hidden','true')
  const screen=sheet(840,473)
  windowpane.append(screen.canvas)
  main.after(windowpane)
  let roll, grip
  const valid=()=>roll?.ready && current().ready && !office.hasAttribute('data-back')
  function show(i) {
    const shot=roll.plan.shots[i]
    roll.i=i
    screen.drawImage(roll.frames[i],0,0)
    track.style.setProperty('--head',i/(roll.frames.length-1))
    track.setAttribute('aria-valuenow',String(i+1))
    track.setAttribute('aria-valuetext','第 '+shot.n+' 帧')
    use.disabled=false
  }
  function stop() {
    if (!roll) return
    clearTimeout(roll.timer)
    roll.running=false
    spin.textContent='播放'
  }
  function play() {
    if (!roll?.ready || document.hidden) return
    stop()
    const r=roll
    r.running=true
    spin.textContent='暂停'
    function step() {
      if (roll!==r || !r.running) return
      show((r.i+1)%r.frames.length)
      r.timer=setTimeout(step,r.plan.shots[r.i].delay)
    }
    r.timer=setTimeout(step,r.plan.shots[r.i].delay)
  }
  function invalidate() {
    if (!roll) return
    clearTimeout(roll.timeout)
    roll.worker?.terminate()
    roll.worker=null
    roll.blob=null
    mount.disabled=false
    saveButton.textContent='保存 GIF'
  }
  function blur() {
    if (grip) {
      const {el,id}=grip
      grip=null
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
    }
    stop()
  }
  function close(focus=false) {
    if (!roll) return
    blur()
    invalidate()
    roll.cancel.abort()
    for (const frame of roll.frames) frame.width=1
    roll=null
    delete office.dataset.reel
    row.hidden=windowpane.hidden=true
    toggle.textContent='做动图'
    toggle.setAttribute('aria-expanded','false')
    saveButton.textContent='保存图片'
    saveButton.disabled=!current().ready
    note()
    if (focus) toggle.focus({preventScroll:true})
  }
  function scrub(n) {
    if (!valid()) return
    stop()
    const i=Math.min(roll.frames.length-1,Math.max(0,Math.round(n)))
    if (i!==roll.i) cue('stick',.14,(i/24-.5)*.85,0,.91+i/100)
    show(i)
    if (!roll.worker) note('第 '+roll.plan.shots[i].n+' 帧')
  }
  function move(e) {
    if (!grip || e.pointerId!==grip.id || !valid()) return
    const {el,x,i,w}=grip
    const total=roll.frames.length-1
    // Give a thumb a little room at both stops, even in landscape.
    if (el===track) scrub((e.clientX-x-7)/(w-14)*total)
    else if (grip.moved || Math.abs(e.clientX-x)>5) {
      grip.moved=true
      scrub(i+(e.clientX-x)/w*total*1.85)
    }
  }
  for (const el of [track,windowpane]) {
    el.onpointerdown=e=>{
      if (e.button || !e.isPrimary || grip || !valid()) return
      const r=el.getBoundingClientRect()
      grip={el,id:e.pointerId,x:el===track?r.left:e.clientX,i:roll.i,w:r.width,running:roll.running}
      el.setPointerCapture(e.pointerId)
      stop()
      move(e)
    }
    el.onpointermove=move
    el.onpointerup=e=>{
      if (grip?.id!==e.pointerId) return
      const {moved,running}=grip
      grip=null
      if (el===windowpane && !moved && !running) play()
    }
    el.oncontextmenu=e=>e.preventDefault()
    el.onpointercancel=el.onlostpointercapture=e=>{if (grip?.id===e.pointerId) grip=null}
  }
  spin.onclick=()=>{
    if (!valid()) return
    cue('click',.15)
    if (roll.running) stop()
    else play()
  }
  use.onclick=()=>{
    if (!valid()) return
    const delta=roll.i-roll.plan.focus
    close()
    if (delta) keep(delta)
    toggle.focus({preventScroll:true})
  }
  async function open() {
    const {picture,ready}=current()
    if (!picture?.token || !ready || office.hasAttribute('data-back')) return
    const plan=exposures(picture)
    if (!plan) return
    const r=roll={plan,frames:[],cancel:new AbortController(),i:plan.focus}
    office.dataset.reel='loading'
    saveButton.disabled=spin.disabled=use.disabled=true
    saveButton.textContent='保存 GIF'
    toggle.textContent='收胶片'
    toggle.setAttribute('aria-expanded','true')
    row.hidden=false
    track.setAttribute('aria-disabled','true')
    track.setAttribute('aria-valuenow',String(plan.focus+1))
    track.setAttribute('aria-valuetext','正在取帧')
    spin.textContent='暂停'
    track.style.setProperty('--head',plan.focus/(plan.shots.length-1))
    track.style.setProperty('--pin',plan.focus/(plan.shots.length-1))
    contact.fillStyle='#141925'
    contact.fillRect(0,0,896,72)
    for (let k=0;k<7;k++) contact.drawImage(main,60,60,1680,945,k*128,0,128,72)
    note('正在从实录取帧…')
    cue('rollers',.16,-.24)
    try {
      await expose(plan,r.cancel.signal,(video,i)=>{
        const ctx=sheet(840,473)
        ctx.drawImage(video,0,0,840,473)
        r.frames.push(ctx.canvas)
        if (i%4===0) {
          contact.drawImage(ctx.canvas,i*32,0,128,72)
          note('正在取帧 '+(i+1)+' / '+plan.shots.length)
        }
      })
    } catch {
      if (roll===r) {close();note('没取到这一段，点做动图重试')}
      return
    }
    if (roll!==r) return
    r.ready=true
    track.removeAttribute('aria-disabled')
    spin.disabled=windowpane.hidden=false
    saveButton.disabled=!current().ready
    office.dataset.reel='ready'
    show(plan.focus)
    note()
    cue('hub',.18,.14)
    play()
  }
  toggle.onclick=()=>roll?close(true):open()
  function keys(e) {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
      e.target.matches('input,textarea,[contenteditable]') || toggle.hidden || office.hasAttribute('data-back')) return false
    const key=e.key.toLowerCase()
    if (key==='g') {if (!e.repeat) toggle.click()}
    else if (!roll) return false
    else if (key==='escape') close(true)
    else if (key==='p') {if (!e.repeat) mount.click()}
    else if (e.target.closest('[data-postmark]')) return false
    else if (key==='arrowleft' || key==='arrowright') scrub(roll.i+(key==='arrowleft'?-1:1))
    else if (e.target===track && ['home','end',' ','enter'].includes(key)) {
      if (key===' ') spin.click()
      else if (key==='enter') use.click()
      else scrub(key==='home'?0:roll.frames.length-1)
    } else return false
    e.preventDefault()
    return true
  }
  function exportGIF() {
    if (!valid()) return
    const r=roll
    if (r.worker) {invalidate();note('已停止制作');return}
    if (r.blob) return save(r.blob)
    const fail=()=>{
      if (roll!==r || !r.worker) return
      invalidate()
      note('没能生成动图，可以重试')
    }
    try {
      const worker=r.worker=new Worker(new URL('./gif-worker.js?v=34',import.meta.url),{type:'module'})
      r.timeout=setTimeout(fail,45000)
      const {ink}=current()
      const paper=sheet(900,630,true)
      const sample=sheet(180,126*7,true)
      const compose=i=>{
        paper.drawImage(main,0,0,900,630)
        paper.drawImage(r.frames[i],30,30,840,473)
        stampAt(paper,stamp,ink)
      }
      for (let j=0;j<7;j++) {
        compose(j*4)
        sample.drawImage(paper.canvas,0,j*126,180,126)
      }
      const palette=sample.getImageData(0,0,180,126*7).data
      worker.onmessage=({data})=>{
        if (roll!==r || worker!==r.worker) return
        if (data.bytes) {
          clearTimeout(r.timeout)
          worker.terminate()
          r.worker=null
          mount.disabled=false
          r.blob=new Blob([data.bytes],{type:'image/gif'})
          saveButton.textContent='再存 GIF'
          save(r.blob)
          return
        }
        const index=data.next
        compose(index)
        const pixels=paper.getImageData(0,0,900,630).data
        const delay=r.plan.shots[index].delay
        worker.postMessage({index,pixels,delay,last:index===r.frames.length-1},[pixels.buffer])
        saveButton.textContent='取消 '+Math.floor(index/r.frames.length*100)+'%'
      }
      worker.onerror=worker.onmessageerror=fail
      worker.postMessage({sample:palette},[palette.buffer])
      mount.disabled=true
      saveButton.textContent='取消 0%'
      note('正在制作动图…')
    } catch {
      invalidate()
      note('此浏览器暂时不能制作动图')
    }
  }
  function hidden() { if (document.hidden) blur() }
  window.addEventListener('pagehide',blur)
  document.addEventListener('visibilitychange',hidden)
  office.addEventListener('loft:mail-turn',()=>close())
  return {keys,exportGIF,invalidate,close,
    freeze(){
      if (!roll?.ready) return null
      stop()
      const {plan,i,frames}=roll
      const still=frameStep(plan.film,plan.shots[plan.focus].time,i-plan.focus)
      return {...still,url:frames[i].toDataURL('image/jpeg',.94)}
    },
    get open(){return !!roll},
    get loading(){return roll && !roll.ready},
    dispose(){
      close()
      window.removeEventListener('pagehide',blur)
      document.removeEventListener('visibilitychange',hidden)
    }
  }
}
