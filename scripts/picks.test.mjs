
import test from 'node:test'
import assert from 'node:assert/strict'
import { unpack, seat, placeAt, resolveRow } from '../docs/loft/picks.js?v=26'

const row = Object.freeze(['steam-4115450','steam-1030300','steam-3259780','steam-4225980','psn-6003','switch-0100ff500e34a000'])
const game = 'steam-3920660'
const link = row.join('.')
test('分享书架只接受六个不同的本地游戏标识', () => {
  assert.deepEqual(unpack(link),row)
  for (const value of [null,'',undefined,{},link.split('.'),link+'.'+game,link.slice(1),
    row.slice(1).join('.'),link.replace(row[1],row[0]), link.replace(row[4],'steam-'),
    link.replace(row[1],'https://example.org'),link.replace(row[3],'psn-<svg>'),
    link.replace(row[1],'steam-'+ 'a'.repeat(116)),link+'%3D']) {
    assert.equal(unpack(value),null)
  }
})
test('36 种挪盒方式和六种替换都保持原来的格数、唯一性和撤销依据',()=>{
  row.forEach((item,i)=>{
    row.forEach((target,j)=>{
      const changed = seat(row,item,j)
      assert.equal(new Set(changed).size,6)
      assert.equal(changed[j],item)
      assert.equal(changed[i],target)
      assert.deepEqual(seat(changed,item,i),row)
    })
    const replaced = seat(row,game,i)
    assert.deepEqual(replaced,row.map((id,k)=>k===i?game:id))
    assert.notEqual(replaced,row)
  })
  for(const invalid of [-1,6,'4',null,undefined,NaN,.2]) assert.equal(seat(row,game,invalid),row)
})
test('窄书脊和放大后的封面按相同方向排列，两端容忍手指误差',()=>{
  for (const width of [22,49.2,123,700]) {
    const rect={left:10.23,width}
    row.forEach((_,i)=>assert.equal(placeAt(rect,rect.left+width*(i+.5)/6),i))
    assert.equal(placeAt(rect,rect.left-30),0)
    assert.equal(placeAt(rect,rect.left+width+20),5)
  }
})
test('影片和完整柜两次到达，整架切换，未知游戏不占用别人的槽位',()=>{
  const changed=seat(row,game,2), shared=seat(row,'switch-0100770008dd8000',0)
  const catalog=new Set(row)
  const lookup=id=>catalog.has(id)
  assert.equal(resolveRow(shared,changed,row,lookup),row)
  catalog.add(game)
  assert.equal(resolveRow(shared,changed,row,lookup),changed)
  catalog.add(shared[0])
  assert.equal(resolveRow(shared,changed,row,lookup),shared)
  assert.equal(resolveRow(null,changed,row,lookup),changed)
  assert.equal(resolveRow(null,null,row,lookup),row)
})
