import test from 'node:test'
import assert from 'node:assert/strict'
import { playbill, pawPoint, fitLine, makeCode } from '../docs/loft/pass-print.js'
import { byStation } from '../docs/loft/programs.js'
import { readPad } from '../docs/loft/controller.js'

const root = 'https://llugaes.github.io/'
const play = root + '?play=steam-1030300&next=steam-1030300-pv.steam-4115450&bay=night-rain&wall=steam-4115450&still=blade-407&loop=1&screen=down'
const get = id => {
  const f = byStation.get(id)
  return f && { title:f.title, kind:f.src ? '实录' : '预告' }
}
test('票面、背面和扫码使用同一份节目顺序。墙上的游戏不占放映场次', () => {
  const bill = playbill(play,get)
  assert.deepEqual(bill.list.map(item=>item.kind),['实录','预告','实录'])
  assert.equal(bill.list[0].title, bill.list[1].title)
  assert.equal(bill.list[2].title,'影之刃零')
  assert.equal(bill.place,'窗前投影')
  assert.equal(bill.sky,'雨夜')
  assert.equal(bill.href,play)
  assert.ok(makeCode(bill.href).getModuleCount()>30)
})
test('日夜、雨天、相册、暂停和书架只从这次发出的票读取',()=>{
  for (const [bay,sky] of Object.entries({'day':'晴天',night:'月夜','day-rain':'雨天','night-rain':'雨夜'})) {
    const u=new URL(play)
    u.searchParams.set('bay',bay)
    u.searchParams.set('slide','steam-3567847603')
    u.searchParams.set('hold','1')
    u.searchParams.set('rack','steam-4115450.steam-1030300')
    u.hash='rack'
    const snapshot=playbill(u.href,get)
    assert.equal(snapshot.place,'投影相册')
    assert.equal(snapshot.sky,sky)
    assert.equal(snapshot.hold,true)
    assert.equal(snapshot.href,u.href)
  }
  const one=playbill(root+'?play=steam-4115450',get)
  assert.equal(one.place,'客厅电视')
  assert.equal(one.sky,'随客厅')
  assert.equal(one.list.length,1)
})
test('全部可播放节目都能单独出票，超长片单不能以截断二维码冒充完整清单',()=>{
  for (const id of byStation.keys()) {
    const bill=playbill(root+'?play='+id,get)
    assert.ok(bill.list[0].title)
  }
  const all=playbill(root+'?play='+[...byStation.keys()].join('.').replace('.','&next='),get)
  assert.equal(all.list.length,byStation.size)
  assert.equal(makeCode(all.href),null)
  assert.equal(playbill(root+'?play=psn-123',()=>({title:'试玩',kind:'游戏盒'})).list[0].kind,'游戏盒')
})
test('猫爪始终留在插画里，长标题按实测宽度保留完整字符',()=>{
  assert.deepEqual(pawPoint(320,210),[320,210])
  for (const a of [-1,0,70,360,1080,9999]) for(const b of [-60,0,300,560,1600]) {
    const [x,y]=pawPoint(a,b)
    assert.ok(x>=80 && x<=1120 && y>=80 && y<=490)
  }
  const width=s=>Array.from(s).length*10
  assert.equal(fitLine('甲乙🐈丁戊己',40,width),'甲乙🐈…')
  assert.equal(fitLine('空之轨迹',40,width),'空之轨迹')
})
test('标准手柄左摇杆按下取放映票，右摇杆仍负责慢放',()=>{
  const button = i=>readPad({buttons:Array.from({length:16},(_,k)=>({pressed:i===k})),axes:[]})
  assert.deepEqual([...button(10)],['pass'])
  assert.deepEqual([...button(11)],['slow'])
})
