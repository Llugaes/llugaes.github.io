import { brush } from './paint.js'

// The part of the attic revealed by moving ears, whiskers and tail.
// Painted once per lighting setup. Both poses share the same window frame.
export function seat(portrait, night) {
  const board = document.createElement('canvas')
  board.width = 980
  board.height = 880
  const ctx = board.getContext('2d')
  const { tone, grad, draw, oval, at } = brush(ctx, night)
  const lit = tone('#ffc365', '#b4eaff')
  const shade = tone('#1f1e41', '#0c1342')
  const wall = tone('#432834', '#101431')
  const stripe = tone('#733d36', '#353564')
  const frame = tone('#291e34', '#070d2e')
  ctx.fillStyle = grad(
    170,
    61,
    270,
    434,
    tone('#27477d', '#102460'),
    tone('#213661', '#061749'),
    tone('#21365c', '#071442')
  )
  ctx.fillRect(0, 0, 980, 880)
  // Distant hills, village lights and the near line of firs.
  draw(
    'M-12 261 L260 115 L404 93 L520 28 L510 166 L98 402 H0Z',
    grad(259, 58, 294, 416, tone('#1e3665', '#0a1e56'), tone('#1f3260', '#091748'))
  )
  for (let i = 0; i < 26; i++) {
    const x = 64 + i * 18,
      y = (portrait ? 211 : 233) - 0.22 * x + 9 * Math.sin(i * 1.77)
    if (i % 4 === 2) continue
    draw(new Path2D('M' + x + ' ' + y + 'l8 -9 h17 l8 10 v17 h-33Z'), tone('#3e4473', '#182562'), shade, 1)
    ctx.fillStyle = i % 3 ? '#fbb77b' : '#ffd998'
    ctx.fillRect(x + 4, y + 6, 3, 6)
    if (i % 2) ctx.fillRect(x + 11, y + 6, 4, 6)
  }
  for (let i = 0; i < 24; i++) {
    const x = 54 + i * 8.5
    const y = 119 + 35 * Math.sin(i * 2.72) + 45 * Math.sin(i * 0.19) - 0.03 * x
    if (i % 3 === 0) oval(x, y, 2.1, 2.3, tone('#f6c77e', '#c39ba6'))
  }
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 32; i++) {
      const x = i * 17 + Math.sin(i * 8 + row) * 9
      const y = 300 + row * 43 - (x - 0.17 * x) * 0.41 + Math.sin(4.124 * i + row) * 9
      oval(x, y, 17, 14, grad(x, y - 12, x, y + 12, tone('#273e68', '#102052'), tone('#21345a', '#0a1947')))
    }
  draw('M-8 396 L235 380', null, tone('#283452', '#131e4d'), 7)
  draw('M-8 391 L235 374', null, tone('#38466e', '#172e6d'), 2)
  const pane = portrait ? 316 : 268
  ctx.fillStyle = grad(pane, 0, pane + 68, 0, frame, stripe, tone('#4a2f39', '#1f2e73'), frame)
  ctx.fillRect(pane, -5, 67, 479)
  for (const [x, width, color] of [
    [1, 3, shade],
    [6, 2, lit],
    [16, 4, frame],
    [23, 1, lit],
    [55, 5, frame],
    [63, 3, shade],
  ]) {
    ctx.fillStyle = color
    ctx.fillRect(pane + x, 0, width, 439)
  }
  const right = portrait ? 532 : 477
  const ledge = portrait ? 215 : 249
  at(right, ledge + (portrait ? 2 : 10), -0.008, 1, 1, () => {
    ctx.fillStyle = grad(0, -25, 135, -25, lit, stripe, tone('#563333', '#313c84'), wall)
    ctx.fillRect(0, -281, 390, 485)
    for (const [x, w, c] of [
      [6, 17, wall],
      [29, 4, stripe],
      [43, 3, shade],
      [71, 6, frame],
      [115, 4, stripe],
      [126, 7, frame],
    ]) {
      ctx.fillStyle = c
      ctx.fillRect(x, -280, w, 452)
    }
    const cases = [
      ['#3e3853', '#1d326a'],
      ['#8e5653', '#425297'],
      ['#e19a7b', '#7f88c0'],
      ['#5f4556', '#233778'],
      ['#b57059', '#4f5694'],
    ]
    for (let y of [-89, 40])
      for (let i = 0; i < 16; i++) {
        const x = 140 + i * 15
        ctx.fillStyle = tone(...cases[(i * 3) % 5])
        ctx.fillRect(x, y - x * 0.072, 13, 78)
        ctx.fillStyle = tone('#fdd5ab', '#a6a7ca')
        ctx.fillRect(x + 4, y + 5 - x * 0.072, 2, 21)
        ctx.fillRect(x + 5, y + 60 - x * 0.072, 3, 4)
      }
    draw(
      'M86 -2 L425 -25 L425 5 L86 32Z',
      grad(148, -5, 150, 26, tone('#ee9059', '#7174a4'), stripe, wall),
      frame,
      3
    )
    draw('M89 -1 L425 -25', null, lit, 4)
  })
  // Seams converge at the weight-bearing part of the cushion.
  draw(
    'M-70 587 C143 362 468 296 740 289 Q960 292 996 532 L1020 932 H-40Z',
    grad(600, 301, 510, 855, tone('#222957', '#13276a'), tone('#151d45', '#0d1953'), tone('#191f47', '#091141')),
    tone('#ed9969', '#82a8ff'),
    8
  )
  draw('M47 484 Q181 380 326 348 Q170 397 101 484 L145 462 L108 504Z', tone('#583652', '#19367f'))
  draw('M28 503 Q132 382 431 323 L388 343 Q204 353 132 444 L146 420 Q96 438 28 503Z', lit)
  draw('M-30 604 Q56 435 203 625 Q71 565 -30 604 M67 680 Q123 562 355 705 L288 799Z', tone('#0b1131', '#030d36'))
  draw(
    'M-38 661 Q185 564 408 792 L558 876 H-31Z',
    grad(243, 649, 210, 775, tone('#2c2d5c', '#1c357c'), tone('#181e46', '#0d1a50'))
  )
  draw('M7 678 Q119 593 227 676 Q97 653 30 703Z', tone('#ded1df22', '#6671a3'))
  draw(
    'M335 881 Q486 600 993 531 L995 890Z',
    grad(623, 687, 684, 822, tone('#222957', '#142361'), tone('#161e40', '#0c1549')),
    tone('#0c102d', '#060e33'),
    5
  )
  draw('M591 343 Q736 263 827 319 L768 321 L800 324 Q690 327 664 419Z', tone('#323465', '#1d3277'))
  draw('M730 455 Q797 294 967 351 Q830 312 810 552 L737 703Z', tone('#11183a', '#071644'))
  const mask = document.createElement('canvas')
  mask.width = 980
  mask.height = 880
  const a = mask.getContext('2d')
  const silhouette = night
    ? 'M123 446 Q124 381 178 319 C175 233 207 123 239 132 Q269 129 365 219 Q423 215 489 235 C565 166 715 169 705 225 Q733 284 673 397 L736 393 L709 667 L445 685 L110 637Z'
    : 'M140 336 Q145 270 264 207 C276 165 356 20 395 30 Q434 28 491 186 Q565 200 596 225 Q799 156 783 223 Q786 287 729 407 L723 610 L155 622Z'
  const shadow = new Path2D(
    silhouette +
      ' M199 477 L609 410 Q740 357 865 469 C979 603 925 797 653 823 Q479 838 430 797 L398 762 L238 699 L95 701 Q54 697 45 657 Q13 518 199 477Z'
  )
  // One soft edge around the new scenery avoids a hard seam on the old cushion.
  a.shadowBlur = 22
  a.shadowColor = 'black'
  a.fill(shadow)
  a.lineWidth = 20
  a.stroke(shadow)
  a.shadowBlur = 9
  a.lineWidth = 20
  const hairs = night
    ? 'M58 455 Q145 465 207 515 M38 505 Q119 486 240 523 M64 548 Q116 519 182 527'
    : 'M69 305 Q155 319 232 391 M29 373 Q122 347 219 402 M40 440 Q110 395 210 406'
  a.stroke(new Path2D(hairs))
  if (portrait)
    a.stroke(
      new Path2D(
        night
          ? 'M72 445 Q142 459 207 515 M54 502 Q120 483 199 526 M66 543 L185 506'
          : 'M75 285 Q156 289 232 390 M52 347 Q126 327 190 369 M59 406 Q129 369 197 393'
      )
    )
  ctx.globalCompositeOperation = 'destination-in'
  ctx.filter = 'blur(5px)'
  ctx.drawImage(mask, 0, 0)
  return board
}
