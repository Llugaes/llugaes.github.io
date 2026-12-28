// A little twin-engine racer. Build the fuselage, wing membranes and rudder
// in plane space. Y points down and Z follows its nose into the screen.
const { sin, cos, PI } = Math
const circle = 2 * PI
const ink = '#361937'
function hull() {
  const facets = []
  function panel(color, vertices, edge = ink, line = 1.15) {
    facets.push([color, vertices, edge, line])
  }
  function lathe(x, y, stations, paint, edges = false) {
    const n = 12
    const ring = ([z, w, h, dy = 0]) =>
      Array.from({ length: n }, (_, i) => [
        x + w * cos((i * circle) / n),
        y + dy + h * sin((i * circle) / n),
        z,
      ])
    let last
    for (let i = 0; i < stations.length; i++) {
      const next = ring(stations[i])
      if (last) {
        const colors = paint[i - 1]
        for (let j = 0; j < n; j++) {
          const k = (j + 1) % n
          const color = colors[j < 6 ? 0 : j === 8 || j === 9 ? 2 : 1]
          panel(color, [last[j], next[j], next[k], last[k]], edges ? ink : color, edges ? 0.8 : 0.87)
        }
      }
      last = next
    }
  }
  const red = ['#762033', '#dd331b', '#ff6b2e']
  const brass = ['#81311f', '#ff9f20', '#ffe971']
  const dark = ['#1a1730', '#282748', '#5a4567']
  const silver = ['#486289', '#afd5e5', '#fff5d7']
  lathe(
    0,
    0,
    [
      [-59, 2, 3],
      [-48, 6, 6],
      [-15, 14, 16],
      [9, 17, 18],
      [30, 15, 15],
      [34, 15, 15],
      [44, 10, 10],
      [51, 1, 1],
    ],
    [brass, red, red, red, brass, dark, brass]
  )
  // Front cowl, shallow open cockpit, striped helmet and little ears.
  lathe(
    0,
    -14,
    [
      [0, 3, 1],
      [6, 12, 11],
      [14, 13, 13],
      [23, 8, 8],
      [24, 4, 4],
    ],
    [dark, silver, ['#ffe3b0', '#d4effb', '#fffde7'], silver]
  )
  lathe(
    0,
    -16,
    [
      [-17, 4, 4],
      [-13, 10, 9],
      [-5, 11, 11],
      [4, 8, 8],
      [6, 2, 2],
    ],
    [dark, brass, red, brass]
  )
  for (const sign of [-1, 1]) {
    const side = (points) => points.map(([x, y, z]) => [x * sign, y, z])
    const strip = (col, points, edge = ink, l = 1) => panel(col, side(points), edge, l)
    strip('#493950', [
      [1, -22, -10],
      [10, -30, -9],
      [10, -18, -9],
    ])
    strip(
      '#ffdb89',
      [
        [4, -22, -11],
        [8, -27, -10],
        [9, -19, -10],
      ],
      null
    )
    // Sweep and dihedral. The outer bands remain fixed to the wing.
    for (const [l, r, c] of [
      [9, 29, '#b1252b'],
      [29, 66, '#ed3824'],
      [66, 74, '#ffecb4'],
      [74, 83, '#dd2c1c'],
      [83, 89, '#ffbc2b'],
    ]) {
      const rib = (x) => [x, 3 - x * 0.112, 33 - x * 0.178]
      const back = (x) => [x, 4 - x * 0.112, -5 + x * 0.098]
      const a = rib(l),
        b = rib(r),
        d = back(r),
        e = back(l)
      strip(c, [a, b, d, e], ink, 0.89)
      strip('#732033', [e, d, [d[0], d[1] + 3, d[2]], [e[0], e[1] + 3, e[2]]], ink, 0.62)
      strip('#ffe787', [a, b, [b[0], b[1] - 0.3, b[2] - 3], [a[0], a[1] - 0.3, a[2] - 3]], null)
    }
    strip('#ae2422', [
      [89, -7, 17],
      [98, -10, 13],
      [95, -8, 5],
      [89, -6, 3],
    ])
    strip('#f44825', [
      [1, -3, -52],
      [34, -6, -58],
      [38, -7, -49],
      [8, -4, -35],
    ])
    strip(
      '#ffd678',
      [
        [26, -6, -55],
        [30, -6, -56],
        [34, -7, -47],
        [29, -6, -44],
      ],
      null
    )
    lathe(
      sign * 34,
      0,
      [
        [-12, 4, 4],
        [-9, 7, 7],
        [11, 8, 9],
        [23, 7, 7],
        [25, 6, 6],
        [28, 1, 1],
      ],
      [dark, red, brass, dark, brass]
    )
    strip('#f02f18', [
      [1, 0, -30],
      [1, -25, -45],
      [0, -29, -62],
      [0, -2, -59],
    ])
    strip(
      '#ffd04b',
      [
        [1, -18, -43],
        [1, -24, -45],
        [1, -27, -61],
        [1, -21, -60],
      ],
      null
    )
    strip(
      '#ffd25c',
      [
        [0, -7, -49],
        [0, -11, -52],
        [0, -8, -56],
        [0, -4, -52],
      ],
      null
    )
  }
  return facets
}
const mesh = hull()

export function fly(ctx, t, bank, pitch, yaw, boost) {
  const c = cos(bank),
    s = sin(bank),
    cy = cos(yaw),
    sy = sin(yaw),
    cp = cos(pitch),
    sp = sin(pitch)
  function project([x, y, z]) {
    const u = c * x - s * y,
      v = c * y + s * x
    const q = u * cy + z * sy,
      r = z * cy - u * sy
    const depth = cp * r - sp * v
    const size = 340 / (340 + depth)
    return [q * size, (cp * v - sp * r) * size, depth]
  }
  function polygon(points, fill, edge, line) {
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    if (edge) {
      ctx.strokeStyle = edge
      ctx.lineWidth = line
      ctx.stroke()
    }
  }
  const faces = []
  const send = ([paint, vertices, edge, width]) => {
    const pts = vertices.map(project)
    const z = pts.reduce((a, v) => a + v[2], 0) / pts.length
    faces.push({ pts, z, paint, edge, width })
  }
  for (const p of mesh) send(p)
  for (const d of [-1, 1]) {
    const x = 34 * d
    const prop = (a, r) => [x + r * cos(a), r * sin(a), 26]
    for (let i = 0; i < 3; i++) {
      const theta = d * ((i * circle) / 3 + t * 26)
      send([
        '#fff4ccab',
        [prop(theta, 1), prop(theta - 0.14, 18), prop(theta + 0.1, 20), prop(theta + 0.17, 11)],
        '#603235ad',
        1,
      ])
    }
    send(['#fffad32c', Array.from({ length: 24 }, (_, i) => prop((i * circle) / 24, 20)), '#fcffeca0', 0.93])
  }
  for (const f of faces.sort((a, b) => b.z - a.z)) polygon(f.pts, f.paint, f.edge, f.width)
  for (const d of [-1, 1]) {
    const [x, y] = project([34 * d, 0, -13])
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(bank * 0.22)
    const k = 13 + boost * 41 + sin(t * 24) * 3
    const flame = ctx.createLinearGradient(0, 0, 0, k)
    flame.addColorStop(0, '#fffbd9')
    flame.addColorStop(0.28, '#fac440ef')
    flame.addColorStop(1, '#ff682000')
    polygon(
      [
        [-4, 0],
        [0, k],
        [5, 0],
      ],
      flame
    )
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 15)
    g.addColorStop(0, '#ffffef')
    g.addColorStop(0.2, '#ffdc64')
    g.addColorStop(1, '#ff6a1100')
    ctx.fillStyle = g
    ctx.fillRect(-15, -15, 30, 30)
    ctx.restore()
  }
  // Silk scarf trails behind the pilot.
  const [x, y] = project([0, -15, -15])
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.bezierCurveTo(x - 17, y - 3, x - 19, y - 19 + 9 * sin(t * 10), x - 49, y + 2 + 9 * sin(t * 11))
  ctx.quadraticCurveTo(x - 25, y - 4, x - 21, y + 6 * sin(t * 8))
  ctx.lineTo(x - 2, y + 6)
  ctx.fillStyle = '#d31229'
  ctx.fill()
  ctx.strokeStyle = '#631426'
  ctx.lineWidth = 1.2
  ctx.stroke()
}
