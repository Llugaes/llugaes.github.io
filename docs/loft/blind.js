import { surfaceMatrix } from './compositions.js?v=25'
import { clamp } from './paint.js'

// The screen hangs in front of the window. Its left edge clears the TV
// cabinet. The brass pull stays on the same plumb line in all positions.
const beam = {
  1672: { left: 608, right: 1301, top: 93, drop: 390, slant: 12, hook: 801, ceiling: -8, cord: 125 },
  1254: { left: 484, right: 1041, top: 246, drop: 313, slant: 12, hook: 744, ceiling: 186, cord: 108 },
  941: { left: 64, right: 768, top: 420, drop: 397, slant: 11, hook: 518, ceiling: 471, cord: 96 },
}
export function screenFit({ plan, scale, x, y }, topLimit) {
  const b = beam[plan.w]
  const tall = plan.w === 941
  const slope = b.slant * scale
  const inset = tall ? 12 + 113*scale : 9
  const top = Math.max(topLimit + inset, y + b.top * scale)
  // Short upright screens have little room between the lettering and TV.
  // Keep the full 16:9 picture above both the cat's ears and the TV bezel.
  const stop = tall ? 832 : plan.w === 1254 ? 585 : 650
  const height = Math.max(1, Math.min(b.drop*scale, y + stop*scale - top - slope))
  const half = height * (b.right-b.left) / b.drop / 2
  const center = x + (b.left+b.right)*scale/2
  const left = center-half, right = center+half
  const ends = [[left, top+slope], [right, top], [right, top+height], [left, top+slope+height]]
  const hook = Math.max(left + half*.1, Math.min(right - half*.1, x + b.hook * scale))
  const start = top + slope * (right-hook) / (right-left)
  const ceiling = y + b.ceiling * scale
  const rest = Math.max(topLimit + 26, start+Math.max(20,28*scale), ceiling + Math.max(50, b.cord*scale))
  const pulled = Math.max(rest + 1, start + height + Math.max(29, 49*scale))
  return { matrix: surfaceMatrix(ends, 720, 405), hook, start, height, ceiling, rest, pulled,
    left, top, width: right - left, slope }
}

// One gesture gets one owner. A deliberate hold lets a visitor lift a
// print even if the picture frame is level with the film on a wide wall.
export const sideways = (x, y) => Math.abs(x) > Math.abs(y) * 1.4

// Take the shorter arc across twelve o'clock. Keep the spindle in the
// middle inert, so nudging across it never causes half a turn.
export function turn(a, b) {
  if (a == null || b == null) return 0
  return Math.atan2(Math.sin(b - a), Math.cos(b - a))
}
export const lap = duration => Math.min(45, Math.max(8, duration / 2))

// A spring pulls a released screen towards a detent. Solve analytically
// with critical damping so dropped frames don't change the resting position.
export function roll(from, to, duration) {
  const t = Math.max(0, duration) * (to ? 10.4 : 12.5)
  if (t >= 9) return to
  return clamp(to + (from - to) * (1 + t) * Math.exp(-t))
}
