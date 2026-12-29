// A rain letter is geometry only. A three-byte point has two pane coordinates,
// a pen action and a relative time in 25 ms ticks. No absolute clock, screen
// coordinates, pointer identity, free-form markup or storage.
const maxPoints = 240, maxStrokes = 20, maxTime = 480
// Keep 25 ms precision while drawing. A held finger or a lifted pen can
// wait up to three seconds, using 100 ms increments in the same six bits.
const ticks = code => code <= 20 ? code : 20 + (code - 20) * 4
const encode = gap => gap <= 20 ? gap : 20 + (gap - 20) / 4
function advance(previous, elapsed) {
  const gap = Math.max(1, Math.min(120, Math.round(elapsed / 25)))
  const limit = Math.floor(encode(maxTime - previous))
  return previous + ticks(Math.min(limit, Math.round(encode(gap))))
}
const byte = (x) => Math.max(0, Math.min(255, Math.round(255 * x)))
export const letterBox = (plan) => ({
  1672: [701, 146, 560, 280],
  1254: [572, 349, 432, 216],
  941: [126, 629, 418, 209],
})[plan.w]

export class WindowPen {
  constructor(points = []) {
    this.points = points.slice()
  }
  get full() {
    return this.points.length >= maxPoints || this.points.at(-1)?.time >= maxTime
  }
  get used() {
    return Math.max(this.points.length / maxPoints, (this.points.at(-1)?.time || 0) / maxTime,
      this.points.filter(p => p.kind !== 1).length / maxStrokes)
  }
  begin(x, y, now) {
    if (this.used >= 1) return false
    const previous = this.points.at(-1)
    const time = previous ? advance(previous.time, now - (this.clock ?? now - 300)) : 0
    this.points.push({ x: byte(x), y: byte(y), kind: 2, time })
    this.clock = now
    return true
  }
  move(x, y, now, finish = false) {
    if (this.full || !this.points.length) return
    x = byte(x)
    y = byte(y)
    const p = this.points.at(-1)
    const distance = Math.hypot(2 * (x - p.x), y - p.y)
    if (distance < (p.kind === 2 ? 5 : 1) || (!finish && now - this.clock < 37 && distance < 16)) return
    if (p.kind === 2) p.kind = 0
    this.points.push({ x, y, kind: 1, time: advance(p.time, now - this.clock) })
    this.clock = now
  }
  undo() {
    while (this.points.pop()?.kind === 1) {}
    this.clock = null
  }
}

export function writeMist(points) {
  if (!points.length) return ''
  let bytes = '', previous = 0
  for (const { x, y, kind, time } of points) {
    bytes += String.fromCharCode(x, y, (kind << 6) | encode(time - previous))
    previous = time
  }
  return '#mist=1' + btoa(bytes).replaceAll('+', '-').replaceAll('/', '_')
}

export function readMist(hash) {
  if (typeof hash !== 'string' || hash.length > 7 + maxPoints * 4 || !/^#mist=1[A-Za-z0-9_-]+$/.test(hash)) return []
  const payload = hash.slice(7)
  if (payload.length % 4) return []
  const bytes = atob(payload.replaceAll('-', '+').replaceAll('_', '/'))
  const points = []
  let time = 0, strokes = 0
  for (let i = 0; i < bytes.length; i += 3) {
    const code = bytes.charCodeAt(i + 2)
    const kind = code >> 6, dt = ticks(code & 63)
    const before = points.at(-1)?.kind
    time += dt
    if (dt > 120 || (i === 0 ? dt !== 0 : dt === 0) || kind > 2 || time > maxTime) return []
    if ((kind === 1 && (i === 0 || before === 2)) || (before === 0 && kind !== 1)) return []
    if (kind !== 1 && ++strokes > maxStrokes) return []
    points.push({ x: bytes.charCodeAt(i), y: bytes.charCodeAt(i + 1), time, kind })
  }
  return points.at(-1)?.kind === 0 ? [] : points
}

// Interpolate the nib at the scene's own clock. An interruption or a resize
// can resume at any instant, without accumulating DOM events or more timers.
export function projectInk(points, [l,t,w,h], seconds) {
  const lines = [], prints = []
  let previous, side = 1, tip
  for (const point of points) {
    const at = point.time / 40
    const end = { x: l + point.x * w / 255, y: t + point.y * h / 255, at }
    if (point.kind === 1) {
      if (seconds < at) {
        const start = Math.max(previous.at, at - .13)
        if (seconds < start) break
        const k = (seconds - start) / (at - start)
        end.x = previous.x + (end.x - previous.x) * k
        end.y = previous.y + (end.y - previous.y) * k
      }
      lines.push({ ...end, end, from: previous })
      if (seconds <= at + .12) tip = end
    } else if (seconds < at) break
    else if (point.kind === 2) {
      side *= -1
      prints.push({ ...end, side, size: w / 535 })
    }
    if (seconds < at) break
    previous = end
  }
  return { lines, prints, tip }
}
