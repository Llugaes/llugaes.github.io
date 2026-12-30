import { readStill } from './stills.js?v=34'
import { photographs } from './filmstrip.js?v=31'

// A postcard carries only a public catalogue photo or a frame number from
// one of the five local recordings. Never accept URLs, captions or markup.
export const address = picture => picture?.token
  ? picture.film.gameId + '-at-' + picture.token : picture?.id
export const photos = games => photographs(games).filter(p=>/^steam-\d{1,20}$/.test(p.id))
export const wrap = (i,n) => n ? ((i % n) + n) % n : 0

// The stamp can move anywhere in the image, without touching the QR or title.
// Integer coordinates are in pixels of the final printed card, not the viewport.
const clamp = (x,a,b) => Math.max(a,Math.min(b,Math.round(x)))
export function seal(style=0,x=1586,y=221) {
  return { style:wrap(style,3), x:clamp(x,208,1592), y:clamp(y,215,850) }
}
export function mailLink(picture, ink) {
  return '#post='+address(picture)+(ink ? '-ink-'+ink.style+'-'+ink.x+'-'+ink.y : '')
}
export function readMail(id, style=0) {
  const parts = /^(steam-\d{1,20})(?:-at-([a-z]+-\d{1,5}))?(?:-ink-([012])-(\d{3,4})-(\d{3}))?$/.exec(id)
  if (!parts) return
  const [,key,token,n,x,y] = parts
  const still = token && readStill(key,token)
  if (token && !still) return
  const ink = n ? seal(+n,+x,+y) : seal(style)
  if (n && (String(ink.x)!==x || String(ink.y)!==y)) return
  return { key, still, ink }
}

// navigate renders synchronously. Keep a just-caught frame only for that
// handoff. Navigation history and shared links contain no pixel data.
let handoff
export function sendPrint(open, picture, source) {
  handoff = picture.token && picture.url ? picture : null
  try { open(mailLink(picture),source) } finally { handoff = null }
}
export function freshPrint(still) {
  return still && handoff && address(handoff)===address(still) ? handoff : null
}

// One shared clock places the hull, its reflection and its hit area. Holding
// the ferry pauses only its crossing. The sea and the rest of the house run.
export function sailing() {
  let epoch=0, pause, berth
  return function sail(t,plan,hold=false,dock=false) {
    if (pause!=null && !hold && !dock) {
      epoch += t-pause
      pause = berth = null
    }
    const time = (pause ?? t) - epoch
    const phase = ((time+4.25)%28)/23
    if (hold || dock) {
      pause ??= t
      if (dock) berth = .48
      else if (phase<.07 || phase>.93) berth ??= .48
      if (berth!=null) epoch=pause+4.25-23*berth
    }
    const pos = berth ?? phase
    const [left,y,width] = plan.boat
    return {x:left+pos*width,y:y+3*pos+.8*Math.sin(t*3.35),pos,visible:pos>=.07 && pos<=.93}
  }
}
