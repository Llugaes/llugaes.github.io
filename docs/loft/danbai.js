import { brush } from './paint.js'
import { face } from './expression.js?v=4'

function body(b, m) {
  const { ctx, draw, oval, cut, grad, glow, tone, at } = b
  const ink = tone('#251628', '#0d1137')
  const pelt = grad(
    428,
    467,
    526,
    743,
    tone('#ffead1', '#cfcaec'),
    tone('#e2bdbc', '#a6a1d0'),
    tone('#b68b9d', '#69639e')
  )
  at(511, 692, 0, 1, 0.43, () => oval(0, 0, 411, 411, glow(0, 0, 411, '#050620df', '#070b2699', '#0a102800')))
  at(651, 672, -0.007 * m.inhale, 1 + 0.013 * m.inhale, 1 + 0.035 * m.inhale + 0.03 * m.leap, () => {
    ctx.translate(-651, -672)
    const body = draw(
      'M111 539 Q171 502 252 485 Q354 391 713 411 C904 422 960 584 873 696 Q810 754 637 739 C480 707 222 607 111 648Z',
      pelt,
      ink,
      4
    )
    cut(body, () => {
      draw(
        'M571 621 Q583 457 742 406 L778 434 Q628 461 571 621 M629 563 Q661 453 808 427 L840 462 Q708 455 629 563 M694 540 Q859 416 948 603 L866 550 Q801 500 694 540Z',
        tone('#947483', '#6c65a0')
      )
      draw(
        'M112 498 Q182 471 276 634 L303 586 Q279 487 142 472 M457 538 Q607 558 605 785 L552 732 Q586 607 457 538Z',
        tone('#9a7987', '#746da9')
      )
      draw('M93 526 Q163 535 191 615 Q144 550 78 595Z', tone('#b88b91', '#867bae'))
      draw(
        'M431 664 Q648 571 638 419 L232 402 L170 552Z',
        grad(366, 483, 425, 684, '#4520368c', '#38244d25', '#24173500')
      )
      draw('M643 418 Q829 398 910 571 Q847 430 758 443 L775 439 L690 431Z', tone('#ffe7bb', '#d7efff'))
    })
  })
}

// The tail curls across the cushion. Rings and highlights follow the same
// centreline as the tip, while the root stays attached to the rump.
function tail(b, m) {
  const { draw, cut, grad, tone, at, oval, glow } = b
  const { down, inhale, beat, curl, rumble } = m
  const dx = -111 * down + 22 * curl
  const dy = -47 * curl - 8.6 * beat - 15 * m.leap * (1 - down) - 1.5 * inhale + 2 * rumble
  const x = 636 + dx,
    y = 744 + dy
  const broad = down * 10
  const body = new Path2D()
  body.moveTo(880, 512 - inhale * 3)
  body.bezierCurveTo(969, 639, 897, 792, x + 41, 807 + dy)
  body.bezierCurveTo(x - 105, 844 + dy, x - 115 - broad, 704 + dy, x - 17, 675 + dy)
  body.bezierCurveTo(x + 68, 646 + dy, 697, 653 - 21 * down, 752, 593 - 17 * down)
  body.bezierCurveTo(819, 523, 859, 558, 880, 512 - inhale * 3)
  const ink = tone('#291a2b', '#121334')
  at(x + 67, 773, -0.13, 1, 0.47, () => oval(0, 0, 206, 206, glow(0, 0, 206, '#080924da', '#07042100')))
  draw(
    body,
    grad(
      721,
      549,
      786,
      803,
      tone('#c39eaa', '#8e8abd'),
      tone('#efd0c5', '#c5bfe3'),
      tone('#d6b5b9', '#8982b9')
    ),
    ink,
    4.3
  )
  cut(body, () => {
    oval(
      x - 9,
      y - 3,
      147,
      121,
      glow(x - 28, y - 56, 147, tone('#ffedd7', '#e4e3ff'), tone('#efcfc4', '#b9b4d9'), '#edcbbc00')
    )
    const dark = grad(
      676,
      592,
      787,
      794,
      tone('#ae8d97', '#8a85b7'),
      tone('#8f7183', '#6c65a0'),
      tone('#71566d', '#494877')
    )
    at(x, y, -0.006 * dy, 1 + down * 0.18, 1, () => {
      draw(
        'M-42 -86 Q28 -68 55 -14 L45 -28 L51 -13 L46 -16 L52 -6 L49 -7 L54 9 L49 4 L51 19 L47 15 Q54 57 2 88 L62 82 Q128 59 118 1 L122 4 L117 -11 L123 -5 L115 -22 L119 -20 Q99 -82 28 -95Z',
        dark
      )
      draw('M-96 -15 Q-85 -78 7 -72 L-12 -68 L10 -67 L-14 -61 Q-66 -48 -91 2 Z', tone('#fff3c3', '#e7f6ff'))
      draw('M-81 14 Q-34 71 4 49 L-7 56 L81 20 Q5 124 -81 48Z', '#6e415221')
    })
    at(773 - 46 * down, 674 - 14 * down, -0.09 + 0.08 * down, 0.99 + down * 0.22, 1, () => {
      draw(
        'M-117 -52 Q-48 -46 -16 9 L-19 1 L-12 13 L-14 5 L-6 20 L-7 10 Q16 50 -13 110 L34 103 Q75 37 48 -18 L54 -12 L45 -29 L48 -28 Q11 -88 -95 -83 Z',
        dark
      )
    })
    draw('M737 592 Q884 527 924 730 L959 620 Q876 491 789 535 Z', dark)
    draw('M390 774 Q761 870 921 578 L940 846 L428 856Z', '#39223f30')
    const glint = new Path2D()
    glint.moveTo(x - 78, y - 8)
    glint.bezierCurveTo(x - 63, y - 92, 694, 666 - 40 * down, 747, 605 - 18 * down)
    draw(glint, null, tone('#fff0c1', '#e4f4ff'), 6)
  })
  draw('M778 569 Q855 508 902 573 Q871 480 778 569Z', tone('#b999a4', '#807cb0'))
  draw('M831 464 Q894 508 911 596', null, ink, 3.6)
}

function controller(b, m) {
  const { draw, grad, cut, oval, glow, at, alpha, tone } = b
  const { down, headX, headY, inhale, buttons, tilt, beat, lift } = m
  const awake = 1 - down
  const angle = 0.162 + 0.035 * down + tilt * 0.092 - 0.054 * buttons - 0.126 * m.leap
  const ox = 259 + headX * 5 - down * 10 + tilt * 13 - 8 * m.leap
  const oy =
    634 + down * 7 - inhale * 2 + 9 * buttons + awake * (beat * 4 + 4 * headY) - lift * 6 - 29 * m.leap
  at(ox, oy, angle, 1 - 0.03 * down, 1, () => {
    const shell = grad(0, -61, 0, 46, '#48384b', '#242842', '#101427', '#0b0b1a')
    const edge = '#0d0a19'
    const top = tone('#ffbe58', '#8eafff')
    const warm = tone('#ffe6ae', '#b6ceff')
    const pad = draw(
      'M-156 -20 Q-148 -58 -113 -58 L116 -58 Q155 -54 161 -18 L188 51 Q190 81 158 83 Q132 78 96 37 H-107 Q-148 86 -182 77 Q-199 63 -188 44Z',
      shell,
      edge,
      5
    )
    cut(pad, () => {
      draw(
        'M-159 3 L-124 -28 Q-26 -38 138 -25 L157 16 Q80 1 -155 13Z',
        grad(0, -56, 0, 14, '#54506b', '#323857', '#252744')
      )
      draw('M-167 41 Q-54 19 173 40 L130 46 L-145 68Z', '#0b0d1f')
      draw('M-140 -50 Q-1 -59 119 -53', null, top, 4.8)
      draw('M-37 -43 Q0 -47 42 -43', null, top, 9)
      draw('M-28 -44 L30 -44', null, warm, 3.5)
      oval(0, -44, 64, 18, glow(0, -46, 45, tone('#ffa14799', '#869eff99'), '#d9895600'))
      draw('M-16 12 H16 Q20 16 16 19 H-16 Q-20 16 -16 12Z', '#0f1120', '#040616', 2.8)
    })
    for (const sign of [-1, 1])
      at(sign * 84, 0, 0, sign, 1, () => {
        draw(
          'M-26 -24 Q1 -32 37 -24 Q36 34 10 42 Q-20 44 -26 -24Z',
          grad(-14, -23, 25, 36, '#4a475e', '#1d2237', '#101121'),
          edge,
          4
        )
        draw('M-22 -20 L32 -21 L26 -12 Q1 -7 -21 -13Z', '#3a3a50', edge, 2.7)
        draw('M-17 -19 L20 -21', null, '#78748b', 2.7)
        oval(-4, -48, 45, 14, '#25283b', edge, 4)
        oval(-5, -52, 36, 13, '#13131e', '#070511', 3)
        const travel = sign === -1 ? 10 * beat * awake + headX * 7 : -buttons * 10
        at(travel, -68 + (sign === 1 ? 6 * buttons : 0), 0.045 * travel, 1, 1, () => {
          draw('M-25 0 H23 L20 18 H-21Z', '#090b16')
          oval(0, 1, 35, 14, '#171727', '#100d19', 3)
          oval(0, -7, 34, 12, grad(0, -16, 0, 6, '#514158', '#272338', '#1a1729'), edge, 3.5)
          oval(0, -8, 29, 9, '#342b40', grad(0, -14, 0, 3, top, '#352438'), 2.5)
          draw('M-27 -10 Q-12 -20 13 -17', null, warm, 2.8)
        })
      })
    // The far paw nudges the stick; the near paw depresses the shoulder button.
    const fur = grad(
      -21,
      -50,
      22,
      50,
      tone('#ffebd9', '#dedaf6'),
      tone('#f8dbca', '#c3bce1'),
      tone('#debbc0', '#9a91c8')
    )
    const ink = tone('#522f39', '#202042')
    at(-151 + 8 * beat, -8 + 3 * inhale - 4 * beat, -0.075 * beat, 1, 1, () => {
      draw('M-37 -32 Q-37 -54 10 -70 L14 -32Z', fur)
      draw(
        'M-39 -54 C-87 -5 -31 90 -1 71 Q13 63 4 44 Q27 40 15 10 Q49 0 33 -34 Q13 -82 -39 -54Z',
        fur,
        ink,
        3.5
      )
      draw('M-36 -52 Q-11 -80 18 -54 Q-35 -67 -52 19 Q-64 -23 -36 -52', warm)
      draw('M-14 2 Q7 25 22 5 Q3 11 -14 2 M-20 34 Q-1 56 11 42 Q-5 48 -20 34Z', tone('#bd898d', '#8578a6'))
      draw('M-32 42 Q-11 65 4 62 Q-6 76 -32 42Z', '#8b576b33')
    })
    at(149 - 6 * buttons, -4 + buttons * 11, -0.093 * buttons, 1, 1, () => {
      const paw = draw(
        'M80 -30 C58 -55 25 -79 -17 -61 C-53 -46 -61 -2 -42 4 Q-55 46 -17 45 C-12 74 55 68 84 22 Q99 -13 80 -30Z',
        fur
      )
      cut(paw, () => {
        draw(
          'M53 -60 Q102 -7 25 62 L115 57 L120 -85Z',
          grad(55, 0, 90, 0, tone('#d6aeb2', '#9d91c4'), tone('#dfbabe', '#a79bc2'))
        )
        draw('M-52 -16 Q-17 -62 53 -43 Q-16 -90 -52 -16', tone('#ffeeca', '#dfdeff'))
        draw('M-43 16 Q-20 67 43 36 Q5 87 -43 41', tone('#debbbd', '#aaa2cf'))
      })
      draw('M47 -57 Q2 -80 -34 -51 Q-66 -25 -44 4 Q-58 43 -17 45 Q-3 80 65 43', null, ink, 3.5)
      draw(
        'M-45 7 Q-35 -8 -10 -12 Q-36 -1 -43 12 M-20 48 Q-15 31 10 19 Q-14 35 -15 52Z',
        tone('#a97880', '#7e719b')
      )
    })
    alpha((0.28 + 0.65 * m.night) * m.screen, () => {
      oval(0, -42, 116, 75, glow(0, -44, 82, '#96e6ff', '#4777ff00'))
      draw('M-35 -44 H35', null, '#cff8ff', 8)
    })
    alpha(awake * buttons, () => oval(0, -43, 44, 10, glow(0, -44, 37, '#fffadc8b', '#ffdf7900')))
    alpha(m.rally, () => {
      oval(0, -44, 93, 61, glow(0, -44, 66, '#a6e6fff2', '#74c4ff00'))
      draw('M-30 -44 H30', null, '#f7fdff', 5.6)
    })
  })
}

export function danbai(ctx, m) {
  const b = brush(ctx, m.night)
  body(b, m)
  face(b, m)
  controller(b, m)
  tail(b, m)
}
