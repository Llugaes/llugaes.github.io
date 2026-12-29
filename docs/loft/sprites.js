import { clips, rig, bones, project, span, elevation, center, viewsFor, rotateYaw, headAxes } from './tabby.js?v=15'
import { firstFrames, firstFrame, firstSize, firstColumns } from './arrival.js?v=15'
// Render at the current display time and angle. If this renderer is not
// available (e.g. a stale offline mirror) the same poses have a WebP path.
let stroke = null
export const liveModel =
  typeof window === 'undefined'
    ? Promise.resolve(false)
    : import('./coat.js?v=15')
        .then(({ model }) => {
          stroke = model
          return true
        })
        .catch(() => false)
export function continuous() {
  return !!stroke
}
const sheets = new Map()
const pending = new Map()
const width = 176
const retry = new Map()

export function fetchPose(key) {
  if (stroke) return Promise.resolve(true)
  if (key === 'load') return fetchPose('sit')
  if (sheets.has(key)) return Promise.resolve(sheets.get(key))
  if (pending.has(key)) return pending.get(key)
  if (performance.now() < (retry.get(key) || 0)) return Promise.resolve(null)
  const image = new Image()
  image.decoding = 'async'
  image.src = new URL('./poses/' + key + '.webp?v=15', import.meta.url).href
  const job = image
    .decode()
    .then(() => {
      const side = key === 'first' ? firstSize : width
      const columns = key === 'first' ? firstColumns : 10
      const clip = key === 'roll-loop' ? 'roll' : key
      const count = key === 'first' ? firstFrames.length : viewsFor(clip) * clips[clip][2]
      if (image.naturalWidth !== side * columns || image.naturalHeight !== Math.ceil(count / columns) * side)
        throw Error('Bad sheet')
      // Keep the hot animations ready. Drop decoded one-off sheets after use.
      if (sheets.size >= 12)
        for (const k of sheets.keys()) {
          if (!['first', 'idle', 'walk', 'run', 'left', 'right', 'both', 'roll'].includes(k)) {
            sheets.delete(k)
            break
          }
        }
      sheets.set(key, image)
      return image
    })
    .catch(() => {
      retry.set(key, performance.now() + (key === 'idle' || key === 'first' ? 2250 : 12000))
      return null
    })
    .finally(() => pending.delete(key))
  pending.set(key, job)
  return job
}

export function slot(key, frame, direction) {
  const reflected = direction < 0 && viewsFor(key) === 5
  const angle = reflected ? -direction : direction
  const index = ((angle + 8) % 8) * clips[key][2] + frame
  return { kind: key, angle, reflected, col: index % 10, row: Math.floor(index / 10) }
}
export function frameAt(key, seconds) {
  const [, length, n] = clips[key]
  return Math.max(0, Math.min(n - 1, Math.floor((n * seconds) / length + 1e-6)))
}

export function directionOf(vx, vy, last) {
  if (Math.hypot(vx, vy) < 0.1) return last
  const arc = (Math.atan2(vx, vy) * 4) / Math.PI
  const diff = Math.abs(arc - last)
  if (Math.min(diff, 8 - diff) < 0.647) return last
  const next = Math.round(arc)
  return next === -4 ? 4 : next || 0
}

function skeleton(ctx, points) {
  ctx.lineWidth = 0.009
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const [idx, ids] of bones.entries()) {
    ctx.strokeStyle = ['#ffc044', '#ff6998', '#24a8ff', '#ff6998', '#24a8ff', '#ac79ff', '#2fe1b9'][idx]
    ctx.beginPath()
    for (const id of ids) ctx.lineTo(...project(points[id]))
    ctx.stroke()
    for (const id of ids) {
      ctx.beginPath()
      ctx.arc(...project(points[id]), 0.009, 0, Math.PI * 2)
      ctx.fillStyle = 'white'
      ctx.fill()
      ctx.stroke()
    }
  }
}
function shadow(ctx, pose) {
  ctx.save()
  const feet = [7, 11, 15, 19].map((i) => pose.points[i])
  const ground = 0.5 + (center * Math.cos(elevation)) / span
  const length = 0.237 + 0.094 * Math.abs(pose.points[3][0] - pose.points[1][0])
  ctx.fillStyle = '#110f244a'
  ctx.translate(0.518, ground)
  ctx.transform(length, 0.012, 0.01, 0.065, 0, 0)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, '#17152648')
  g.addColorStop(0.54, '#16122822')
  g.addColorStop(1, '#12092900')
  ctx.fillStyle = g
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
  for (const [x, y, z] of feet) {
    if (y > 0.34) continue
    ctx.save()
    ctx.translate(...project([x, 0.013, z]))
    ctx.scale(0.068, 0.018)
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    shade.addColorStop(0, '#211b317e')
    shade.addColorStop(1, '#18142600')
    ctx.globalAlpha = Math.max(0, 1 - y * 2.95)
    ctx.fillStyle = shade
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
}
function ornament(ctx, key, pose, frame) {
  const t = frame / clips[key][2]
  if (!['load', 'dizzy', 'sleep', 'call'].includes(key)) return
  const [x, y] = project(pose.points[0])
  ctx.save()
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth = 0.017
  ctx.strokeStyle = '#34283f'
  ctx.fillStyle = '#fff8ed'
  if (key === 'sleep' || key === 'call') {
    if (key === 'call' && pose.open < 0.2) {
      ctx.restore()
      return
    }
    const text = key === 'call' ? '喵' : 'z'
    ctx.translate(x + 0.11, y - 0.185)
    ctx.rotate(-0.18)
    ctx.scale(0.001, 0.001)
    ctx.lineWidth = 15
    ctx.font = 'bold 90px sans-serif'
    const r = key === 'call' ? 0 : -60 * t
    ctx.strokeText(text, 0, r)
    ctx.fillText(text, 0, r)
  } else if (key === 'load' || (t > 0.338 && t < 0.858)) {
    for (let i = 0; i < 3; i++) {
      const theta = i * 2.094 + t * 13
      ctx.save()
      ctx.translate(x + Math.cos(theta) * 0.133, y - 0.206 + 0.026 * Math.sin(theta))
      ctx.fillStyle = '#ffda72'
      ctx.beginPath()
      for (let k = 0; k < 8; k++) {
        const r = k % 2 ? 0.011 : 0.034
        ctx.lineTo(r * Math.sin((k * Math.PI) / 4), r * Math.cos((k * Math.PI) / 4))
      }
      ctx.closePath()
      ctx.stroke()
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.restore()
}

// Coordinates are normalised around the centre of the square frame.
// Sprite sheets never intercept a browser click. Asymmetric clips get their own views.
export function renderPose(ctx, key, frame, direction, size, debug = false, options = {}) {
  if (stroke) {
    try {
      const pose = rig(key, frame, direction, options)
      const state = options.state
      if (state) {
        if (state.kind !== key || state.actionId !== options.actionId) {
          state.start = state.last && { pose: state.last, direction: state.direction }
          state.kind = key
          state.actionId = options.actionId
        }
        // Blend joints, never pixels. The active toe reaches its exact
        // strike pose before the impact flash even at a slow refresh rate.
        const settle = ['walk', 'run', 'push'].includes(key)
          ? 0.098
          : ['left', 'right', 'both', 'roll'].includes(key)
            ? 0.057
            : 0.164
        if (state.start && options.elapsed < settle) {
          const t = Math.max(0, options.elapsed / settle)
          const u = t * t * (3 - 2 * t)
          const { pose: from, direction: initial } = state.start
          const rotation = ((direction - initial) * Math.PI) / 4
          // Keep the previous joints in the current heading's coordinate system.
          // Mixing across headings pulls the nose and tail through the torso.
          for (let i = 0; i < pose.points.length; i++) {
            const point = rotateYaw(from.points[i], rotation)
            for (let j = 0; j < 3; j++)
              pose.points[i][j] = point[j] * (1 - u) + pose.points[i][j] * u
          }
          pose.angles = pose.angles.map((angle, i) => {
            const a = from.angles[i] + (i === 0 ? rotation : 0)
            const delta = Math.atan2(Math.sin(angle - a), Math.cos(angle - a))
            return a + delta * u
          })
          pose.axes = headAxes(pose.angles)
          ;[pose.yaw, pose.arc] = pose.angles
          for (const k of ['lid', 'open', 'ear', 'ball', 'crouch']) pose[k] = from[k] * (1 - u) + pose[k] * u
        }
        state.last = pose
        state.direction = direction
      }
      ctx.save()
      ctx.scale(size, size)
      ctx.translate(-0.5, -0.5)
      shadow(ctx, pose)
      stroke(ctx, pose)
      if (debug) skeleton(ctx, pose.points)
      ornament(ctx, key, pose, frame)
      ctx.restore()
      return true
    } catch (error) {
      stroke = null
      // A failed draw can leave arbitrary nested transforms and clips.
      // Reset only this canvas, then let its owner reinitialise on the next draw.
      ctx.canvas.width = ctx.canvas.width
      console.warn('切换到蛋白的备用动作图', error)
      fetchPose('first')
      return false
    }
  }
  frame = Math.floor(frame)
  const tucked = key === 'roll' && options.windup > 0.19 && options.remaining > 0.18
  const loop = tucked && sheets.has('roll-loop')
  const join = tucked && !loop && sheets.has('first') && (frame < 5 || frame >= 19)
  direction = Math.round(direction)
  direction = ((direction % 8) + 8) % 8
  if (direction > 4) direction -= 8
  const { kind, angle, reflected, col, row } = slot(key, frame, direction)
  const img = !join && sheets.get(loop ? 'roll-loop' : kind === 'load' ? 'sit' : kind)
  let small
  if (!img) {
    fetchPose(kind)
    small = sheets.has('first') ? firstFrame(join ? 'roll-loop' : kind, frame, angle) : undefined
    if (small === undefined) return false
  }
  const pose =
    small === undefined
      ? rig(kind, frame, angle, loop ? { windup: 1, remaining: 1 } : {})
      : rig(...firstFrames[small])
  ctx.save()
  ctx.scale(reflected ? -size : size, size)
  ctx.translate(-0.5, -0.5)
  shadow(ctx, pose)
  if (img) ctx.drawImage(img, col * width, row * width, width, width, 0, 0, 1, 1)
  else
    ctx.drawImage(
      sheets.get('first'),
      (small % firstColumns) * firstSize,
      Math.floor(small / firstColumns) * firstSize,
      firstSize,
      firstSize,
      0,
      0,
      1,
      1
    )
  if (debug) skeleton(ctx, pose.points)
  if (reflected) {
    ctx.translate(1, 0)
    ctx.scale(-1, 1)
    pose.points[0][0] *= -1
  }
  ornament(ctx, key, pose, frame)
  ctx.restore()
  return true
}
