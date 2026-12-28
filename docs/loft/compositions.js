// The unit here is one pixel of the original print. All planes (including the
// 3D box hinge, TV glass and interactive hit areas) go through this projection.
export const plans = {
  wide: {
    w: 1672,
    h: 941,
    cat: [1162, 399, 0.406, 0.41],
    lamp: [1617, 304],
    tv: [
      [99, 318],
      [583, 363],
      [583, 589],
      [99, 608],
    ],
    plant: [
      [45, 720],
      [45, 699],
      [53, 677],
      [42, 654],
      [63, 645],
      [40, 597],
      [60, 603],
      [39, 574],
      [15, 565],
      [0, 556],
    ],
    cup: [1025, 731, 1],
    jacket: [724, 751, 128, -5, 69, 108],
    shelf: [1576, 496, 159, 88],
    calendar: [1521, 242, 89, 99],
    art: [1500, 383, 113, 108],
    sky: 'M534 216L785 0H1283L1340 36V278L1308 278 1220 308 1189 305 1091 324 1077 320 987 347 935 341 847 365 804 366 716 386 588 377 588 358 534 352Z',
    bounds: [534, 0, 806, 392],
    sun: [682, 361],
    moon: [688, 166],
    horizon: 397,
    sea: 'M589 398H921L835 421 874 423 973 429 1102 439 1172 456 1019 510 739 528 697 491 618 470 589 473Z',
    track: [908, 521, 364, -0.05],
    boat: [627, 449, 380],
    city: [
      [1190, 390],
      [1135, 407],
      [1280, 388],
      [1220, 415],
      [897, 587],
      [963, 574],
      [1120, 519],
      [1039, 546],
    ],
  },
  square: {
    w: 1254,
    h: 1254,
    cat: [856, 650, 0.32, 0.326],
    lamp: [1211, 509],
    tv: [
      [75, 569],
      [464, 599],
      [464, 787],
      [75, 800],
    ],
    plant: [
      [59, 720],
      [62, 699],
      [46, 644],
      [79, 656],
      [38, 603],
      [64, 625],
      [38, 579],
      [12, 568],
      [0, 552],
    ],
    cup: [743, 953, 0.85],
    jacket: [509, 977, 104, -5, 57, 83],
    shelf: [1175, 716, 120, 87],
    calendar: [1140, 450, 77, 85],
    art: [1147, 603, 99, 96],
    sky: 'M389 443L919 67 1052 185V503L1018 502 954 517 889 544 842 535 739 563 690 560 606 585 499 600 469 594 389 585Z',
    bounds: [389, 65, 663, 537],
    sun: [512, 579],
    moon: [516, 412],
    horizon: 609,
    sea: 'M470 608H675L643 635 817 644 931 661 784 712 564 727 542 706 493 696 470 715Z',
    track: [684, 721, 255, -0.057],
    boat: [485, 666, 280],
    city: [
      [893, 651],
      [922, 613],
      [798, 638],
      [860, 676],
      [758, 761],
      [643, 778],
      [719, 761],
    ],
  },
  tall: {
    w: 941,
    h: 1672,
    cat: [546, 975, 0.354, 0.369],
    lamp: [904, 744],
    tv: [
      [55, 850],
      [456, 885],
      [456, 1073],
      [55, 1091],
    ],
    plant: [
      [80, 720],
      [82, 696],
      [73, 659],
      [109, 680],
      [97, 646],
      [114, 662],
      [78, 607],
      [79, 630],
      [59, 571],
      [17, 561],
      [0, 551],
    ],
    cup: [432, 1302, 0.93],
    jacket: [214, 1319, 101, -4, 62, 85],
    shelf: [868, 970, 118, 82],
    calendar: [850, 622, 87, 94],
    art: [865, 855, 113, 112],
    sky: 'M57 634L775 399V703L743 713 679 719 610 741 547 734 483 753 441 746 370 764 292 774 218 781 95 762 57 762Z',
    bounds: [56, 398, 720, 386],
    sun: [271, 759],
    moon: [273, 648],
    horizon: 789,
    sea: 'M57 789H423L410 810 540 818 683 842 606 877 461 886 57 843Z',
    track: [548, 885, 176, -0.055],
    boat: [140, 827, 303],
    city: [
      [653, 783],
      [668, 825],
      [632, 799],
      [587, 814],
      [635, 909],
      [695, 899],
      [579, 938],
    ],
  },
}
export function planName() {
  if (matchMedia('(max-aspect-ratio:7/10)').matches) return 'tall'
  if (matchMedia('(max-aspect-ratio:7/5)').matches) return 'square'
  return 'wide'
}
export function projection(viewWidth, viewHeight, focus, plan) {
  const scale = Math.max(viewWidth / plan.w, viewHeight / plan.h)
  const [x, y] = focus.split(' ').map((s) => parseFloat(s) / 100)
  return { x: (viewWidth - plan.w * scale) * x, y: (viewHeight - plan.h * scale) * y, scale }
}
export function geometry(view) {
  const plan = plans[planName()]
  const focus = getComputedStyle(view.querySelector('img')).objectPosition
  return { plan, ...projection(view.clientWidth, view.clientHeight, focus, plan) }
}
const W = 720,
  H = 405
// Map a rectangle into the four glass corners with one projective transform.
// A strip of foreground leaves in the lower left remains in front of the panel.
export function glassMatrix({ plan, scale, x: offsetX, y: offsetY }) {
  // Apply cropping offsets in viewport space before solving the perspective
  // divide. Adding them to the matrix translation would tilt the far edge.
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = plan.tv.map(([x, y]) => [
    x * scale + offsetX,
    y * scale + offsetY,
  ])
  const x = bx - cx,
    y = by - cy,
    u = dx - cx,
    v = dy - cy,
    rx = ax - bx + cx - dx,
    ry = ay - by + cy - dy
  const denom = x * v - y * u
  const g = (rx * v - ry * u) / denom,
    h = (x * ry - y * rx) / denom
  return [
    (bx - ax + g * bx) / W,
    (by - ay + g * by) / W,
    0,
    g / W,
    (dx - ax + h * dx) / H,
    (dy - ay + h * dy) / H,
    0,
    h / H,
    0,
    0,
    1,
    0,
    ax,
    ay,
    0,
    1,
  ]
}

export function hitBounds(plan) {
  const {
    tv,
    cat: [l, t, sx, sy],
    cup: [cx, cy, q],
    track: [u, v, span],
    jacket: [x, y, w, , s, h],
  } = plan
  const kitten = (x, y, w, h) => [l + x * sx, t + y * sy, w * sx, h * sy]
  return {
    lamp: [...plan.lamp, 101, 118],
    face: kitten(440, 355, 606, 480),
    controller: kitten(252, 642, 328, 172),
    tea: [cx - 11 * q, cy + 52 * q, 120 * q, 112 * q],
    box: [x + (w + s) * 0.5, y + h * 0.51, w + s * 0.56, h + 14],
    bridge: [u, v - 9, span, 61],
    screen: [(tv[0][0] + tv[1][0]) / 2, (tv[0][1] + tv[2][1]) / 2, tv[1][0] - tv[0][0], tv[2][1] - tv[0][1]],
  }
}
