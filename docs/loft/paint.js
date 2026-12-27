// All artwork uses the coordinates of the illustration, independent of CSS pixels.
export const mix = (from, to, t) => from + (to - from) * t
export const clamp = (x) => Math.max(0, Math.min(1, x))
export function ease(a, b, x) {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const paths = new Map()
export function shape(path) {
  if (typeof path !== 'string') return path
  if (!paths.has(path)) paths.set(path, new Path2D(path))
  return paths.get(path)
}
export function tint(hex, blue, t) {
  if (t <= 0) return hex
  if (t >= 1) return blue
  const a = parseInt(hex.slice(1, 7), 16),
    b = parseInt(blue.slice(1, 7), 16)
  const opacity = (s) => (s.length === 9 ? parseInt(s.slice(7), 16) / 255 : 1)
  const channels = [16, 8, 0].map((bit) => Math.round(mix((a >> bit) & 255, (b >> bit) & 255, t)))
  return 'rgba(' + channels.join(',') + ',' + mix(opacity(hex), opacity(blue), t) + ')'
}
export function brush(ctx, night) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const tone = (a, b) => tint(a, b, night)
  const draw = (path, fill, stroke, size = 1) => {
    const p = shape(path)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(p)
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = size
      ctx.stroke(p)
    }
    return p
  }
  const oval = (x, y, w, h, fill, edge, size = 1, angle = 0) => {
    const p = new Path2D()
    p.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
    return draw(p, fill, edge, size)
  }
  function stops(g, colors) {
    colors.forEach((c, i) =>
      Array.isArray(c) ? g.addColorStop(...c) : g.addColorStop(i / (colors.length - 1), c)
    )
    return g
  }
  const grad = (x, y, X, Y, ...colors) => stops(ctx.createLinearGradient(x, y, X, Y), colors)
  const glow = (x, y, r, ...colors) => stops(ctx.createRadialGradient(x, y, 0, x, y, r), colors)
  function cut(path, fn) {
    ctx.save()
    ctx.clip(shape(path))
    fn()
    ctx.restore()
  }
  function at(x, y, angle, sx, sy, fn) {
    ctx.save()
    ctx.translate(x, y)
    if (angle) ctx.rotate(angle)
    ctx.scale(sx, sy)
    fn()
    ctx.restore()
  }
  function alpha(a, fn) {
    if (a <= 0) return
    const old = ctx.globalAlpha
    ctx.globalAlpha = old * clamp(a)
    fn()
    ctx.globalAlpha = old
  }
  return { ctx, night, tone, draw, oval, grad, glow, cut, at, alpha }
}

export function coverFrame(viewWidth, viewHeight, focus, portrait) {
  const [w, h] = portrait ? [1122, 1402] : [1983, 793]
  const scale = Math.max(viewWidth / w, viewHeight / h)
  const [x, y] = focus.split(' ').map((s) => parseFloat(s) / 100)
  return { x: (viewWidth - w * scale) * x, y: (viewHeight - h * scale) * y, scale }
}
