import { elevation, center, span } from './tabby.js?v=15'

// Curves are stepped in 3D, then projected. All drawing distances are
// hundredths of a rig unit. No bitmap rotation or facing quantisation.
const { cos, sin, PI, atan2, sqrt, abs, max, min, hypot } = Math
const tau = PI * 2
const k = cos(elevation),
  s = sin(elevation)
const ink = '#332f34'
const white = '#fffdf5'
const stripe = '#77777b'
const rose = '#fd9588'
const clamp = (x) => min(1, max(0, x))
const at = (a, b, t) => a + (b - a) * t
const eyeSpace = ([x, y, z]) => [100 * x, 100 * (-k * y + s * z), 100 * (k * z + s * y)]
const centerPoint = ([x, y, z]) => eyeSpace([x, y - center, z])
const circle = (x, y, w, h = w, angle = 0) => {
  const p = new Path2D()
  p.ellipse(x, y, w, h, angle, 0, tau)
  return p
}
function polygon(points) {
  const p = new Path2D()
  for (const [x, y] of points) p.lineTo(x, y)
  p.closePath()
  return p
}
function bezier(points) {
  const p = new Path2D()
  p.moveTo(...points[0])
  for (let i = 1; i + 1 < points.length; i += 2) p.quadraticCurveTo(...points[i], ...points[i + 1])
  return p
}
// The projected tube is the envelope of two circles and their external
// tangents. Path winding is shared when joints fold back on one another.
function tube(points, widths) {
  const p = new Path2D()
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i],
      r = widths[i]
    p.moveTo(x + r, y)
    p.arc(x, y, r, 0, tau)
    p.closePath()
    if (!i) continue
    const [u, v] = points[i - 1],
      q = widths[i - 1]
    const dx = x - u,
      dy = y - v,
      d = hypot(dx, dy)
    if (d < 0.001 || d <= abs(q - r)) continue
    const t = (q - r) / d,
      f = sqrt(max(0, 1 - t * t))
    const a = (t * dx + f * dy) / d,
      b = (t * dy - f * dx) / d
    const c = (t * dx - f * dy) / d,
      e = (t * dy + f * dx) / d
    p.moveTo(u + q * a, v + q * b)
    p.lineTo(x + r * a, y + r * b)
    p.lineTo(x + r * c, y + r * e)
    p.lineTo(u + q * c, v + q * e)
    p.closePath()
  }
  return p
}
function paint(ctx) {
  const fill = (p, color, edge, width = 1.65) => {
    if (color) {
      ctx.fillStyle = color
      ctx.fill(p)
    }
    if (edge) {
      ctx.strokeStyle = edge
      ctx.lineWidth = width
      ctx.stroke(p)
    }
  }
  const cut = (p, fn) => {
    ctx.save()
    ctx.clip(p)
    fn()
    ctx.restore()
  }
  const on = (x, y, angle, scaleX, scaleY, fn) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(scaleX, scaleY)
    fn()
    ctx.restore()
  }
  const spot = (x, y, w, h, c, angle = 0) => fill(circle(x, y, w, h, angle), c)
  const grad = (x, y, u, v, ...colors) => {
    const g = ctx.createLinearGradient(x, y, u, v)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  return { ctx, fill, cut, on, spot, grad }
}
function headModel(pose, xyz) {
  const [cx, cy, cz] = xyz[0]
  const [u, v, w] = pose.axes.map(eyeSpace)
  const base = (a, b, d) => [
    cx + (a * u[0] + b * v[0] + d * w[0]) * 0.01,
    cy + (a * u[1] + b * v[1] + d * w[1]) * 0.01,
    cz + (a * u[2] + b * v[2] + d * w[2]) * 0.01,
  ]
  // Round skull with a broad, low cheek line. Project the covariance of the
  // three axes to get the exact silhouette even when looking down on its ears.
  const rx = 62.5,
    ry = 50,
    rz = 52
  const moments = (a, b) => (rx * rx * u[a] * u[b] + ry * ry * v[a] * v[b] + rz * rz * w[a] * w[b]) * 0.0001
  const xx = moments(0, 0),
    xy = moments(0, 1),
    yy = moments(1, 1)
  const angle = 0.5 * atan2(2 * xy, xx - yy)
  const d = hypot(xx - yy, 2 * xy)
  const hx = sqrt((xx + yy + d) * 0.5),
    hy = sqrt((xx + yy - d) * 0.5)
  const outline = circle(cx, cy, hx, hy, angle)
  const skin = (lon, lat, raise = 0) => {
    const a = sin(lon) * cos(lat),
      b = sin(lat),
      c = cos(lon) * cos(lat)
    const p = base((rx + raise) * a, (ry + raise) * b, (rz + raise) * c)
    p[2] = 0.01 * ((a * u[2] * rz) / rx + (b * v[2] * rz) / ry + c * w[2])
    return p
  }
  const ears = [-1, 1].map((sign, i) => {
    const tip = xyz[32 + i],
      foot = base(sign * 33, 21, -6)
    const dx = tip[0] - foot[0],
      dy = tip[1] - foot[1]
    const height = hypot(dx, dy)
    const fx = (w[2] - sign * u[2] * 0.42) * 0.01
    const ux = height > 1 ? -dy / height : 1,
      uy = height > 1 ? dx / height : 0
    const half = 23.8 + abs(fx) * 3
    const point = (offset, f) => [at(foot[0], tip[0], f) + ux * offset, at(foot[1], tip[1], f) + uy * offset]
    const cone = (width, a, h) => {
      const p = new Path2D()
      p.moveTo(...point(-width, a))
      p.bezierCurveTo(
        ...point(-width * 1.06, at(a, h, 0.29)),
        ...point(-width * 0.42, at(a, h, 0.951)),
        ...point(-3.28, h - 0.022)
      )
      p.quadraticCurveTo(...point(0, h + 0.049), ...point(3.28, h - 0.022))
      p.bezierCurveTo(
        ...point(width * 0.42, at(a, h, 0.951)),
        ...point(width * 1.06, at(a, h, 0.29)),
        ...point(width, a)
      )
      p.quadraticCurveTo(...point(0, a - 0.32), ...point(-width, a))
      return p
    }
    const ear = cone(half, 0, 1)
    const cavity = cone(half * 0.683, 0.03, 0.78)
    const front = (w[2] - sign * u[2] * 0.42) * 0.01
    return { ear, cavity, tip, front, height, foot }
  })
  return { cx, cy, cz, outline, ears, base, skin, u, v, w, hx, hy, angle }
}
function paintEye(b, pose, side) {
  const { fill, spot, grad, cut } = b
  const lid = pose.lid,
    f = 1 - lid
  const ry = 15.6 * f
  if (lid > 0.025) {
    const smile = bezier([
      [-11, 3],
      [0, 2 + lid * (pose.crouch ? 9 : -14)],
      [11, 3],
    ])
    fill(smile, null, '#302239', 3.4)
  }
  if (f < 0.05) return
  const border = circle(0, 0, 12.65, ry)
  const dark = b.ctx.canvas.ownerDocument?.documentElement.dataset.light === 'off'
  const iris = dark ? ['#203027', '#4a815a', '#aece78'] : ['#393827', '#98ab43', '#e3e56a']
  fill(border, grad(0, -15, 0, 15, ...iris), ink, 2.2)
  cut(border, () => {
    spot(-0.72 * side, -1.4, dark ? 10.4 : 9.25, dark ? 10.4 : 9.25, '#202127')
    spot(1, 11.8, 6.8, 1.77, dark ? '#bcd88b' : '#f2ef9c')
    spot(-4.62, -6.74, 3.86, 4.17, '#fffff6', 0.37)
    spot(5, 3.3, 1.85, 1.83, '#ffedc9')
  })
}
function paintSmile(b, pose) {
  const { fill, spot, grad } = b
  const o = pose.open
  if (o > 0.04) {
    const p = new Path2D()
    p.moveTo(-8, 6)
    p.bezierCurveTo(-8, 11 + o * 18, 7, 11 + o * 18, 8, 6)
    p.closePath()
    fill(p, grad(0, 5, 0, 11 + o * 11, '#592239', '#e64556', '#fe958a'), ink, 2.3)
  }
  const lip = bezier([
    [-11.6, 4],
    [-8.7, 11.3],
    [0, 4.8],
    [8.7, 11.3],
    [11.6, 4],
  ])
  fill(lip, null, ink, 2.53)
  const nose = bezier([
    [-4, -2.5],
    [-0.2, -4.5],
    [4, -2.5],
    [6, -1],
    [0.2, 2.8],
    [-5.9, -1],
    [-4, -2.5],
  ])
  fill(nose, '#f98b8c', '#74364e', 1.51)
  spot(-1.1, -1.7, 1.65, 0.75, '#ffe2d0')
}
function face(b, head, pose) {
  const { ctx, fill, spot, grad, cut, on } = b
  const { cx, cy, ears, outline, skin, v } = head
  const shell = ctx.createRadialGradient(cx - 15, cy - 20, 11, cx - 8, cy - 17, 74)
  shell.addColorStop(0, '#fffdf3')
  shell.addColorStop(0.54, '#fff8ee')
  shell.addColorStop(0.83, '#eee4e8')
  shell.addColorStop(1, '#bcb1c5')
  for (const { ear, cavity, tip, front, height } of ears) {
    fill(ear, shell, ink, 2.6)
    if (front > 0.01) {
      ctx.save()
      ctx.globalAlpha = clamp(front * 3.2) * clamp(height / 20)
      cut(ear, () => fill(cavity, grad(tip[0], tip[1], cx, cy, '#f67a8a', '#ffa49d', '#fff0d8')))
      ctx.restore()
    }
  }
  // Repaint only the visible half of painted markings on the ellipsoid.
  fill(outline, shell)
  cut(outline, () => {
    spot(cx - 14, cy - 28, 65, 66, '#fff6e93b')
    function mark(lon, lat, end, stop, width, colour) {
      const points = []
      for (let i = 0; i <= 12; i++) {
        const f = i / 12
        const mid = at(lon, end, f),
          h = at(lat, stop, f)
        const q = skin(mid, h)
        if (q[2] < -0.164) continue
        const r = width * (1 - f * f) * (0.72 + 0.28 * sin(f * PI))
        const x = end - lon,
          y = stop - lat,
          n = hypot(x, y)
        points.push([skin(mid + (r * y) / n, h - (r * x) / n), skin(mid - (r * y) / n, h + (r * x) / n)])
      }
      if (points.length > 1)
        fill(polygon([...points.map((p) => p[0]), ...points.reverse().map((p) => p[1])]), colour)
    }
    for (const d of [-1, 1]) {
      // One line from the outside of each eye. The three narrow forehead
      // tufts follow the crown and taper towards the bridge of the nose.
      mark(0.614 * d, 0.122, 1.355 * d, 0.12, 0.052, '#514c50')
      mark(2.81 * d, 1.42, 2.65 * d, 0.2, 0.167, '#77777b')
      mark(2.58 * d, 0.93, 2.31 * d, 0.146, 0.1, '#8b8b8f')
    }
    // Keep the three roots spaced apart even at the pole of the skull.
    for (const side of [-1, 0, 1]) {
      const left = [],
        right = []
      for (let i = 0; i <= 12; i++) {
        const t = i / 12
        const lat = at(side ? 1.31 : 1.47, side ? 0.57 : 0.48, t)
        const x = side * (0.167 - 0.024 * t)
        const r = (side ? 0.044 : 0.061) * (1 - t * t)
        const edge = (dx) => skin(Math.asin((x + dx) / cos(lat)), lat)
        if (edge(0)[2] < 0) continue
        left.push(edge(-r))
        right.push(edge(r))
      }
      if (left.length > 1) fill(polygon([...left, ...right.reverse()]), side ? stripe : '#5c5a60')
    }
    mark(PI, 1.48, PI, 0.024, 0.125, stripe)
    for (const d of [-1, 1]) {
      const [x, y, z] = skin(d * 0.745, -0.341)
      if (z > 0) {
        const h = v[1] || 0.00001
        const rot = atan2(v[0], -h)
        spot(x, y, 11 * clamp(z * 1.61), 4, '#f6a095a6', rot - 0.06 * d)
      }
    }
    // Orient the eyes along the local meridian. On a side view only the
    // near eye remains and foreshortens towards the edge of the face.
    for (const d of [-1, 1]) {
      const lon = d * (0.45 + 0.034 * abs(sin(pose.yaw)))
      const [x, y, z] = skin(lon, -0.014)
      if (z < -0.13) continue
      const [u, w] = skin(lon, 0.173)
      const a = atan2(u - x, y - w)
      const sx = clamp((z + 0.13) * 2.35) * (0.74 + clamp(z) * 0.27)
      const sy = 0.65 + 0.35 * clamp(hypot(y - w, u - x) * 0.103)
      on(x, y, a, max(sx, 0.01), sy, () => paintEye(b, pose, d))
    }
    const [x, y, z] = skin(0, -0.183, -0.6)
    if (z > 0) {
      const [u, w] = skin(0, 0.014)
      const tilt = atan2(u - x, y - w)
      on(x, y, tilt, 0.27 + clamp(1.31 * z) * 0.73, 0.62 + 0.38 * clamp(z * 2), () => paintSmile(b, pose))
    }
  })
  // Thin jawline, broken where the ears grow from the crown.
  ctx.save()
  ctx.lineWidth = 2.15
  ctx.strokeStyle = ink
  const m = ctx.getTransform()
  ctx.resetTransform()
  const rim = new Path2D()
  let last = false
  for (let i = 0; i <= 104; i++) {
    const a = (i * tau) / 104
    const x = head.hx * cos(a),
      y = head.hy * sin(a)
    const u = cx + x * cos(head.angle) - y * sin(head.angle),
      w = cy + x * sin(head.angle) + y * cos(head.angle)
    if (ears.some((e) => ctx.isPointInPath(e.ear, u, w))) last = false
    else {
      if (last) rim.lineTo(u, w)
      else rim.moveTo(u, w)
      last = true
    }
  }
  ctx.setTransform(m)
  ctx.stroke(rim)
  ctx.restore()
}
function legs(xyz) {
  return [4, 8, 12, 16].map((i) => {
    const bones = xyz.slice(i, i + 4),
      back = i > 11
    const [hip, knee, hock, paw] = bones
    const depth = hip[2] * 0.42 + knee[2] * 0.28 + paw[2] * 0.3
    const shape = tube(bones, back ? [24, 20, 12.7, 14.5] : [18, 15, 12.7, 14.8])
    return { bones, back, depth, shape, hip, knee, hock, paw }
  })
}
function paintLeg(b, leg, near) {
  const { hip, knee, paw, shape, back } = leg
  const { cut, spot, fill, grad } = b
  const [x, y] = paw
  const fur = grad(
    hip[0],
    hip[1] - 20,
    x,
    y + 6,
    ...(near ? ['#dfdddd', '#f7f5ef', white] : ['#8f8e94', '#b8b8bc', '#deddd8'])
  )
  fill(shape, fur)
  cut(shape, () => {
    if (back) {
      const a = hip[0],
        u = hip[1]
      fill(
        bezier([
          [a - 21, u - 16],
          [a - 8, u - 4],
          [a + 15, u - 3],
          [a + 7, u - 13],
          [a + 10, u - 18],
        ]),
        '#77777b89'
      )
    }
    spot(x, y, 16.8, 15.66, near ? '#fff9ef' : '#e6dfe7')
    if (near) spot(x - 4.7, y - 6.5, 7.5, 4.5, '#fffdf6')
    if (!back && y < hip[1] - 17) {
      spot(x, y + 1, 6.35, 5, rose)
      for (const d of [-1, 0, 1]) spot(x + d * 7, y - 7 + abs(d) * 2.54, 2.42, 2.74, '#ffa09b')
    }
  })
  if (!near) return
  const dx = x - knee[0],
    dy = y - knee[1]
  const phi = atan2(dy, dx)
  const arc = new Path2D()
  arc.arc(x, y, 14.44, phi - 1.629, phi + 1.634)
  fill(arc, null, '#5d585e', 1.68)
}
function paintTail(b, list, p) {
  const { fill, grad, cut } = b
  const [x, y] = list[0],
    [u, v] = list.at(-1)
  fill(p, grad(x, y, u, v, '#97969b', '#ecebe7', '#fffdf5'))
  cut(p, () => {
    for (const i of [2, 5, 8, 11]) {
      const [a, h] = list[i],
        q = list[i - 1]
      const angle = atan2(h - q[1], a - q[0])
      const stripe = i === 11 ? '#65646a' : '#85858a'
      fill(circle(a, h, i === 11 ? 11 : 5.8, 20, angle), stripe)
    }
  })
}
function paintBody(b, xyz, body, pose) {
  const { fill, cut, grad, spot, on } = b
  const [x, y] = xyz[1],
    [u, v] = xyz[3]
  fill(body, grad(x - 21, y - 34, x + 7, v + 40, '#c0bfc3', '#f7f5ef', '#d9d8d8'))
  cut(body, () => {
    const base = atan2(y - v, x - u)
    const side = sin(pose.yaw) >= 0 ? 1 : -1
    on(u, v, base, 1, side, () => {
      const d = hypot(x - u, y - v)
      const sideView = clamp(abs(sin(pose.yaw)) * 1.87)
      b.ctx.globalAlpha = sideView
      for (let i = 0; i < 3; i++) {
        const t = 0.16 + i * 0.29
        const r = at(-45, -41, t)
        const h = (i === 1 ? 28 : 21) + 5 * pose.crouch
        const m = d * t - 6
        const p = bezier([
          [m - 10, r],
          [m - 13, r + 15],
          [m - 3, r + h + 8],
          [m + 2, r + 13],
          [m + 10, r],
        ])
        fill(p, stripe)
      }
      b.ctx.globalAlpha = sideView * 0.85
      spot(d * 0.67, 41, d * 0.8 + 1, 19, '#fff9ee')
      b.ctx.globalAlpha = 1 - sideView
      for (let i = -1; i <= 1; i++) {
        spot(1 + 12 * i, 8, 4.5, 20 - abs(i) * 4, stripe, -0.1 * i)
      }
    })
    if (xyz[0][2] > xyz[2][2]) {
      const [x, y] = xyz[0]
      const cast = b.ctx.createRadialGradient(x, y + 1, 24, x, y + 3, 68)
      cast.addColorStop(0, '#4b464b7a')
      cast.addColorStop(1, '#5f565f00')
      spot(x, y, 74, 74, cast)
    }
  })
}
export function model(ctx, pose) {
  const xyz = pose.points.map(centerPoint)
  const head = headModel(pose, xyz),
    limbs = legs(xyz)
  const scruff = xyz[0].map((v, i) => at(v, xyz[1][i], 0.7))
  const body = tube([scruff, xyz[1], xyz[2], xyz[3]], [31, 37.7, 37.1, 40.6])
  const tailList = xyz.slice(20, 32)
  const tail = tube(
    tailList,
    tailList.map((_, i) => 12.4 - i * 0.291)
  )
  const b = paint(ctx)
  ctx.save()
  ctx.translate(0.5, 0.5)
  ctx.scale(1 / (span * 100), 1 / (span * 100))
  ctx.lineJoin = ctx.lineCap = 'round'
  const all = [tail, body, ...limbs.map((l) => l.shape), ...head.ears.map((e) => e.ear), head.outline]
  // Stamp the union before shading. No internal strokes where fur meets fur.
  for (const [color, width] of [
    ['#fffdf8', 15.5],
    [ink, 5.1],
  ]) {
    for (const p of all) {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke(p)
    }
  }
  const parts = [
    [xyz[2][2] + 1, () => paintBody(b, xyz, body, pose)],
    [max(head.cz + 17, xyz[2][2] + 12) - 9.5 * pose.ball, () => face(b, head, pose)],
    [tailList[7][2] - 5, () => paintTail(b, tailList, tail)],
    ...limbs.map((l) => [
      l.depth - (l.back ? 16 * pose.ball : 0),
      () => paintLeg(b, l, l.depth >= xyz[2][2] - 2),
    ]),
  ]
  for (const [, draw] of parts.sort((a, b) => a[0] - b[0])) draw()
  ctx.restore()
}
