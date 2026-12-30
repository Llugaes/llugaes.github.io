import { clamp, ease } from './paint.js'

// A marker names one of the owner's recorded inputs, not a second on a trailer.
export const reelName = channel => channel?.src?.match(/^\.\/loft\/replays\/([a-z]+)\.mp4$/)?.[1]
export function readBeat(channel, id, value) {
  const name = reelName(channel)
  if (!name || id !== channel.gameId || !channel.inputs || !value) return -1
  return channel.inputs.findIndex((_,i) => value === name + '-' + (i+1))
}
export function lastBeat(points, time) {
  let i = 0
  while (i+1 < points.length && points[i+1] <= time+.016) ++i
  return i
}
// Signed steps from the initial grip, with a dead band on the way back.
// Reduce the spacing next to an edge so even the farthest beat is reachable.
export function detent(delta, space, count, stride, last) {
  if (!count || !delta) return 0
  const pitch = Math.min(stride, Math.max(10,(space-6)/count))
  const step = Math.abs(delta)/pitch
  const sign = Math.sign(delta)
  const bias = Math.sign(last) === sign && step < Math.abs(last) ? .14 : -.1
  return sign * Math.min(count,Math.round(step+bias))
}
// The impact is shaped in film seconds, independently of the render rate.
// Hands load before the cut, then the tail follows the wrist.
export function strike(time) {
  const swell = (a,b,c,d) => ease(a,b,time)*(1-ease(c,d,time))
  return {
    rate: 1 - .75 * swell(-.68,-.085,.15,.78),
    brace: swell(-.71,-.13,-.06,.31),
    push: swell(-.115,.018,.073,.24),
    follow: swell(-.04,.18,.23,.74),
  }
}
export function stretch(elapsed, from, to) {
  return from + (to-from) * ease(0,.29,elapsed)
}
export function cabinetBounds(art,scale,originX,originY,start,end) {
  const [x,y,w,h] = art
  const width = Math.max(0,Math.min(end-start,Math.max(42,w*scale)))
  const height = Math.max(36,h*scale)
  const left = Math.max(start,Math.min(end-width,originX+x*scale-width/2))
  return { left, top:originY+y*scale-height/2, width, height }
}
export function previewTimes(v) {
  const n = v.seekable.length
  if (!n || !Number.isFinite(v.duration) || v.duration <= .15) return null
  // A segmented trailer may have multiple ranges. Stay on this side of a gap.
  for (let i=0;i<n;i++) {
    const first = v.seekable.start(i)
    const last = Math.min(v.duration,v.seekable.end(i))
    if (v.currentTime<first-.05 || v.currentTime>last+.05 || last-first<.15) continue
    return t=>first+clamp((t-first)/(last-first-.055))*(last-first-.055)
  }
  return null
}
