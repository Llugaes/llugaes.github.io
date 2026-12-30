import test from 'node:test'
import assert from 'node:assert/strict'
import { byStation } from '../docs/loft/programs.js?v=15'
import { stillFor, readStill, capture, frameStep, readFrames, printScale } from '../docs/loft/stills.js?v=35'
import { readFile } from 'node:fs/promises'
import { directory, printClock, sources } from './print-clock.mjs'

test('the five print tracks carry the same video bytes as their originals',async()=>{
  assert.equal(sources.length,5)
  for (const file of sources) {
    const original=await readFile(new URL(file,directory))
    const strip=await readFile(new URL('print/'+file,directory))
    assert.ok(strip.equals(printClock(original)))
    const media=original.indexOf(Buffer.from('mdat'))
    assert.ok(media>8 && strip.subarray(media).equals(original.subarray(media)))
  }
})

test('a print points to one frame of one particular recording', () => {
  const lengths = { blade:960, sword:660, silk:660, duel:540, sora:464 }
  const recordings = [...byStation.values()].filter(show => show.src)
  assert.equal(recordings.length,5)
  for (const film of recordings) {
    const key = film.src.split('/').at(-1).split('.')[0]
    const count = lengths[key]
    assert.ok(count)
    for (let frame=0; frame<count; frame++) {
      const still = stillFor(film,(frame+.03)/30)
      assert.equal(still.token, key+'-'+frame)
      assert.equal(still.film,film)
      assert.equal(Math.floor(still.time*30),frame)
      assert.deepEqual(readStill(film.gameId,still.token), still)
    }
    assert.equal(readStill(film.gameId,key+'-'+count),null)
    assert.equal(stillFor(film,film.durationSeconds).token,key+'-'+(count-1))
    assert.equal(frameStep(film,0,-22).token,key+'-0')
    assert.equal(frameStep(film,film.durationSeconds,1).token,key+'-'+(count-1))
    const first = frameStep(film,0,1)
    assert.equal(frameStep(film,first.time,-1).token,key+'-0')
    assert.equal(frameStep(film,first.time,1).token,key+'-2')
    assert.equal(stillFor(film,-1),null)
    assert.equal(stillFor(film,Infinity),null)
  }
})
test('only a known personal recording can supply a wall image, never a URL or the other edition', () => {
  const id='steam-1030300'
  const pv=byStation.get(id+'-pv')
  assert.ok(pv.hlsURL)
  assert.equal(stillFor(pv, 1),null)
  assert.equal(readStill(id+'-pv','silk-0'),null)
  for (const value of [null, 0, {}, '..','', 'silk--1','blade-2','silk-01','silk-1.5','silk-1?x','https://other/abc']) {
    assert.equal(readStill(id,value), null)
  }
  assert.equal(readStill(id,'silk-45').stamp,'00:01.50')
  assert.equal(readStill(id,'silk-0').stamp,'00:00.00')
  assert.equal(capture(byStation.get(id), {seeking:true}),null)
  assert.equal(capture(pv, {readyState:4}),null)
})

// Model the two independent clocks of a legacy decoder. Its seek can finish
// at the wrong timestamp and the first canvas paint can be transparent.
function surface(t, {land=[], transparent=0,events=[],missing=false,durations=[],original=missing}={}) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const frames = Object.getOwnPropertyDescriptor(globalThis, 'VideoFrame')
  t.mock.timers.enable({apis:['setTimeout']})
  t.after(()=>{
    if (prior) Object.defineProperty(globalThis,'document',prior)
    else delete globalThis.document
    if (frames) Object.defineProperty(globalThis,'VideoFrame',frames)
    else delete globalThis.VideoFrame
  })
  Object.defineProperty(globalThis,'VideoFrame',{configurable:true,value:undefined})
  const film=byStation.get('steam-4115450')
  const stats={seeks:0,paints:0,loads:0,cleanups:0,misses:0,read:[]}
  const v={
    style:{},readyState:4,videoWidth:960,
    get scale(){return this.path?.includes('/print/') ? printScale : 1},
    get duration(){return this.length},
    set currentTime(s) {
      stats.seeks++
      this.clock=land.length ? land.shift()*this.scale : s
      const delay=events.shift()??1
      if (delay>=0) setTimeout(()=>this.onseeked?.(),delay)
    },
    get currentTime(){return this.clock},
    set src(path) {
      this.path=path
      if (this.scale===printScale && missing) return setTimeout(()=>this.onerror?.(),1)
      this.load()
    },
    removeAttribute(){this.path=null},
    load(){
      if (!this.path) return
      this.length=durations.shift()??this.scale*film.durationSeconds
      stats.loads++
      setTimeout(()=>this.onloadedmetadata?.(),1)
    },
    remove(){this.isConnected=false;stats.cleanups++},
  }
  const ctx={canvas:{},clearRect(){},drawImage(){},getImageData(){
    return {data:[0,0,0,++stats.paints>transparent?255:0]}
  }}
  globalThis.document={body:{append(node){node.isConnected=true}},createElement(name){
    return name==='video'?v:{getContext:()=>ctx}
  }}
  const close=readFrames(film,959.5/30,(video,seconds)=>{
    assert.equal(video.scale,original ? 1 : printScale)
    assert.equal(video.currentTime,seconds*video.scale)
    stats.read.push([Math.floor(seconds*30),stats.paints])
    return stats.read.length===1 ? 958.5/30 : undefined
  },()=>stats.misses++)
  const run=ms=>{for(let i=0;i<ms;i+=5)t.mock.timers.tick(5)}
  return {stats,close,run,v}
}
test('an early seek and late pixels cannot spend each other’s retry budget', t=>{
  const {stats,run,v}=surface(t,{land:[.00175,32],transparent:3})
  run(3500)
  assert.deepEqual(stats.read,[[959,4],[958,5]])
  assert.equal(stats.loads,1)
  assert.equal(stats.misses,0)
  assert.equal(stats.cleanups,1)
  assert.equal(v.isConnected,false)
  run(16000)
  assert.equal(stats.misses,0)
})
test('a missing extended clock falls back once to the original with the same frame numbers',t=>{
  const {stats,run}=surface(t,{missing:true})
  run(3000)
  assert.deepEqual(stats.read,[[959,1],[958,2]])
  assert.equal(stats.cleanups,1)
  assert.equal(stats.misses,0)
})
test('a stale or invalid print clock retries the original before reading any picture',t=>{
  const {stats,run}=surface(t,{durations:[32],original:true})
  run(3000)
  assert.deepEqual(stats.read,[[959,1],[958,2]])
  assert.equal(stats.loads,2)
  assert.equal(stats.seeks,2)
  assert.equal(stats.cleanups,1)
  assert.equal(stats.misses,0)
})
test('if neither duration matches, no pictures are read and no load loops',t=>{
  const {stats,run}=surface(t,{durations:[NaN,5]})
  run(17000)
  assert.deepEqual(stats.read,[])
  assert.equal(stats.seeks,0)
  assert.equal(stats.loads,2)
  assert.equal(stats.misses,1)
  assert.equal(stats.cleanups,1)
})
test('a stuck renderer gets one reload and never supplies blank pixels',t=>{
  const {stats,run}=surface(t,{transparent:Infinity})
  run(17000)
  assert.deepEqual(stats.read,[])
  assert.equal(stats.loads,2)
  assert.equal(stats.misses,1)
  assert.equal(stats.cleanups,1)
})
test('legacy seek drift near the next picture is corrected before sampling',t=>{
  const {stats,run}=surface(t,{land:[959.36/30,959.2488/30,959.185/30]})
  run(2500)
  assert.equal(stats.seeks,5)
  assert.equal(stats.loads,1)
  assert.deepEqual(stats.read,[[959,1],[958,2]])
})
test('one stalled seek cannot consume the rest of a strip or supply the wrong frame',t=>{
  const {stats,run}=surface(t,{events:[-1],land:[.2]})
  run(4500)
  assert.deepEqual(stats.read,[[959,1],[958,2]])
  assert.equal(stats.loads,1)
  assert.equal(stats.misses,0)
  assert.equal(stats.cleanups,1)
})
test('a busy player gets a bounded retry without accepting late timestamps',t=>{
  const {stats,run}=surface(t,{land:Array(9).fill(959.19/30)})
  run(9000)
  assert.deepEqual(stats.read,[[959,1],[958,2]])
  assert.equal(stats.misses,0)
  assert.equal(stats.seeks,11)
  assert.equal(stats.loads,2)
})
test('a stalled reader is cleaned up even without seek events',t=>{
  const {stats,run}=surface(t,{events:Array(30).fill(-1)})
  run(17000)
  assert.deepEqual(stats.read,[])
  assert.equal(stats.misses,1)
  assert.equal(stats.cleanups,1)
  assert.ok(stats.seeks<=12)
})
test('closing a card cancels a delayed paint and all queued retries', t=>{
  const {stats,close,run}=surface(t,{transparent:4})
  run(250)
  assert.ok(stats.paints>0)
  close()
  const stopped=stats.paints
  run(20000)
  assert.equal(stats.paints,stopped)
  assert.equal(stats.cleanups,1)
  assert.equal(stats.misses,0)
  assert.deepEqual(stats.read,[])
})
