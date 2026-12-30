import { reelName } from './pace.js?v=33'

// One mould for both grips. The stick caps move inside the wells, the grip
// tilts around the thumb, and the light in the paw follows the shutter.
function mould() {
  const buttons = ['#ff9072','#74d4dc','#ffda75','#bcafff'].map((tone,i) => {
    const x = [182,197,182,167][i], y = [32,47,62,47][i]
    return '<g transform="translate('+x+' '+y+')"><circle r="6.7" cy="1.1" fill="#090e25"/>' +
      '<circle r="6" fill="url(#rb-stick)"/><circle r="2.6" fill="'+tone+'"/><path d="M-3 -3 L-1 -4" stroke="#fff8"/></g>'
  }).join('')
  return '<svg viewBox="0 0 240 145" aria-hidden="true">' +
    '<defs>' +
      '<linearGradient id="rb-shell" x2=".2" y2="1"><stop stop-color="#fffdf5"/><stop offset=".52" stop-color="#f5ebe4"/><stop offset="1" stop-color="#a9a3be"/></linearGradient>' +
      '<linearGradient id="rb-edge" x2="0" y2="1"><stop stop-color="#afaaca"/><stop offset="1" stop-color="#574e73"/></linearGradient>' +
      '<linearGradient id="rb-shade" x2=".1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#b2c4d8"/></linearGradient>' +
      '<radialGradient id="rb-stick" cx=".4" cy=".28" r=".74"><stop stop-color="#485371"/><stop offset=".68" stop-color="#29304c"/><stop offset="1" stop-color="#12142c"/></radialGradient>' +
      '<path id="rb-grip" d="M120 18 Q95 18 68 13 Q37 8 24 35 C13 57 4 107 10 124 Q16 143 34 131 C49 121 51 95 76 90 Q80 89 88 92 L152 92 Q159 89 164 90 C189 95 191 121 206 131 Q224 143 230 124 C236 107 227 57 216 35 Q203 8 172 13 Q145 18 120 18Z"/>' +
      '<g id="rb-socket"><circle r="21" cy="1" fill="#f7efef"/><circle r="20" fill="#383b59"/><circle r="16" cy="-1" fill="#090e22"/></g>' +
      '<g id="rb-cap"><circle r="15.2" cy="2.6" fill="#080b22"/><circle r="15" fill="url(#rb-stick)" stroke="#57607d" stroke-width=".8"/><circle r="10.7" stroke="#131a33" stroke-width="2" fill="#292d49"/><path d="M-10 -8 Q-4 -15 6 -11" fill="none" stroke="#abb9d1" stroke-width="1.5" stroke-linecap="round"/></g>' +
    '</defs>' +
    '<g fill="url(#rb-stick)" stroke="#0a1630" stroke-width="2"><rect x="36" y="8" width="38" height="18" rx="9" transform="rotate(-12 36 8)"/><rect x="166" y="1" width="38" height="18" rx="9" transform="rotate(12 166 1)"/></g>' +
    '<use href="#rb-grip" y="7" fill="url(#rb-edge)" stroke="#21213c" stroke-width="3"/>' +
    '<use href="#rb-grip" fill="url(#rb-shell)" stroke="#6f6880" stroke-width="1.5"/>' +
    '<path d="M16 81 Q25 8 65 15 M174 15 Q215 7 224 81" fill="none" stroke="#fffef5" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M65 90 Q49 101 40 121 M175 90 Q191 101 200 121" stroke="#787697" stroke-width="1.35" fill="none"/>' +
    '<path d="M72 86 L77 22 Q120 31 163 22 L168 86 L147 98 H93Z" fill="url(#rb-stick)"/>' +
    '<path d="M84 27 Q120 32 156 27 L152 49 Q151 55 145 55 H95 Q89 55 88 49Z" fill="url(#rb-shade)" stroke="#192339"/>' +
    '<g class="paw-light" fill="#263459"><circle cx="114" cy="40" r="1.9"/><circle cx="118" cy="37" r="2"/><circle cx="123" cy="37" r="2"/><circle cx="127" cy="40" r="1.9"/><path d="M115 46 Q120 37 125 46 Q127 50 120 48 Q113 50 115 46"/></g>' +
    '<path d="M53 30 h10 v11 h11 v11 H63 v11 H53 V52 H42 V41 H53Z" stroke="#11162a" stroke-width="3" stroke-linejoin="round" fill="url(#rb-stick)"/>' +
    buttons +
    '<use href="#rb-socket" x="90" y="78"/><use href="#rb-socket" x="150" y="78"/>' +
    '<use href="#rb-cap" x="90" y="74" class="rocker"/><use href="#rb-cap" x="150" y="74" class="rocker right"/>' +
    '<path d="M113 62h14" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>' +
  '</svg>'
}

const stamp = t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0')
export function handset(room,pad) {
  const tray = document.createElement('div')
  tray.className = 'replay-desk'
  tray.hidden = true
  tray.setAttribute('aria-hidden','true')
  tray.innerHTML = '<div class="replay-glass"><div class="replay-frames"></div><div class="replay-clock">' +
    '<b></b><time></time><strong></strong></div><div class="replay-scale"><i></i></div><small></small></div>' +
    '<div class="lifted-pad">'+mould()+'</div>'
  const status = document.createElement('span')
  status.className = 'replay-announcement'
  status.setAttribute('role','status')
  room.append(tray,status)
  const field = tag => tray.querySelector(tag)
  const row = field('.replay-frames')
  const title = field('b'), clock = field('time'), speed = field('strong'), hint = field('small')
  const hand = field('.lifted-pad')
  let step, label, face, wait
  // The film is playable before the separate thumbnail strip arrives. The
  // numbered positions work immediately, including on an interrupted download.
  function contactSheet(channel, points) {
    const sheet = new Image()
    const tiles = points.map((_,i)=>{
      const thumb = document.createElement('i')
      thumb.dataset.number = String(i+1).padStart(2,'0')
      thumb.style.backgroundPosition = 100*i/(points.length-1)+'% 50%'
      thumb.style.backgroundSize = points.length*100+'% 100%'
      row.append(thumb)
      return thumb
    })
    sheet.src = new URL('./replays/'+reelName(channel)+'-beats.webp',import.meta.url)
    sheet.decode().then(()=>{
      if (tiles[0].parentNode!==row || sheet.naturalWidth!==176*points.length || sheet.naturalHeight!==100) return
      for (const thumb of tiles) thumb.style.backgroundImage = 'url("'+sheet.src+'")'
      row.dataset.loaded = ''
    }).catch(()=>{})
  }
  function open(s) {
    clearTimeout(wait)
    const points = s.channel.inputs
    const r = pad.getBoundingClientRect()
    const cx = r.left+r.width/2
    const cy = r.top+r.height/2
    const width = Math.min(460,Math.max(290,innerWidth*.336),innerWidth-18)
    const w = width * .33
    const under = innerHeight-cy>width*.28+48
    const left = Math.max(12,Math.min(innerWidth-width-12,
      !under && innerWidth>width+cx+30 ? cx+20 : cx-width+w*.5))
    const handX = left+width-w*.5
    const top = Math.min(innerHeight-width*.28-10,Math.max(6,cy+(under?32:-width*.085)))
    const handY = top+width*.13
    const from = 'translate('+(cx-handX)+'px,'+(cy-handY)+'px) rotate(-4deg) scale('+Math.min(.52,r.width/w)+')'
    tray.style.cssText = 'left:'+left+'px;top:'+top+'px;width:'+width+'px;--return:'+from
    tray.removeAttribute('data-away')
    row.replaceChildren()
    delete row.dataset.loaded
    row.hidden = !points
    if (points) contactSheet(s.channel, points)
    step = label = face = undefined
    tray.hidden = false
    room.setAttribute('data-grip','')
    hand.getAnimations().forEach(a=>a.cancel())
    hand.animate([{transform:from},{transform:'none'}],{duration:285,easing:'cubic-bezier(.12,.69,.21,1.16)'})
  }
  function draw(s,rate,angle=0) {
    const t = s.mode==='choose' ? s.point : s.film.currentTime
    const points = s.channel.inputs
    const choose = s.mode==='choose'
    const replay = s.mode==='replay'
    const index = s.index
    const action = s.print ? 'print' : s.mode
    if (action!==label || step!==index) {
      label = action
      step = index
      tray.dataset.mode = action
      tray.dataset.beat = points ? index+1 : ''
      const caption = s.print ? '松手制卡' : choose ? '松手重播' : replay ? '回看' : '慢放'
      title.textContent = caption + (points && (choose || replay) ? '  '+(index+1)+'/'+points.length : '')
      const touch = matchMedia('(pointer:coarse)').matches
      hint.textContent = s.print ? '带走这一帧　·　拉回取消' : replay ?
        (points ? (touch ? '上推白手柄做明信片' : '按 M 留下这一帧') : (touch ? '按住手柄慢放' : '按住慢放　·　V')) :
        !points ? '左右拨动　·　每格三秒' :
        s.id==='pad' ? '左右挑招　·　X 做明信片' : s.id==='keys' ? '← → 挑招　·　M 做明信片' : '左右挑招　·　上推做明信片'
      status.textContent = title.textContent + '，' + stamp(t) + '，' + hint.textContent
      for (let i=0;i<row.children.length;i++) {
        const d = i-index, el = row.children[i]
        el.style.setProperty('--offset',d)
        el.style.setProperty('--tilt',Math.min(2,Math.max(-2,d)))
        el.toggleAttribute('data-now',d===0)
      }
    }
    const key = Math.floor(t*30)+'/'+angle+'/'+Math.round(rate*100)
    if (face===key) return
    face = key
    clock.textContent = stamp(t)
    speed.textContent = choose ? 'Ⅱ' : rate.toFixed(2)+'×'
    tray.style.setProperty('--bend',angle)
    tray.style.setProperty('--progress',Math.min(1,t/s.film.duration))
    tray.style.setProperty('--squeeze',1-rate)
  }
  function close(immediate) {
    room.removeAttribute('data-grip')
    status.textContent=''
    tray.setAttribute('data-away','')
    if (immediate) tray.hidden = true
    else wait = setTimeout(()=>{tray.hidden=true},265)
  }
  function press() {
    hand.animate([{translate:'0'},{translate:'0 3px',offset:.15},{translate:'0 -1px',offset:.52},{translate:'0'}],{duration:195})
    field('.paw-light').animate([{fill:'#fff'},{fill:'#47c8cf'},{fill:'#263459'}],{duration:400})
    field('.rocker.right').animate([{translate:'0'},{translate:'0 4px',offset:.21},{translate:'0'}],{duration:170})
  }
  return { open,draw,close,press }
}
