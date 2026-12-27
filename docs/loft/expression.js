import { mix, ease } from './paint.js'

// Head space is twice the size of the landscape drawing. The irises slide
// behind a pair of lids. The near ear pivots a little before the far ear.
function eye(b, m, near) {
  const { oval, cut, grad, glow, draw, alpha, at, tone } = b
  const { lid, down, eyes, time, pleased } = m
  const blue = tone('#221216', '#10102a')
  const x = near ? 528 : 322
  const y = near ? 414 : 410
  const h = 1 - lid
  const width = near ? 65 : 52
  const yTop = mix(-62, 12 * down - 21 * (1 - down), lid)
  const yLow = mix(67, 12 * down - 21 * (1 - down), lid)
  at(x, y, near ? 0.042 : -0.015, 1, 1, () => {
    const opening = new Path2D()
    const inside = near ? -width : width,
      outside = -inside
    const hinge = 16 - 8 * lid,
      edge = mix(near ? -5 : 3, 3, lid)
    opening.moveTo(inside, hinge)
    opening.bezierCurveTo(inside * 0.93, yTop, outside * 0.67, yTop - 19 * h, outside, edge)
    opening.bezierCurveTo(outside * 0.91, yLow, inside * 0.43, yLow, inside, hinge)
    if (h > 0.025) {
      draw(
        opening,
        grad(
          0,
          -47,
          0,
          43,
          tone('#a06c68', '#695a7b'),
          tone('#f3d6c0', '#aca6cb'),
          tone('#fff2d8', '#dfdafa')
        ),
        blue,
        2.7
      )
      cut(opening, () => {
        const cx = (near ? -5 : 1) + eyes[0] * 12
        const cy = 5 + eyes[1] * 8
        const r = near ? 45 : 37
        oval(
          cx,
          cy,
          r,
          50,
          grad(0, -47, 0, 55, '#110f15', '#482512', [0.69, '#cd6412'], '#ffc239'),
          '#130d12',
          4
        )
        oval(cx, cy - 5, r * 0.77, 40, grad(0, -39, 0, 38, '#0a0a12', '#15101a', '#422638'), '#201019', 2.1)
        cut(oval(cx, cy, r - 1, 48), () => {
          draw('M-53 12 Q-5 39 54 2 L45 0 Q12 16 -52 10Z', '#f7ab6330')
          oval(cx + 8, cy + 17, 21, 13, '#79455652')
          oval(cx - 11, cy + 21, 2.9, 5.5, '#fff0d4a3', null, 0, -0.34)
          oval(cx + 23, cy + 4, 12, 9, '#ffe5b636', null, 0, 0.24)
          oval(cx + (near ? -20 : -18), cy - 20, near ? 7.5 : 5.2, near ? 11 : 7.5, '#fff3ba', null, 0, 0.51)
          oval(cx + (near ? -17 : -17), cy - 23, 3.8, 4.5, '#fffbe5')
          oval(cx + 3, cy + 39, 11, 2.7, '#ffcf56aa')
          if (!near) {
            const shine = 0.95 + 0.12 * Math.sin(time * 2.83) + 0.62 * m.leap + m.screen * 0.39
            at(cx + 19, cy + 2, 0, shine, shine, () => {
              oval(0, 0, 23, 23, glow(0, 0, 23, '#fffbee', '#ffac20a0', '#ff8f1100'))
              draw('M0 -16 Q3 -3 14 0 Q3 2 0 18 Q-3 2 -14 0 Q-3 -2 0 -16', '#fff5bf')
            })
          }
        })
        draw('M-67 -65 H68 V-3 Q3 -43 -67 -10Z', '#100b1d3a')
      })
    }
    const line = new Path2D()
    line.moveTo(inside, hinge + 2)
    line.bezierCurveTo(
      inside * 0.97,
      yTop - 8,
      outside * 0.68,
      yTop - 19 * h - 10,
      outside + (near ? 5 : -4),
      edge + 1
    )
    line.bezierCurveTo(outside * 0.61, yTop - 19 * h + 10, inside * 0.84, yTop + 10, inside, hinge + 6)
    draw(line, blue, blue, 2.1)
    if (lid > 0.6)
      alpha(ease(0.6, 1, lid) * down, () => {
        const sign = near ? 1 : -1
        at(0, 0, 0, sign, 1, () => {
          draw('M31 5 Q56 6 68 -7 Q65 2 59 4 L69 1 Q61 11 31 11 Z', blue)
          draw('M-62 1 Q-60 -6 -40 -5 Q-54 -4 -62 1', tone('#b99596', '#827ea0'))
        })
      })
    alpha(0.22 + 0.36 * pleased, () =>
      at(2, 57 - 16 * lid, 0, 1, 0.49, () => oval(0, 0, 72, 72, glow(0, 0, 72, '#ff817c99', '#ff8a8500')))
    )
  })
}

function ears(b, m, base, rim, ink) {
  const { draw, grad, cut, at, tone, ctx } = b
  const inside = grad(296, 135, 353, 268, tone('#ffbbb0', '#e39cc3'), tone('#f78b7a', '#c66b9b'))
  const fold = tone('#9e4643', '#79385e')
  at(358, 279, -0.16 * m.twitchL - 0.083 * m.down - 0.045 * m.nuzzle, 1, 1, () => {
    ctx.translate(-358, -279)
    const back = draw(
      'M276 331 C268 259 286 150 312 112 Q324 93 347 111 Q385 134 464 211 L416 292 Z',
      base,
      ink,
      8
    )
    cut(back, () => {
      draw(
        'M331 116 Q394 169 405 257 L476 221Z',
        grad(329, 114, 434, 224, tone('#f2d3c1', '#a9a7d4'), tone('#a68b9a', '#6666a0'))
      )
      draw('M283 301 Q293 186 325 127 Q354 141 392 235 L342 284 Z', inside)
      draw('M325 127 Q351 145 390 235 Q355 196 351 161Z', '#be4f5d5a')
      draw('M325 127 Q359 150 393 236 Q383 232 377 212 Q342 147 325 127', ink)
      draw(
        'M312 295 L326 272 L309 265 Q326 257 343 257 L318 241 Q339 238 365 248 L332 209 Q376 227 403 248 L387 305Z',
        base,
        fold,
        2.3
      )
    })
    draw('M276 301 Q272 203 310 120 Q321 95 345 109 Q324 106 314 133 Q286 202 283 309Z', rim)
    draw(
      'M283 288 Q291 188 322 130 Q331 119 344 136 Q328 118 322 151 Q299 195 294 287Z',
      tone('#fff1c1', '#d7e9ff')
    )
  })
  at(680, 316, 0.19 * m.twitchR + 0.065 * m.down + 0.06 * m.nuzzle, 1, 1, () => {
    ctx.translate(-680, -316)
    const front = draw(
      'M549 242 C584 198 682 138 719 129 Q740 126 745 149 C761 210 762 285 746 376 L630 325Z',
      base,
      ink,
      9
    )
    cut(front, () => {
      draw('M733 136 C781 224 753 347 724 369 L699 300 Q757 221 733 136', tone('#ac929e', '#7a76af'))
      draw(
        'M605 266 Q671 170 714 151 Q725 146 731 166 C746 231 733 294 701 331Z',
        grad(697, 153, 649, 297, tone('#ffb4a6', '#f29dbb'), tone('#f67973', '#c25d96')),
        fold,
        2
      )
      draw('M712 155 Q662 175 604 269 Q625 256 692 206 L664 211 Q708 180 712 155', '#bd375552')
      draw('M606 264 Q672 164 715 151 Q672 175 612 266', ink, ink, 1.5)
      draw(
        'M575 279 Q627 231 694 235 L640 260 Q665 255 687 264 L647 277 Q673 274 698 289 L664 292 Q686 301 706 332 L620 315Z',
        base,
        fold,
        2.5
      )
    })
    draw('M568 229 Q669 147 718 129 Q740 123 745 153 Q736 132 718 137 Q658 164 578 234Z', rim)
  })
}

function muzzle(b, m) {
  const { tone, at, draw, cut, grad, oval, glow, alpha } = b
  const { down, beat, pleased } = m
  const ink = tone('#271316', '#181329')
  const opening =
    (1 - ease(0.09, 0.55, down)) * (1 - 0.76 * pleased) * (0.98 + 0.04 * beat) * (1 - 0.83 * m.glance)
  at(411, 478, 0, 1, 1, () => {
    if (opening > 0.09) {
      const mouth = new Path2D()
      const floor = 17 + 81 * opening
      mouth.moveTo(-36, 17)
      mouth.bezierCurveTo(-31, floor - 5, 1, floor, 6, floor)
      mouth.quadraticCurveTo(41, floor, 46, 20)
      mouth.quadraticCurveTo(18, 21, -1, -1)
      mouth.quadraticCurveTo(-13, 16, -36, 17)
      draw(mouth, grad(0, 1, 0, 73, '#6f1223', '#c73337'), ink, 4.8)
      cut(mouth, () => {
        oval(22, floor - 8, 41, 48 * opening, grad(0, 30, 3, 93, '#e74e4f', '#ff8a76'))
        oval(21, floor - 17, 34, 21, glow(20, 88, 29, '#ffbf9e70', '#ffaca500'))
        oval(-21, 24, 2.7, 3, '#ffb59b94')
      })
    }
    alpha(1 - opening, () => oval(2, 11, 18, 10, glow(2, 11, 16, '#fd8299aa', '#fa8b9300')))
    draw('M0 -20 L-1 -1 C-13 25 -55 22 -52 1 M-1 -1 C10 24 59 31 64 6', null, ink, 5.2)
    draw(
      'M-15 -25 C-20 -38 13 -39 18 -30 Q20 -25 14 -22 Q4 -18 0 -14 Q-12 -16 -15 -25Z',
      grad(-8, -37, 6, -16, tone('#ff9d8c', '#fa90a3'), tone('#d74747', '#c0577f')),
      ink,
      3.6
    )
    oval(-6, -30, 5, 2.5, '#ffd3b9b0')
  })
}

function whiskers(b, m) {
  const { draw, grad, at } = b
  const breathed = m.inhale * 0.015 + m.rumble * 0.023
  const tip = grad(100, 457, 310, 491, '#fff6e5', '#fff9eb', '#edbe9e7a')
  at(272, 480, breathed + 0.053 * m.pleased, 1 - 0.21 * m.down, 1, () => {
    draw(
      'M20 -7 Q-83 -38 -155 -21 Q-84 -45 20 -10 M23 7 Q-87 0 -168 52 Q-101 0 23 4 M18 20 Q-83 50 -130 106 Q-93 50 18 18',
      tip
    )
  })
  at(585, 479, -breathed - 0.05 * m.pleased, 1 - 0.15 * m.down, 1, () => {
    draw(
      'M-18 0 Q99 -25 211 1 Q102 -31 -18 -3 M-11 23 Q94 28 186 93 Q99 22 -11 21 M0 38 Q73 66 122 141 Q82 65 0 37',
      grad(0, 0, 165, 32, '#dfb8b579', '#fff9eb', '#fff3e6')
    )
  })
}

export function face(b, m) {
  const { down, headX, headY, tilt, beat, inhale, nuzzle, rumble, lift, earSide, wake } = m
  const { ctx, at, tone, draw, grad, glow, cut, oval, alpha } = b
  const zoom = 1 - 0.109 * down
  // The skull turns at the neck, while the chin settles between the sticks.
  const cx =
    438 -
    55 * down +
    17 * headX +
    14 * tilt +
    earSide * (13 * nuzzle + 7 * lift) -
    17 * m.leap -
    15 * m.glance
  const cy =
    396 +
    42 * down -
    8 * inhale +
    9 * headY -
    21 * lift -
    9 * wake +
    rumble +
    (1 - down) * beat * 4.3 -
    34 * m.leap -
    14 * m.glance
  const angle =
    0.365 -
    0.164 * down +
    0.032 * headX +
    0.057 * tilt +
    earSide * 0.145 * nuzzle -
    0.038 * wake -
    0.096 * m.leap -
    0.12 * m.glance
  at(cx, cy, angle, zoom, 1 - 0.086 * down, () => {
    ctx.translate(-490, -410)
    const ink = tone('#2a1621', '#0a0e2a')
    const rim = tone('#ffcf72', '#91c9ff')
    const base = glow(
      374,
      437,
      369,
      tone('#ffefd9', '#eeeafb'),
      tone('#f9dccf', '#d5ceef'),
      tone('#dab8b7', '#a79ed0')
    )
    const stripes = grad(304, 222, 606, 500, tone('#846777', '#6b649b'), tone('#aa8c97', '#8e87b7'))
    const edge = tone('#391f32', '#232045')
    ears(b, m, base, rim, ink)
    const head = draw(
      'M277 309 Q306 271 354 252 Q425 184 568 215 Q592 220 609 256 Q659 272 713 324 Q768 362 768 442 C770 547 655 596 537 620 Q356 650 255 559 C194 507 205 395 277 309Z',
      base
    )
    cut(head, () => {
      draw(
        'M425 220 Q351 269 390 365 L442 330 Q433 353 469 390 Q482 337 525 309 L490 358 Q579 332 644 351 Q658 340 718 363 L680 301 L710 200 L401 170Z',
        '#ac829522'
      )
      draw(
        'M449 204 Q390 230 384 317 Q354 235 433 202 L449 204 M488 187 Q412 222 421 339 L431 314 L430 327 Q478 245 538 203 L488 187 M563 198 Q505 232 474 333 L490 307 L486 323 Q523 277 582 219Z',
        stripes
      )
      draw(
        'M477 206 Q424 227 421 301 Q433 251 466 233 L452 236 L493 205 M513 287 Q538 238 560 220 Q541 222 513 287',
        '#4d304c32'
      )
      draw('M317 256 Q341 289 348 318 M558 268 Q541 300 514 322', null, stripes, 1.5)
      oval(360, 321, 8, 21, stripes, null, 0, -0.5)
      oval(523, 317, 9.8, 26, stripes, null, 0, 0.78)
      draw(
        'M-20 387 Q216 389 266 412 L252 412 L264 417 L216 438 L225 429 L182 467 M181 493 Q221 458 277 464 L248 474 L273 474 L214 499Z',
        tone('#cc9894', '#9d91c6')
      )
      draw(
        'M784 458 Q706 403 634 415 L651 422 L646 422 Q694 446 760 476 L733 457 L787 492Z M786 522 Q742 488 623 468 L643 483 L641 480 Q716 522 789 516Z',
        stripes
      )
      draw(
        'M709 320 C816 494 677 583 516 613 Q327 641 225 512 L227 631 L740 665 L810 387Z',
        grad(247, 490, 674, 502, '#60344008', '#65466d33', '#3c2e5450')
      )
      draw(
        'M193 508 Q215 357 319 263 L372 232 Q251 327 230 427 Q204 535 360 613 Q179 546 193 508',
        grad(
          232,
          282,
          304,
          588,
          tone('#ffe6a0', '#f5feff'),
          tone('#fff4c3', '#e4f3ff'),
          tone('#f9cda0', '#8d87b8')
        )
      )
      draw('M199 402 Q209 439 244 445 Q215 454 216 468Z', rim)
      alpha(down * 0.52, () => {
        draw(
          'M177 413 Q280 287 341 351 Q288 320 225 418 L240 388 L204 447 M487 331 Q559 278 678 349 Q576 313 487 343Z',
          stripes
        )
      })
    })
    draw(
      'M285 300 C196 403 168 564 365 611',
      null,
      grad(257, 333, 305, 610, tone('#d4702b', '#e1f5ff'), tone('#7b3726', '#665f8f'), '#5e317441'),
      5.4
    )
    draw(
      'M444 211 Q498 198 578 216 M744 356 C781 422 786 511 694 561 Q629 600 526 621',
      null,
      grad(545, 220, 650, 608, ink, edge, '#49304695'),
      6.6
    )
    draw(
      'M278 297 Q311 258 368 241 Q317 261 281 302 M380 231 Q406 216 452 208 L417 219 L435 214 L393 238Z',
      tone('#fff0b9', '#dcf0ff')
    )
    draw('M432 209 Q448 198 471 198 L464 202 L498 196 L489 201 L521 200 Q443 208 418 222', rim)
    at(411, 440 + down * 55, 0, 1 - 0.032 * down, 1, () => {
      ctx.translate(-411, -440)
      eye(b, m, false)
      eye(b, m, true)
      muzzle(b, m)
      whiskers(b, m)
    })
    cut(head, () => {
      ctx.globalCompositeOperation = 'screen'
      const x = 269 + m.headX * 61
      alpha(m.screen * (0.3 + 0.53 * m.night), () => {
        oval(x, 478, 411, 390, glow(x, 480, 368, '#6bcaff', '#859eff40', '#77baff00'))
      })
      alpha(m.warm * m.screen * 0.55, () => {
        oval(464, 567, 341, 200, glow(472, 550, 310, '#f88db7', '#ff709300'))
      })
    })
    if (m.rally)
      cut(head, () =>
        alpha(m.rally * 0.21, () => {
          oval(266, 502, 307, 307, glow(266, 502, 307, '#bfefff', '#bddeff00'))
        })
      )
  })
}
