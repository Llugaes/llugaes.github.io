// When real-time drawing is unavailable, one atlas is enough. It contains
// the impact frames in every direction used by player.js, with the same toes
// and timing as the full sheets. Full-size frames can drop in mid-action.
export const firstSize = 120
export const firstColumns = 12
const compass = [0, 1, 2, 3, 4]
const paws = [1, 2, -1, -2]
const preview = {
  idle: [compass, [0, 9, 19, 26]],
  walk: [compass, [0, 2, 4, 6, 8, 10, 12, 14]],
  run: [compass, [0, 2, 4, 6, 8, 10]],
  left: [paws, [0, 2, 3, 4, 6, 9, 12, 14]],
  right: [paws, [0, 2, 4, 6, 7, 8, 10, 12, 14]],
  both: [[1], [0, 2, 4, 6, 8, 9, 10, 12, 15, 17, 19]],
  roll: [compass, [0, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23]],
  'roll-loop': [compass, [0, 2, 4, 19, 21, 23]],
  push: [
    [1, 2],
    [0, 4, 8, 12],
  ],
  sit: [compass, [0, 10, 20, 26]],
}
export const firstFrames = []
const offsets = new Map()
for (const [key, [angles, frames]] of Object.entries(preview)) {
  const starts = new Map()
  for (const angle of angles) {
    starts.set(angle, firstFrames.length)
    for (const frame of frames)
      firstFrames.push(
        key === 'roll-loop' ? ['roll', frame, angle, { windup: 1, remaining: 1 }] : [key, frame, angle]
      )
  }
  offsets.set(key, starts)
}

export function firstFrame(key, frame, angle) {
  if (key === 'load') key = 'sit'
  const start = offsets.get(key)?.get(angle)
  if (start === undefined) return
  const frames = preview[key][1]
  let i = 0
  while (i + 1 < frames.length && frame >= frames[i + 1]) ++i
  return start + i
}
