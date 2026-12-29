// The unit here is one pixel of the original print. All planes (including the
// 3D box hinge, TV glass and interactive hit areas) go through this projection.
export const plans = {
  wide: {
    w: 1672,
    h: 941,
    cat: [1148, 362, 0.301],
    lamp: [1617, 304],
    headphones: [1511, 395, 84, 83],
    cloud: [1215, 190, 142, 96],
    glass: 'M534 216L785 0H1283L1340 36V530Q1238 539 1133 623H694V582L714 582 705 557 732 559Q712 518 682 519Q674 472 631 480L640 492Q610 487 589 508V359L534 352Z M1369 54L1413 86 1396 117 1410 147 1394 167 1411 177V346H1369Z',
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
    jacket: [[724.5, 751], [851.3, 745], [930, 844.4], [793.4, 857.2]],
    shelf: [1620, 496, 77, 88],
    calendar: [1521, 242, 89, 99],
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
    cat: [839, 593, 0.26],
    lamp: [1211, 509],
    headphones: [1161, 602, 70, 72],
    cloud: [936, 379, 108, 78],
    glass: 'M389 443L919 67 1052 185V754Q938 779 859 815H554V775L573 785 568 757 589 763Q568 720 521 715Q534 698 505 700L470 704V600L389 585Z M1073 208L1106 241 1085 276 1087 310 1102 346V615H1073Z',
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
    jacket: [[509.3, 977], [612, 971.2], [675.2, 1047.2], [567, 1061]],
    shelf: [1210, 716, 66, 87],
    calendar: [1140, 450, 77, 85],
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
    cat: [502, 910, 0.296],
    lamp: [904, 744],
    headphones: [866, 844, 74, 70],
    cloud: [664, 630, 127, 83],
    glass: 'M57 634L775 399V985H570L545 951Q510 924 465 939V882L57 843Z',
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
    jacket: [[212.5, 1319.4], [311, 1313], [381, 1393], [274.5, 1405.4]],
    shelf: [915, 970, 56, 82],
    calendar: [850, 622, 87, 94],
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
// Map the TV glass and game case to their four painted corners.
// A strip of foreground leaves in the lower left remains in front of the panel.
export function glassMatrix({ plan, scale, x: offsetX, y: offsetY }) {
  // Apply cropping offsets in viewport space before solving the perspective
  // divide. Adding them to the matrix translation would tilt the far edge.
  return surfaceMatrix(plan.tv.map(([x, y]) => [x * scale + offsetX, y * scale + offsetY]), 720, 405)
}
export function surfaceMatrix(corners, W, H) {
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = corners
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
    cat: [l, t, scale],
    cup: [cx, cy, q],
    track: [u, v, span],
    jacket: [[x, y], [right, far], [end], [hinge, bottom]],
  } = plan
  const kitten = (x, y, w, h) => [l + x * scale, t + y * scale, w * scale, h * scale]
  return {
    lamp: [...plan.lamp, 101, 118],
    face: kitten(852, 241, 538, 410),
    controller: kitten(675, 658, 472, 230),
    tea: [cx - 11 * q, cy + 52 * q, 120 * q, 112 * q],
    box: [(x + end) / 2, (far + bottom) / 2 + 4, right - x + (hinge - x) * .56, bottom - far + 10],
    bridge: [u, v - 9, span, 61],
    screen: [(tv[0][0] + tv[1][0]) / 2, (tv[0][1] + tv[2][1]) / 2, tv[1][0] - tv[0][0], tv[2][1] - tv[0][1]],
  }
}
