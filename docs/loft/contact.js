import { readStill, readFrames } from './stills.js?v=35'

// One short contiguous take, centred on the chosen print. The two cuts of
// 影之刃零 meet at 16.40 s on the public timeline, many hours apart on tape.
export function exposures(picture) {
  const still = readStill(picture?.film?.gameId,picture?.token)
  if (!still) return null
  const [clip, number] = still.token.split('-')
  const frame = Number(number)
  const low = clip==='blade' && frame>=492 ? 492 : 0
  const high = clip==='blade' && frame<492 ? 492 : Math.round(still.film.durationSeconds*30)
  const count = Math.min(25,high-low)
  const start = Math.min(high-count, Math.max(low, frame-Math.floor(count/2)))
  const shots = Array.from({length:count},(_,i)=>{
    const n = start+i
    // GIF stores whole hundredths of a second. Use its clock for preview too.
    const delay = 40+10*Math.round(9*Math.exp(-Math.pow((n-frame)/4,2)))+(n===frame?160:0)
    return {n,time:(n+.5)/30,delay}
  })
  return {shots, focus:frame-start, film:still.film}
}

// Exact seeks, one at a time, in a private muted decoder. The television
// may have a different film, playback position or even no source at all.
export function expose(plan, signal, capture) {
  return new Promise((resolve,reject)=>{
    let i=0
    const cancel=()=>{release();reject(signal.reason || Error('cancelled'))}
    const finish=error=>{
      signal.removeEventListener('abort',cancel)
      if (error) reject(error)
      else resolve()
    }
    const release=readFrames(plan.film,plan.shots[0].time,video=>{
      capture(video,i)
      if (++i===plan.shots.length) return finish()
      return plan.shots[i].time
    },()=>finish(Error('missing exposure')),22000)
    if (signal.aborted) return cancel()
    signal.addEventListener('abort',cancel,{once:true})
  })
}
