import test from 'node:test'
import assert from 'node:assert/strict'
import { routing } from '../docs/loft/collection.js'
import { byStation } from '../docs/loft/programs.js?v=15'
import { readStill } from '../docs/loft/stills.js?v=21'
import { address, photos, wrap, seal, mailLink, readMail, sailing, sendPrint, freshPrint } from '../docs/loft/postage.js'

test('only catalogue photo keys or matching local clips, never links or arbitrary frames',()=>{
  const picture={id:'steam-3567847603'}
  assert.equal(mailLink(picture),'#post=steam-3567847603')
  assert.equal(readMail(picture.id,2).ink.style,2)
  for(const style of [0,1,2]) for(const x of [208,800,1592]) for(const y of [215,466,850]) {
    const ink=seal(style,x,y)
    const link=mailLink(picture,ink)
    const route=routing(link)
    assert.equal(route.kind,'post')
    assert.deepEqual(readMail(route.id).ink,ink)
  }
  assert.equal(routing('#post'),null)
  for(const value of ['steam-11-at-blade-35','steam-4115450-at-silk-4','steam-4115450-at-blade-960',
    'steam-4115450-at-blade-0-pv','steam-1030300-at-silk-02','steam-2-ink-0-0208-300',
    'steam-11-ink-2-200-850','steam-11-ink-2-1593-320','steam-1-ink-1-208-851',
    'steam-1-ink-3-500-500','https://cdn','../not-a-print','psn-1','',null]) assert.equal(readMail(value),undefined)
  assert.deepEqual(seal(-1,2000,-1),{style:2,x:1592,y:215})
  assert.deepEqual(seal(3,0,1000),{style:0,x:208,y:850})
})
test('every frame of the five replays can be printed and recovered',()=>{
  const shots=[...byStation.values()].filter(s=>s.src)
  assert.equal(shots.length,5)
  for (const show of shots) {
    const key=show.src.split('/').at(-1).split('.')[0]
    const total=Math.round(30*show.durationSeconds)
    for(let n=0;n<total;n++) {
      const still=readStill(show.gameId,key+'-'+n)
      const ink=seal(n,n%1593,n%851)
      const route=routing(mailLink(still,ink))
      assert.deepEqual(readMail(route.id),{key:show.gameId,still,ink})
    }
  }
})
test('holding a print does not serialize or retain pixels, even on a failed handoff',()=>{
  const still={...readStill('steam-4115450','blade-372'),url:'local-image-data'}
  const other=readStill('steam-4115450','blade-373')
  assert.throws(()=>sendPrint((link,source)=>{
    assert.equal(link,'#post='+address(still))
    assert.equal(source,'boat')
    assert.equal(freshPrint(other),null)
    assert.equal(freshPrint(still).url,still.url)
    throw Error('interrupted')
  },still,'boat'),/interrupted/)
  assert.equal(freshPrint(still),null)
})
test('the line follows the exact album order, including ties and wrapping',()=>{
  const shots=['1','3','2','4'].map((x,i)=>({id:'steam-'+x,date:i===3?'2026-12-24':'2026-12-11'}))
  const list=photos([{shots},{shots:[{id:'file.html',date:'2026-12-25'}]}])
  assert.deepEqual(list.map(s=>s.id),['steam-4','steam-1','steam-3','steam-2'])
  assert.equal(list[wrap(-5,list.length)],shots[2])
  assert.equal(wrap(41,4),1)
  assert.equal(wrap(9,0),0)
  assert.equal(shots[0].id,'steam-1')
})
test('boat, button and flag share a clock through holds, docking and long pauses',()=>{
  for(const plan of [{boat:[627,449,380]},{boat:[485,666,280]},{boat:[140,827,303]}]) {
    const sail=sailing()
    const [x,,width]=plan.boat
    const start=sail(0,plan)
    assert.equal(start.x,x+4.25/23*width)
    const held=sail(4,plan,true)
    assert.equal(held.x,sail(410,plan,true).x)
    assert.equal(sail(450,plan).x,held.x)
    assert.ok(sail(451,plan).x>held.x)
    assert.equal(sail(465,plan).visible,false)
    assert.equal(sail(465,plan,false,true).x,x+width*.48)
    assert.equal(sail(470,plan,false,true).x,x+width*.48)
    assert.ok(Math.abs(sail(474,plan).pos-.48)<1e-10)
    assert.ok(sail(475,plan).pos>.48)
  }
})
