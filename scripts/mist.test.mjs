import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readMist, writeMist, WindowPen, projectInk, letterBox } from '../docs/loft/mist.js?v=20'
import { plans } from '../docs/loft/compositions.js?v=15'

test('rain letter preserves lifts, a paw and the timing of a curve without storing the actual clock', () => {
  const pen = new WindowPen()
  pen.begin(.1, .9, 42356)
  pen.begin(.5, .25, 42606)
  pen.move(.5, .4, 42656)
  pen.move(.65, .55, 42781)
  pen.begin(1, 1, 88000)
  const seal = writeMist(pen.points)
  assert.match(seal, /^#mist=1[A-Za-z0-9_-]+$/)
  assert.deepEqual(readMist(seal),pen.points)
  assert.deepEqual(pen.points.map(p=>[p.kind,p.time]),[[2,0],[0,10],[1,12],[1,17],[2,137]])
  const box = [15,10,510,255]
  const frame = projectInk(readMist(seal),box,.375)
  assert.equal(frame.prints.length,1)
  assert.equal(frame.lines.length,2)
  assert.equal(frame.lines[0].end, frame.lines[1].from)
  assert.ok(frame.lines[1].x>frame.lines[0].x && frame.lines[1].x<15+510*.65)
  assert.equal(projectInk(pen.points,box,1).prints.length,1)
  assert.equal(projectInk(pen.points,box,3.5).prints.length,2)
  pen.undo()
  pen.undo()
  assert.equal(pen.points.length,1)
  pen.undo()
  assert.equal(writeMist(pen.points),'')
})
test('a pause before a paw or in a line stays a pause on a friend’s window', () => {
  const pen = new WindowPen()
  pen.begin(0, 0, 0)
  pen.move(.25, .5, 100)
  pen.move(.75, .5, 3100)
  pen.begin(.5, .5, 6100)
  const points = readMist(writeMist(pen.points))
  assert.deepEqual(points.map(p => p.time), [0,4,124,244])
  const glass = [0,0,255,255]
  assert.equal(projectInk(points,glass,2.9).lines.at(-1).x,64)
  assert.equal(projectInk(points,glass,6).prints.length,0)
  assert.equal(projectInk(points,glass,6.1).prints.length,1)
  for (let gap = 1; gap <= 3600; gap += 13) {
    const draft = new WindowPen()
    for (let i = 0; i < 20; i++) draft.begin(.3, .1, i * gap)
    assert.deepEqual(readMist(writeMist(draft.points)),draft.points)
    assert.ok(draft.points.at(-1).time <= 480)
  }
})
test('invalid fragments do not start a playback or claim another route', () => {
  const raw = (...bytes) => '#mist=1'+Buffer.from(bytes).toString('base64url')
  for (const bad of [null,'','#poster','#mist=1','#mist=1abc','#mist=2AAAA','#mist=1<>/?',
    raw(0,0,64),raw(0,0,0),raw(0,0,192),raw(0,0,129),raw(0,0,128,1,1,64),
    raw(0,0,128,1,1,191),raw(0,0,0,1,1,0),'#mist=1'+'A'.repeat(8000)]) {
    assert.deepEqual(readMist(bad),[],String(bad).slice(0,48))
  }
})
test('a full window can be undone and filled again, including pointer floods',()=>{
  const pen = new WindowPen()
  pen.begin(-.6,3,1000)
  for (let i=0;i<5000;i++) pen.move((i%20)/20,(i%13)/13,1000+i*21)
  assert.equal(pen.full,true)
  assert.ok(writeMist(pen.points).length<=968)
  assert.deepEqual(readMist(writeMist(pen.points)),pen.points)
  assert.equal(pen.points[0].x,0)
  assert.equal(pen.points[0].y,255)
  pen.undo()
  assert.equal(pen.full,false)
  for (let k=0;k<300;k++)pen.begin(.5,.5,2000+k*580)
  assert.equal(pen.points.length,20)
  assert.deepEqual(readMist(writeMist(pen.points)),pen.points)
})
test('each painting preserves the same aspect ratio and keeps a pen point clear of the frame',()=>{
  for (const plan of Object.values(plans)) {
    const [x,y,w,h]=letterBox(plan)
    assert.equal(w/h,2)
    assert.ok(x>plan.bounds[0] && y>plan.bounds[1])
    assert.ok(x+w<plan.bounds[0]+plan.bounds[2] && y+h<plan.track[1])
    const pen=new WindowPen()
    pen.begin(.5,.5,0)
    const {prints}=projectInk(pen.points,[x,y,w,h],1)
    assert.ok(Math.abs(prints[0].x-(x+w/2))<1.5)
    assert.equal(prints[0].side,-1)
  }
})
