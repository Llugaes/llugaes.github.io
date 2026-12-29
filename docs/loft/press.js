import qrcode from '../assets/art-study/vendor/qrcode-2.0.4.mjs'

const navy = '#1b3650'
const red = '#b84436'
const blue = '#326285'
const cream = '#fff7e4'
const body = '"Microsoft YaHei","PingFang SC",sans-serif'
const brush = 'LoftBrush,' + body
const serif = 'LoftSignature, Georgia, serif'
const tones = [
  ['#85d9de','#ffcf7a','#ffd99f','#467795','#245573'],
  ['#14284d','#4465a4','#fff4ad','#25396b','#17264b'],
  ['#4b6883','#a4cbd2','#d6ede7','#458188','#2d5566']
]

function path(c,d,color,stroke=0) {
  if (stroke) {
    c.lineWidth = stroke
    c.strokeStyle = color
    c.stroke(new Path2D(d))
  } else {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
}
function circle(c,x,y,r,color,stroke=0) {
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  if (stroke) {
    c.strokeStyle = color
    c.lineWidth = stroke
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function type(c,text,x,y,font,color,width,align='left') {
  c.font = font
  c.textAlign = align
  c.fillStyle = color
  c.fillText(text,x,y,width)
}
function waves(c,x,y,w,count,color) {
  c.save()
  c.translate(x,y)
  for (let n=0;n<count;n++) {
    let d='M0 0'
    for (let i=0;i<w;i++) d+='q12 -8 24 0t24 0'
    path(c,d,color,3.4)
    c.translate(0,12)
  }
  c.restore()
}

export async function materials() {
  const cat = new Image()
  cat.src = './loft/bay/danbai-mark.webp'
  await Promise.all([cat.decode(),...['600 52px LoftSignature','500 48px LoftBrush','600 52px LoftDisplay']
    .map(font=>document.fonts.load(font).catch(()=>{}))])
  return cat
}

// Draw at final print resolution. The movable layer includes both the full
// perforated stamp and the cancelling ink, so preview and download coincide.
export function stamp(c,cat,style,left) {
  c.clearRect(0,0,400,320)
  c.save()
  c.translate(left?116:284,160)
  c.lineCap = c.lineJoin = 'round'
  c.save()
  c.rotate(left ? -.085 : .083)
  const [top,bottom,sun,hill,sea] = tones[style]
  const edge = new Path2D()
  edge.rect(-96,-120,192,240)
  for (let y=-112;y<=112;y+=16) for (const x of [-96,96]) {
    edge.moveTo(x+4,y)
    edge.arc(x,y,4,0,Math.PI*2)
  }
  for (let x=-88;x<=88;x+=16) for (const y of [-120,120]) {
    edge.moveTo(x+4,y)
    edge.arc(x,y,4,0,Math.PI*2)
  }
  c.beginPath()
  c.rect(-96,-120,192,240)
  c.clip()
  c.fillStyle = '#fffae8'
  c.fill(edge,'evenodd')
  c.strokeStyle = sea
  c.lineWidth = 1.9
  c.strokeRect(-87,-111,174,222)
  const sky = c.createLinearGradient(0,-107,0,54)
  sky.addColorStop(0,top)
  sky.addColorStop(1,bottom)
  c.fillStyle = sky
  c.fillRect(-83,-107,166,214)
  if (style===0) {
    circle(c,-46,-69,21,'#fff5cb')
    path(c,'M2 -72q7 -4 14 4q3 -10 13 -10M39 -86q5 -3 9 2q4 -7 10 -6',sea,2.6)
  } else if (style===1) {
    path(c,'M-36 -92a21 21 0 1 0 15 31q-26 2 -15 -31',sun)
    for (const [x,y] of [[6,-76],[39,-85],[62,-54],[-10,-90]]) {
      path(c,'M'+x+' '+y+'l2 6 5 2 -5 2 -2 7 -2 -7 -6 -2 6 -2Z',sun)
    }
  } else {
    path(c,'M-68 -73q-4 -10 10 -11c4 -15 24 -14 27 -4q14 -4 17 8q7 10 -5 10H-62Z',sun)
    for (let i=0;i<8;i++) path(c,'M'+(i*18-55)+' '+(-62-((i*5)%4)*9)+'l-6 11',sun,2.2)
  }
  path(c,'M-83 18V-11L-52 -35 -30 -18 23 -11 62 -41 83 -29V18Z',hill)
  path(c,'M-83 4L-51 -5 2 6 57 -10 83 1V107H-83Z',sea)
  c.drawImage(cat,-76,-57,152,125.6)
  type(c,'D A N B A I',0,95,'bold 23px '+serif,cream,149,'center')
  c.restore()

  const side = left ? 1 : -1
  c.translate(116*side,46)
  c.rotate(left ? .13 : -.19)
  c.shadowColor = '#fff7dede'
  c.shadowBlur = 2
  c.globalAlpha = .94
  const ink = '#bb3b2a'
  waves(c,left?63:-159,-9,2,3,ink)
  circle(c,0,0,58,ink,4.5)
  circle(c,0,0,50,ink,1.9)
  path(c,'M-45 -14H45M-45 14H45',ink,2.4)
  type(c,'海  湾',0,-22,'bold 20px '+body,ink,60,'center')
  type(c,'P O S T',0,8,'bold 21px '+serif,ink,84,'center')
  path(c,'M-10 34Q0 17 10 34Q16 47 0 41Q-16 47 -10 34',ink)
  for (const [x,y] of [[-17,29],[-7,23],[7,23],[17,29]]) circle(c,x,y,4.2,ink)
  c.restore()
}

function vessel(c,x,y) {
  c.save()
  c.translate(x,y)
  c.lineCap = c.lineJoin = 'round'
  circle(c,4,-9,47,'#efd8a6')
  path(c,'M-30 -12V-26H13L24 -12M-35 -28H18M-10 -28V-52',navy,4)
  path(c,'M-9 -52L18 -46L-9 -39Z',red)
  path(c,'M-52 -11Q6 -6 53 -16L36 2H-40Z',navy)
  for (let j=0;j<4;j++) circle(c,-21+j*10,-19,2.8,blue)
  waves(c,-72,9,3,2,blue)
  path(c,'M-64 -33q6 -4 11 3q4 -9 11 -8M41 -45q6 -3 11 4q3 -9 12 -7',blue,2.5)
  c.restore()
}

export function printFront(c,photo,picture) {
  c.save()
  c.fillStyle = '#fff8e8'
  c.fillRect(0,0,1800,1260)
  c.strokeStyle = '#a676493f'
  c.lineWidth = 2
  c.strokeRect(35,35,1730,1190)
  // Alternating air-mail stripes, with a plain margin around the picture.
  for (let side=0;side<4;side++) {
    const width = side%2 ? 1260 : 1800
    c.save()
    c.beginPath()
    c.rect(14,10,width-28,13)
    c.clip()
    for (let x=0;x<width;x+=60) {
      path(c,'M'+x+' 25l15 -17h34l-15 17Z',x%120===0?red:blue)
    }
    c.restore()
    c.translate(width,0)
    c.rotate(Math.PI/2)
  }
  c.imageSmoothingQuality = 'high'
  c.drawImage(photo,60,60,1680,945)
  c.strokeStyle = '#45283333'
  c.strokeRect(60,60,1680,945)
  const title = picture.title || picture.film.title
  const line = picture.token ? '实录定格    '+picture.stamp : picture.date.replaceAll('-',' . ')
  type(c,'LLUGAES   /   GAME POSTCARD',67,1060,'600 26px '+serif,red,480)
  type(c,title,63,1135,'600 60px LoftDisplay,'+body,navy,820)
  type(c,line,67,1191,'500 31px '+body,blue,600)
  vessel(c,993,1133)
  path(c,'M1100 1044V1196','#cbb797',2)
  type(c,'蛋白的游戏快乐屋',1140,1095,'500 47px '+brush,navy,361)
  type(c,'扫码回到这张明信片',1140,1147,'bold 30px '+body,blue,373)
  type(c,'微信搜「蛋白单机日历」',1140,1193,'500 27px '+body,'#825043',380)
  c.restore()
}

// Quiet zone of at least four modules. No masks, fractional pixels or logo.
export function printCode(c,url) {
  const qr = qrcode(0,'M')
  qr.addData(url)
  qr.make()
  const n = qr.getModuleCount()
  const scale = Math.floor(210/(n+8))
  const start = Math.floor((210-n*scale)/2)
  c.save()
  c.translate(1530,1011)
  c.fillStyle = '#fff8e8'
  c.fillRect(0,0,210,210)
  c.fillStyle = '#102438'
  for (let y=0;y<n;y++) for (let x=0;x<n;x++)
    if (qr.isDark(y,x)) c.fillRect(start+x*scale,start+y*scale,scale,scale)
  c.restore()
}
