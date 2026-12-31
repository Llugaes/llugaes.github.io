import qrcode from '../assets/art-study/vendor/qrcode-2.0.4.mjs'

// A screening pass is a snapshot. The next programme can start before the
// paper, fonts or QR encoder arrive. Never read the live queue while printing.
export function playbill(href, programme) {
  const params = new URL(href).searchParams
  const bay = params.get('bay')
  const sky = {day:'晴天',night:'月夜','day-rain':'雨天','night-rain':'雨夜'}[bay] || '随客厅'
  const place = params.get('screen') !== 'down' ? '客厅电视' : params.get('slide') ? '投影相册' : '窗前投影'
  const ids = [params.get('play'), ...(params.get('next') || '').split('.')].filter(Boolean)
  const list = ids.map(programme)
  if (!list.length || list.some(row=>!row?.title)) throw Error('programme')
  return { href, sky, place, list, hold:params.get('hold')==='1', night:!!bay?.startsWith('night'), rain:!!bay?.endsWith('-rain') }
}

export function makeCode(href) {
  // Byte mode at medium correction tops out at 2331 ASCII bytes. Large
  // collections must use a complete plain link, never a shortened programme.
  if (href.length > 2331) return null
  try {
    const qr = qrcode(0,'M')
    qr.addData(href)
    qr.make()
    return qr
  } catch {return null}
}

function blocks(c,qr,x,y,size) {
  const n = qr.getModuleCount()
  const unit = Math.floor(size / (n+8))
  const start = Math.floor((size - n*unit) / 2)
  c.fillStyle = '#fffaf0'
  c.fillRect(x,y,size,size)
  c.fillStyle = '#101d36'
  for(let j=0;j<n;j++) for(let i=0;i<n;i++)
    if (qr.isDark(j,i)) c.fillRect(x+start+i*unit,y+start+j*unit,unit,unit)
}

export function fitLine(str,max,width) {
  if (width(str)<=max) return str
  const letters = Array.from(str)
  while (letters.length && width(letters.join('') + '…')>max) letters.pop()
  return letters.join('').trimEnd()+'…'
}

export function pawPoint(x,y) {
  return [Math.max(88,Math.min(1112,Math.round(x))), Math.max(88,Math.min(478,Math.round(y)))]
}

const ink = '#192c49', vermilion = '#ae3b28', blue = '#435a74'
const body = '"Microsoft YaHei","PingFang SC",sans-serif'
const serif = 'LoftSignature,Georgia,serif'
const brush = 'LoftBrush,"KaiTi",'+body

function type(c,text,x,y,font,color,width,align='left') {
  c.font=font
  c.fillStyle=color
  c.textAlign=align
  c.fillText(fitLine(text,width,s=>c.measureText(s).width),x,y)
}
function line(c,x,y,x2,y2,color,width) {
  c.beginPath()
  c.moveTo(x,y)
  c.lineTo(x2,y2)
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}
function oval(c,x,y,w,h,angle,color) {
  c.beginPath()
  c.ellipse(x,y,w,h,angle,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
}
function star(c,x,y,size) {
  c.save()
  c.translate(x,y)
  c.scale(size/10,size/10)
  c.fillStyle='#ffdc96'
  c.fill(new Path2D('M0 -11 Q1 -1 10 0 Q1 1 0 11 Q-1 1 -10 0 Q-1 -1 0 -11Z'))
  c.restore()
}
function poster(c,bill,{scene,cat}) {
  const {night,rain}=bill
  c.save()
  c.beginPath()
  c.rect(0,0,1200,566)
  c.clip()
  const sky=c.createLinearGradient(0,0,0,566)
  sky.addColorStop(0,night?'#0b1941':'#497eae')
  sky.addColorStop(1,night?'#2663af':'#ffdb9d')
  c.fillStyle=sky
  c.fillRect(0,0,1200,566)
  if (scene) c.drawImage(scene,605,100,1040,565,0,0,1200,652)
  if (rain) {
    c.fillStyle='#32486a60'
    c.fillRect(0,0,1200,566)
    for(let i=0;i<107;i++) {
      const x=(461*i)%1240, y=(i*173)%651 - 53
      line(c,x,y,x-7-i%7,y+18+i%31,'#d9edff53',1.5+i%2)
    }
  }
  const shade=c.createLinearGradient(0,0,940,0)
  shade.addColorStop(0,'#08112df5')
  shade.addColorStop(.49,'#0b1b3cc2')
  shade.addColorStop(1,'#14244300')
  c.fillStyle=shade
  c.fillRect(0,0,1200,566)
  type(c,'Llugaes',67,101,'650 54px '+serif,'#ffe6b0',270)
  star(c,323,83,15)
  type(c,'B A Y    C I N E M A',364,93,'600 25px '+serif,'#fff1d8',382)
  type(c,'蛋白的',65,258,'500 109px '+brush,'#ffda90',426)
  star(c,424,179,20)
  type(c,'游戏快乐屋',58,398,'500 128px '+brush,'#fff8e6',678)
  const narrow=night?'#fbd799':'#ffd691'
  line(c,74,470,114,470,narrow,4)
  type(c,bill.sky+'  /  '+bill.place,143,486,'600 42px '+body,narrow,555)
  if (cat) {
    c.shadowColor='#07122a9c'
    c.shadowBlur=23
    c.shadowOffsetY=8
    c.drawImage(cat,672,22,494,540)
  }
  c.restore()
  line(c,0,566,1200,566,'#efb566',10)
}
function paper(c,bill,art,qr) {
  c.fillStyle='#fff4d9'
  c.fillRect(0,0,1200,1560)
  poster(c,bill,art)
  c.fillStyle=vermilion
  c.fillRect(68,622,254,67)
  type(c,'海湾放映票',195,671,'700 39px '+body,'#fff3d6',232,'center')
  const total=bill.list.length
  const unit=bill.list.some(film=>film.kind==='游戏盒')?'盒':'场'
  const summary=(bill.hold?'暂停接播    /    ':'')+(total>3?'前 3 '+unit+'   ·   ':'')+'共 '+total+' '+unit
  type(c,summary,1130,669,'600 38px '+body,blue,735,'right')
  line(c,69,726,1131,726,'#94724c',2)
  const count=Math.min(3,total)
  const height=282/count
  bill.list.slice(0,3).forEach((film,i)=>{
    const center=735+(i+.5)*height
    type(c,'0'+(i+1),67,center+17,'600 45px '+serif,vermilion,80)
    type(c,film.title,173,center+(count===1?25:17),'650 '+(count===1?68:49)+'px '+body,ink,775)
    type(c,film.kind,1130,center+14,'550 35px '+body,blue,166,'right')
    if (i) line(c,72,center-height/2,1130,center-height/2,'#cfbfa1',2)
  })
  c.setLineDash([17,13])
  line(c,52,1036,1148,1036,'#ab8159',3)
  c.setLineDash([])
  type(c,'扫码进客厅',65,1225,'500 96px '+brush,ink,620)
  type(c,'轻点客厅，听听这一场',73,1310,'550 42px '+body,blue,560)
  line(c,73,1377,616,1377,'#ba946a',2)
  type(c,'微信搜「蛋白单机日历」',71,1457,'600 39px '+body,vermilion,590)
  type(c,'llugaes.github.io',73,1516,'600 35px '+serif,blue,544)
  blocks(c,qr,670,1068,464)
  c.save()
  c.globalCompositeOperation='destination-out'
  for (const x of [0,1200]) oval(c,x,1036,32,32,0,'#000')
  c.restore()
}

// A real die impression. Keep its translucent rim and toes separate from
// the QR quiet zone, even if a finger travels below the edge of the sheet.
function seal(c,point) {
  c.save()
  c.translate(...point)
  c.scale(.86,.86)
  c.rotate(-.28)
  const color='#c4492e'
  c.shadowColor='#0914344d'
  c.shadowBlur=9
  c.shadowOffsetY=4
  oval(c,0,0,82,82,0,'#ffefd0')
  c.shadowColor='transparent'
  c.lineWidth=5
  c.strokeStyle=color
  c.stroke()
  oval(c,0,0,70,70,0,color)
  const light='#fff3d7'
  for(const [x,y,w,h,a] of [[-42,-8,10,15,-.48],[-17,-32,12,17,-.17],[14,-33,12,17,.17],[40,-11,10,15,.44]]) oval(c,x,y,w,h,a,light)
  c.fillStyle=light
  c.fill(new Path2D('M-31 18C-12 -13 8 -17 30 16C49 45 21 50 6 43Q0 40 -10 44C-32 50 -45 39 -31 18Z'))
  c.restore()
}
async function asset(src,signal) {
  const image=new Image()
  const cancel=()=>image.removeAttribute('src')
  signal?.addEventListener('abort',cancel,{once:true})
  image.src=src
  try {await image.decode();return image} catch {return null}
  finally {signal?.removeEventListener('abort',cancel)}
}

export async function printPass(snapshot,canvas,big,assets,signal) {
  const bill=playbill(snapshot.href,id=>snapshot.items.get(id))
  const qr=makeCode(bill.href)
  if (!qr) return {bill}
  const [scene,cat]=await Promise.all([
    asset(bill.night?assets.night:assets.day,signal),asset(assets.cat,signal),
    ...['600 54px LoftSignature','500 109px LoftBrush'].map(font=>document.fonts.load(font).catch(()=>{}))
  ])
  if (signal?.aborted || !cat) throw Error('incomplete ticket')
  const base=document.createElement('canvas')
  base.width=canvas.width=1200
  base.height=canvas.height=1560
  const ctx=canvas.getContext('2d')
  paper(base.getContext('2d'),bill,{scene,cat},qr)
  big.width=big.height=(qr.getModuleCount()+8)*7
  blocks(big.getContext('2d'),qr,0,0,big.width)
  let prev
  function mark(x,y) {
    const point=pawPoint(x,y)
    if (!prev) ctx.drawImage(base,0,0)
    else {
      if (point[0]===prev[0] && point[1]===prev[1]) return prev
      const [u,v]=prev
      ctx.drawImage(base,u-112,v-112,224,224,u-112,v-112,224,224)
    }
    seal(ctx,point)
    prev=point
    return point
  }
  return {bill,mark}
}
