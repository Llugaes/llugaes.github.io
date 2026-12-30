import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { cabinetBounds, detent, lastBeat, readBeat, reelName, strike, stretch, previewTimes } from '../docs/loft/pace.js'
import { channels } from '../docs/loft/programs.js?v=15'
import { stillFor } from '../docs/loft/stills.js?v=21'
import { readPad } from '../docs/loft/controller.js'
import { controllerTrack } from '../docs/loft/lounge.js'

test('手柄的每个位置都对应这段实录的一张图和一个有效帧号', async () => {
  let count=0
  for (const clip of channels) {
    if (!clip.inputs) {
      assert.equal(readBeat(clip,clip.gameId,'blade-1'),-1)
      continue
    }
    const name=reelName(clip)
    const sheet=await readFile(new URL('../docs/loft/replays/'+name+'-beats.webp',import.meta.url))
    assert.equal(sheet.subarray(12,16).toString(),'VP8 ')
    assert.equal(sheet.readUInt16LE(26),176*clip.inputs.length)
    assert.equal(sheet.readUInt16LE(28),100)
    for (const [i,t] of clip.inputs.entries()) {
      const link=name+'-'+(i+1)
      assert.equal(readBeat(clip,clip.gameId,link),i)
      assert.equal(readBeat(clip,'wrong',link),-1)
      assert.equal(lastBeat(clip.inputs,t+.1),i)
      assert.equal(lastBeat(clip.inputs,t-.2),Math.max(0,i-1))
      assert.ok(t>=.74 && t<clip.durationSeconds-.83)
      assert.equal(stillFor(clip,t).token,name+'-'+Math.floor(t*30+.00001))
      count++
    }
    for (const link of ['','blade-0',name+'-01',name+'-8','../../other','https://example.com'])
      assert.equal(readBeat(clip,clip.gameId,link),-1)
  }
  assert.equal(count,26)
})
test('出招前蓄力，画面最慢时压下右爪，松手恢复正常速度',()=>{
  const at=strike(0)
  assert.equal(at.rate,.25)
  assert.ok(at.push>.9 && strike(-.14).brace>.95)
  assert.ok(strike(.2).follow>.96)
  assert.deepEqual(strike(.9),{rate:1,brace:0,push:0,follow:0})
  for (let i=0;i<601;i++) {
    const d=i/300-1
    const rate=strike(d).rate
    assert.ok(rate>=.25 && rate<=1)
    assert.ok(Math.abs(rate-strike(d+.01).rate)<.025)
  }
  const hands=controllerTrack()
  assert.ok(hands({time:0,comboAge:9,pleased:0,strike:at.push}).right>1.25)
  assert.equal(stretch(.31,1,.25),.25)
  assert.equal(stretch(.31,.25,1),1)
})
test('最窄的柜格也不挡主机和相册，左右拨到尽头覆盖七个时刻',()=>{
  const r=cabinetBounds([333,1147,67,48],.34,0,0,96.9,123.6)
  assert.ok(r.left>=96.9 && r.left+r.width<=123.6 && r.width>26)
  assert.equal(detent(-104,110,6,29,0),-6)
  assert.equal(detent(95,210,3,29,0),3)
  assert.equal(detent(10,180,3,35,0),0)
  assert.equal(detent(19,180,3,35,1),1)
  assert.equal(detent(-160,180,0,35,-1),0)
  assert.equal(readPad({buttons:{11:{pressed:true}},axes:[]}).has('slow'),true)
  const stick={buttons:{11:{pressed:true}},axes:[0,0,-.87,0]}
  assert.deepEqual([...readPad(stick)],['slow'])
  assert.deepEqual([...readPad(stick,true)],['slow','ArrowLeft'])
})
test('不跨直播缓冲空隙，不跳到片尾触发下一盒',()=>{
  const v={duration:22,currentTime:11,seekable:{length:2,start:i=>i?10:0,end:i=>i?24:6}}
  assert.equal(previewTimes(v)(0),10)
  assert.ok(previewTimes(v)(24)<22)
  v.currentTime=8
  assert.equal(previewTimes(v),null)
  v.currentTime=3
  assert.ok(previewTimes(v)(88)<6)
  v.duration=Infinity
  assert.equal(previewTimes(v),null)
})
