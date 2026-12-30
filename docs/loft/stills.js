import { byStation } from './programs.js?v=15'

// The five local, silent recordings have a constant 30 fps. A link names
// the clip and frame, never an arbitrary URL or a visitor's image data.
const fps = 30
// Only legacy print decoders use the widened timebase. The television,
// links, film metadata, and read() callbacks all use the original clock.
export const printScale = 20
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

// A paused decoder serves both single prints and short strips. Keep it
// detached on browsers with VideoFrame unless painting needs a layout box.
// Some decoders dispatch seeked before the first seek has actually landed.
export function readFrames(film,first,read,fail,timeout=14000) {
  const video=document.createElement('video')
  video.muted=video.defaultMuted=video.playsInline=true
  video.preload='metadata'
  const legacy=typeof VideoFrame!=='function' && !video.requestVideoFrameCallback
  const alternate=legacy && key(film) && './loft/replays/print/'+key(film)+'.mp4'
  let scale=alternate ? printScale : 1
  const probe=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  probe.canvas.width=probe.canvas.height=1
  let target=first, jumps=0, paints=0, retry, reloaded=false, closed=false, awaiting=false
  const timer=setTimeout(miss,timeout)
  function release() {
    if (closed) return
    closed=true
    clearTimeout(timer)
    clearTimeout(retry)
    video.onloadedmetadata=video.onseeked=video.onerror=null
    video.removeAttribute('src')
    video.load()
    video.remove()
  }
  function miss() {
    if (closed) return
    release()
    fail()
  }
  function later(fn,delay) {
    clearTimeout(retry)
    retry=setTimeout(()=>{if (!closed) fn()},delay)
  }
  function recover() {
    // A legacy surface can stay empty even after a second seek. Recreate
    // it once for the entire strip, keeping the original deadline and frame.
    if (!legacy || reloaded) return miss()
    reloaded=true
    awaiting=false
    jumps=paints=0
    clearTimeout(retry)
    video.load()
  }
  function retrySeek() {
    awaiting=false
    if (++jumps>(legacy ? 5 : 3)) return recover()
    later(seek,legacy ? Math.min(135,36*jumps) : 96*jumps)
  }
  function seek() {
    // On older players without either frame API a half-frame timestamp
    // can round up into the next picture. Seek just inside this frame.
    awaiting=true
    // Some old surfaces miss a seeked event under load. Bound the stall
    // inside the existing deadline. Never skip a frame to catch up.
    if (legacy) later(retrySeek,1150)
    try { video.currentTime=legacy ? (Math.floor(target*fps)/fps+.00025)*scale : target }
    catch { miss() }
  }
  function attach() {
    if (video.isConnected) return
    video.inert=true
    video.style.cssText='visibility:hidden;pointer-events:none;position:fixed;top:0;right:0;width:960px;height:540px;max-width:none'
    document.body.append(video)
  }
  function pixels() {
    if (video.readyState<2 || !video.videoWidth) return false
    probe.clearRect(0,0,1,1)
    probe.drawImage(video,0,0,1,1)
    return !!probe.getImageData(0,0,1,1).data[3]
  }
  video.onloadedmetadata=()=>{
    // A cache can serve the previous print track with a successful HTTP
    // status. Try the normal recording once under the original deadline.
    const seconds=video.duration/scale
    if (!Number.isFinite(seconds) || Math.abs(seconds-film.durationSeconds)>1.01/fps) return fallback()
    if (legacy) later(seek,180)
    else seek()
  }
  function readPicture() {
    if (closed) return
    if (video.seeking) return retrySeek()
    try {
      // The media clock may report zero or the end of the file first.
      // Wait for the requested frame independently of its paint time.
      // Without a frame timestamp the decoder can already be showing the
      // next texture after a late seek. Allow at most 5 ms from the frame
      // boundary on this path, leaving the normal midpoint alone.
      const seconds=video.currentTime/scale
      const offset=seconds*fps-Math.floor(target*fps)
      if (!(offset>=0 && offset<(legacy ? .005*fps : 1))) {
        return retrySeek()
      }
      if (!pixels()) {
        attach()
        // Re-seeking immediately can discard the texture we are waiting for.
        if (++paints<=3) return later(readPicture,64*paints)
        if (paints===4) return later(seek,96)
        return recover()
      }
      jumps=paints=0
      target=read(video,seconds)
      if (target==null) return release()
      seek()
    } catch { miss() }
  }
  video.onseeked=()=>{
    // Legacy video surfaces commit their texture after the seek event.
    if (!awaiting || video.seeking) return
    awaiting=false
    clearTimeout(retry)
    if (legacy) later(readPicture,32)
    else readPicture()
  }
  function fallback() {
    if (closed || scale===1) return miss()
    clearTimeout(retry)
    jumps=paints=0
    awaiting=false
    scale=1
    video.src=film.src
  }
  video.onerror=fallback
  if (typeof VideoFrame!=='function') attach()
  video.src=alternate || film.src
  return release
}

// A browser without accurate frame timestamps can be a few frames away
// from the playback clock. Only a new print has pixels to compare.
export function develop(still, done) {
  const nearby=still.verify && still.url ? [1,-1,2,-2,3,-3,4,-4] : []
  let candidate=still
  return readFrames(still.film,still.time,(video,seconds)=>{
    const frame=sample(still.film,video,seconds)
    if (!frame || frame.token!==candidate.token) return done('')
    if (!still.verify || frame.url===still.url) return done(frame.url,candidate)
    while (nearby.length) {
      candidate=moment(still.film,Math.floor(still.time*fps)+nearby.shift())
      if (candidate) return candidate.time
    }
    done('')
  },()=>done(''))
}
