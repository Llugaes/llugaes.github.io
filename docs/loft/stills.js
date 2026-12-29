import { byStation } from './programs.js?v=15'

// The five local, silent recordings have a constant 30 fps. A link names
// the clip and frame, never an arbitrary URL or a visitor's image data.
const fps = 30
const key = film => film?.src?.match(/^[.]\/loft\/replays\/([a-z]+)[.]mp4$/)?.[1]
function moment(film, frame) {
  const clip = key(film)
  if (!clip || !Number.isInteger(frame) || frame < 0 || frame >= Math.round(film.durationSeconds * fps)) return null
  const seconds = frame / fps
  const minutes = String(Math.floor(seconds / 60)).padStart(2,'0')
  const stamp = minutes + ':' + (seconds % 60).toFixed(2).padStart(5,'0')
  return { film, token: clip + '-' + frame, time: (frame + .5) / fps, stamp }
}
export function readStill(id, value) {
  if (typeof value !== 'string' || !/^[a-z]+-(0|[1-9]\d{0,4})$/.test(value)) return null
  const still = moment(byStation.get(id), Number(value.split('-')[1]))
  return still?.token === value ? still : null
}
export function stillFor(film, seconds) {
  if (!key(film) || !Number.isFinite(seconds) || seconds < 0 || seconds > film.durationSeconds + .01) return null
  return moment(film,Math.min(Math.floor(seconds * fps + .00001),Math.round(film.durationSeconds * fps)-1))
}
export function frameStep(film, seconds, delta) {
  const current = stillFor(film,seconds)
  if (!current || !Number.isInteger(delta)) return null
  const count = Math.round(film.durationSeconds * fps)
  return moment(film,Math.max(0,Math.min(count-1,Math.floor(current.time*fps)+delta)))
}
function photo(source) {
  const canvas = document.createElement('canvas')
  canvas.width = source.displayWidth || source.videoWidth
  canvas.height = source.displayHeight || source.videoHeight
  try {
    canvas.getContext('2d').drawImage(source,0,0)
    return canvas.toDataURL('image/jpeg', .93)
  } catch { return '' }
}
// Freeze pixels and PTS together. A requestVideoFrameCallback may describe
// the preceding picture if the decoder has already advanced between paints.
function sample(film,video,seconds) {
  if (typeof VideoFrame === 'function') {
    let frame
    try {
      frame = new VideoFrame(video)
      // Some implementations return whole seconds instead of microseconds.
      const exact = frame.timestamp >= 1000 && Math.abs(frame.timestamp/1e6-video.currentTime) < .2
      const still = exact ? moment(film, Math.round(frame.timestamp*fps/1e6)) : stillFor(film,seconds)
      const url = still && photo(frame)
      if (url) return { ...still, url, verify:!exact && !video.paused }
    } catch {} finally { frame?.close() }
  }
  const still = stillFor(film, seconds)
  const url = still && photo(video)
  return url ? { ...still, url, verify:!video.paused } : null
}
export function capture(film, video, seconds = video?.currentTime) {
  if (!key(film) || !video || video.seeking || video.readyState < 2 || !video.videoWidth ||
      video.currentSrc !== new URL(film.src,document.baseURI).href) return null
  return sample(film,video,seconds)
}

// A visitor may be watching an entirely different program. Decode just the
// requested frame in a detached, paused element and release it after seeking.
export function develop(still, done) {
  const video = document.createElement('video')
  // A browser without accurate frame timestamps can be a few frames away
  // from the playback clock. Only the owner of a new print has pixels to
  // check. A visitor always seeks once, and never needs the owner's data.
  const nearby = still.verify && still.url ? [1,-1,2,-2,3,-3,4,-4] : []
  let candidate = still
  video.muted = video.defaultMuted = video.playsInline = true
  video.preload = 'metadata'
  const timer = setTimeout(() => finish(''), 14000)
  function release() {
    clearTimeout(timer)
    video.onloadedmetadata = video.onseeked = video.onerror = null
    video.removeAttribute('src')
    video.load()
  }
  function finish(url, match) {
    release()
    done(url, match)
  }
  video.onloadedmetadata = () => {
    if (Math.abs(video.duration-still.film.durationSeconds) > 1.01/fps) return finish('')
    video.currentTime = still.time
  }
  video.onseeked = () => {
    const frame = video.readyState >= 2 && video.videoWidth && sample(still.film,video,video.currentTime)
    if (!frame || frame.token !== candidate.token) return finish('')
    if (!still.verify || frame.url === still.url) return finish(frame.url, candidate)
    while (nearby.length) {
      candidate = moment(still.film,Math.floor(still.time*fps) + nearby.shift())
      if (!candidate) continue
      video.currentTime = candidate.time
      return
    }
    finish('')
  }
  video.onerror = () => finish('')
  video.src = still.film.src
  return release
}
