// The apartment and the portable programme share one desk. Capture the
// selection synchronously, before loading the optional printing module.
export function admission(button,{capture,load,assets,cue=()=>{},returnTo=button}) {
  const sheet=document.createElement('dialog')
  sheet.className='bay-pass'
  sheet.setAttribute('aria-label','海湾放映票')
  sheet.innerHTML='<section><div class="pass-body"></div>' +
    '<p data-pass-note role="status"></p><div class="pass-tools">' +
    '<button type="button" data-turn-pass disabled>翻面看码</button>' +
    '<button type="button" data-save-pass disabled>保存票根</button>' +
    '<button type="button" data-close-pass autofocus>收起</button></div></section>'
  document.body.append(sheet)
  const find=s=>sheet.querySelector(s)
  const body=find('.pass-body'),note=find('[data-pass-note]')
  const turn=find('[data-turn-pass]'),save=find('[data-save-pass]')
  const close=find('[data-close-pass]')
  let message=''
  function hint(text=message) {
    message=text
    const pad=sheet.hasAttribute('data-pass-pad')
    const tips={front:'方向键移动 · Y 盖章 · A 翻面 · X 保存 · B 收起',
      back:'方向键翻片单 · A 翻回 · X 保存 · B 收起'}
    note.textContent=pad && tips[sheet.dataset.side] ? tips[sheet.dataset.side] : text
  }
  new MutationObserver(()=>hint()).observe(sheet,{attributeFilter:['data-pass-pad']})
  const active=()=>document.documentElement.dataset.motion ?
    document.documentElement.dataset.motion==='on' : !matchMedia('(prefers-reduced-motion: reduce)').matches
  let run
  function clear() {
    run?.abort()
    run=null
    body.replaceChildren()
    sheet.removeAttribute('data-side')
    turn.disabled=save.disabled=true
    turn.textContent='翻面看码'
    turn.removeAttribute('aria-pressed')
    save.textContent='保存票根'
  }
  close.onclick=()=>sheet.close()
  sheet.addEventListener('click',e=>{if(e.target===sheet) sheet.close()})
  sheet.addEventListener('close',()=>{
    if (sheet.open) return
    clear()
    if (!document.querySelector('dialog[open]')) returnTo.focus({preventScroll:true})
  })
  for(const event of ['pagehide','hashchange','popstate']) window.addEventListener(event,()=>{
    if (sheet.open) sheet.close()
  })
  sheet.addEventListener('keydown',e=>e.stopPropagation())
  button.onclick=async()=>{
    if (document.querySelector('dialog[open]')) return
    const snap=capture()
    if (!snap) return
    clear()
    run=new AbortController()
    const {signal}=run
    const alive=()=>sheet.open && !signal.aborted
    const on=(el,name,fn)=>el.addEventListener(name,fn,{signal})
    sheet.dataset.side='waiting'
    hint('正在印放映票…')
    sheet.showModal()
    cue('rollers',.24,-.18,0,.9)
    const front=document.createElement('canvas')
    const back=document.createElement('canvas')
    function fallback(text) {
      sheet.dataset.side='link'
      const full=document.createElement('input')
      full.readOnly=true
      full.setAttribute('aria-label','完整客厅链接')
      full.value=snap.href
      full.onfocus=()=>full.select()
      hint(text)
      body.replaceChildren(full)
      save.disabled=false
      save.textContent='复制链接'
      on(save,'click',async()=>{
        try {
          await navigator.clipboard.writeText(snap.href)
          if (alive()) hint('已复制完整客厅链接')
        } catch {
          if (alive()) {full.focus();full.select();hint('已选中，可手动复制')}
        }
      })
    }
    // A blocked dynamic import cannot be cancelled. Retire its job even if
    // the request eventually finishes while a different ticket is open.
    const job=new AbortController()
    const stop=()=>job.abort()
    signal.addEventListener('abort',stop,{once:true})
    const deadline=setTimeout(stop,12000)
    const interrupted=new Promise((_,reject)=>job.signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true}))
    async function print() {
      const module=await load()
      if (!alive() || job.signal.aborted) return
      return module.printPass(snap,front,back,assets,job.signal)
    }
    let paper
    try {
      paper=await Promise.race([print(),interrupted])
    } catch {
      if (alive()) fallback('这次没印出票，可以带走完整的客厅链接。')
      return
    } finally {
      clearTimeout(deadline)
      signal.removeEventListener('abort',stop)
    }
    if (!alive()) return
    if (!paper.mark) return fallback('片单太长，一个二维码装不下。可以复制完整链接。')
    const {mark,bill}=paper
    const poster=document.createElement('div')
    poster.className='pass-print'
    const stamp=document.createElement('button')
    stamp.type='button'
    stamp.dataset.stampPass=''
    stamp.setAttribute('aria-label','在画上盖爪印，按方向键挪动，回车盖章')
    const code=document.createElement('button')
    code.type='button'
    code.dataset.zoomPass=''
    code.setAttribute('aria-label','放大二维码，查看整张片单')
    const list=document.createElement('ol')
    list.className='pass-list'
    list.setAttribute('aria-label','放映顺序')
    list.tabIndex=0
    for(const {title,kind} of bill.list) {
      const item=document.createElement('li')
      item.textContent=title+' · '+kind
      list.append(item)
    }
    const reverse=document.createElement('div')
    reverse.className='pass-reverse'
    reverse.append(back,list)
    front.setAttribute('aria-label','蛋白的游戏快乐屋，'+bill.sky+'，'+bill.place+'，'+bill.list[0].title+'等 '+bill.list.length+' 项')
    back.setAttribute('aria-label','扫码进这个客厅')
    poster.append(front,stamp,code)
    body.replaceChildren(poster,reverse)
    save.disabled=turn.disabled=false
    const animate=(element,frames,ms)=>{
      if (active() && element.animate) element.animate(frames,{duration:ms,easing:'cubic-bezier(.17,.79,.3,1)'})
    }
    let point=mark(583,193),drag=null,frame=0
    function discardFrame() {
      cancelAnimationFrame(frame)
      frame=0
    }
    signal.addEventListener('abort',discardFrame,{once:true})
    function cancel() {
      if (!drag) return
      discardFrame()
      point=mark(...drag.start)
      drag=null
    }
    function side(flipped,initial=false) {
      cancel()
      sheet.dataset.side=flipped?'back':'front'
      reverse.hidden=!flipped
      poster.hidden=flipped
      turn.textContent=flipped?'翻回票面':'翻面看码'
      turn.setAttribute('aria-pressed',String(flipped))
      hint(flipped?'扫码进客厅，沿用自己的动画和声音设置':'点画面盖爪印，拖动可以换位置')
      if (initial) {
        animate(poster,[{transform:'translateY(-9%) rotate(-3deg)',opacity:0},{transform:'translateY(1.2%) rotate(.6deg)',offset:.72},{transform:'none',opacity:1}],440)
        cue('sheet',.17,.15)
      } else {
        turn.focus({preventScroll:true})
        animate(body,[{transform:'perspective(900px) rotateY(-62deg)'},{transform:'none'}],290)
        cue('sheet',.22,.07,0,1.18)
      }
    }
    side(false,true)
    on(turn,'click',()=>side(reverse.hidden))
    on(code,'click',()=>side(true))
    on(back,'click',()=>side(false))
    function press() {
      cue('stamp',.28,(point[0]-600)/1150)
      animate(poster,[{transform:'scale(.98)'},{transform:'scale(1.006)',offset:.55},{transform:'none'}],218)
    }
    function position(e) {
      const r=front.getBoundingClientRect()
      return mark(1200*(e.clientX-r.left)/r.width,1560*(e.clientY-r.top)/r.height)
    }
    on(stamp,'pointerdown',e=>{
      if (!e.isPrimary || e.button!==0 || drag) return
      drag={id:e.pointerId,start:point}
      stamp.setPointerCapture(e.pointerId)
      point=position(e)
    })
    on(stamp,'pointermove',e=>{
      if (drag?.id!==e.pointerId) return
      drag.last=e
      if (!frame) frame=requestAnimationFrame(()=>{
        frame=0
        if (drag && alive()) point=position(drag.last)
      })
    })
    on(stamp,'pointerup',e=>{
      if (drag?.id!==e.pointerId) return
      discardFrame()
      point=position(e)
      drag=null
      press()
    })
    for(const event of ['pointercancel','lostpointercapture']) on(stamp,event,e=>{
      if (drag?.id===e.pointerId) cancel()
    })
    on(window,'blur',cancel)
    on(stamp,'click',e=>{if (!e.detail) press()})
    on(stamp,'keydown',e=>{
      if (e.altKey||e.ctrlKey||e.metaKey || drag || !reverse.hidden) return
      const shift={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
      if (!shift) return
      e.preventDefault()
      stamp.focus({preventScroll:true})
      const step=e.shiftKey?10:42
      point=mark(point[0]+step*shift[0],point[1]+step*shift[1])
      if (!e.repeat) cue('key',.11)
    })
    on(save,'click',()=>{
      if (drag) return
      try {
        const link=document.createElement('a')
        link.download='蛋白的放映票·'+bill.sky+'.png'
        link.href=front.toDataURL('image/png')
        if (!link.href.startsWith('data:image/png')) throw Error('print')
        link.click()
        cue('rollers',.17,.24,0,1.3)
        note.textContent='已生成 1200 × 1560 放映票'
      } catch {note.textContent='保存失败，可以翻面扫码'}
    })
  }
  return sheet
}
