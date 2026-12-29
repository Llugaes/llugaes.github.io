import test from 'node:test'
import assert from 'node:assert/strict'
import { timetable, markAt, bridgePosition, memento } from '../docs/loft/timetable.js'
import { habits } from '../docs/loft/habits.js'

const stop = id => ({ id, game:{id:'steam-1',title:'甲'}, href:'#written='+id })
const rows = [
  {date:'2026-01-01', items:[stop('steam-1')]},
  {date:'2024-09-14', items:[{...stop('photo'),shot:{}}]},
  {date:'2022-10-02', items:[stop('steam-1-edition-1'),stop('steam-2')]},
  {date:'2022-10-03', items:[stop('steam-3')]},
  {date:'2025-02-29', items:[stop('invalid')]},
]
test('票背按版次摘录，先拿当天的照片，只能换成同一盒里的照片',()=>{
  const before={id:'first',date:'2022-04-12'}
  const same={id:'second',date:'2022-03-05'}
  const item={text:'第一版。\n[spoiler]结尾[/spoiler]',game:{excerpt:'摘要',shots:[before,same]}}
  const picked=memento(item,same.date)
  assert.equal(picked.lead,'第一版。')
  assert.equal(picked.excerpt,false)
  assert.deepEqual(picked.prints,[same,before])
  assert.equal(picked.shot,same)
  assert.equal(memento(item,same.date,'first').shot,before)
  assert.equal(memento(item,same.date,'other-game').shot,same)
  assert.deepEqual(item.game.shots,[before,same])
  const note=memento({game:{excerpt:'摘要'}},same.date)
  assert.equal(note.lead,'摘要')
  assert.equal(note.excerpt,true)
  assert.equal(note.shot,undefined)
})
test('按原评测日期排站，保留同日与不同版次，跳过纯截图和无效日期',()=>{
  const t=timetable(rows)
  assert.deepEqual(t.years.map(y=>y.label),['2022','2026'])
  assert.equal(rows[0].date,'2026-01-01')
  assert.equal(t.stops.length,4)
  assert.equal(t.stops[0].day,'#calendar=2022-10-02-steam-1-edition-1')
  assert.equal(t.byId.get('steam-1').index,3)
  assert.equal(t.byId.get('steam-1-edition-1').href,'#written=steam-1-edition-1')
})
test('换年时保留当年第几篇，到头可以回绕，空表和单一站点仍可用',()=>{
  const {stops,move}=timetable(rows)
  assert.equal(move(stops[0],'ArrowLeft'),stops[3])
  assert.equal(move(stops[3],'ArrowRight'),stops[0])
  assert.equal(move(stops[2],'ArrowDown'),stops[3])
  assert.equal(move(stops[3],'ArrowUp'),stops[0])
  assert.equal(move(null,'Home'),stops[0])
  assert.equal(move(null,'End'),stops[3])
  assert.equal(timetable([]).move(null,'Home'),null)
  const single=timetable([rows[0]])
  assert.equal(single.move(single.stops[0],'ArrowUp'),single.stops[0])
})
test('不同宽度都能按站点停靠，越出铁轨后仍停在首末站',()=>{
  for(const width of [84,228,316,680]){
    for(let i=0;i<10;i++) assert.equal(markAt(22+width*i/9,22,width,10),i)
    assert.equal(markAt(-100,22,width,10),0)
    assert.equal(markAt(2000,22,width,10),9)
  }
  assert.equal(bridgePosition(0,1),0)
  assert.equal(bridgePosition(0,10),-77)
  assert.equal(bridgePosition(9,10),77)
})
test('列车停靠不碰昼夜、按键时钟，放开后沿刚才的方向继续',()=>{
  for(const dir of [1,-1]){
    for(const dest of [-77,0,77]){
      const cat=habits(0,()=>.5)
      cat.park(dest,dir)
      cat.switchTo(1)
      let end
      for(let i=0;i<100;i++)end=cat.step(.02)
      assert.equal(end.light,1)
      assert.equal(end.train.pos,dest)
      assert.ok(end.glance>.9)
      assert.equal(end.train.direction,dir)
      cat.park()
      const next=cat.step(.02)
      assert.ok(Math.abs(next.train.pos-(dest-dir*.865))<.00001)
      assert.ok(Math.abs(next.time-2.02)<.001)
    }
  }
})
