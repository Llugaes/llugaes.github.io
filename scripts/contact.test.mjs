import test from 'node:test'
import assert from 'node:assert/strict'
import { channels } from '../docs/loft/programs.js?v=15'
import { readStill } from '../docs/loft/stills.js?v=21'
import { exposures } from '../docs/loft/contact.js'

test('每张实录卡都能取连续 25 帧，包括片头、片尾和花海与火场的剪接处',()=>{
  const clips=channels.filter(c=>c.inputs)
  assert.equal(clips.length,5)
  for (const clip of clips) {
    const name=clip.src.split('/').pop().split('.')[0]
    const count=Math.round(clip.durationSeconds*30)
    for (let i=0;i<count;i++) {
      const picture=readStill(clip.gameId,name+'-'+i)
      const {shots,focus,film}=exposures(picture)
      assert.equal(film,clip)
      assert.equal(shots.length,25)
      assert.equal(shots[focus].time,picture.time)
      assert.equal(shots[focus].n,i)
      assert.ok(shots[0].n>=0 && shots.at(-1).n<count)
      if (name==='blade') assert.ok(i<492 ? shots.at(-1).n<492 : shots[0].n>=492)
      for (const [k,shot] of shots.entries()) {
        assert.equal(shot.n,shots[0].n+k)
        assert.equal(shot.delay%10,0)
        assert.ok(shot.delay>=40)
        if (k!==focus) assert.ok(shot.delay<shots[focus].delay)
      }
    }
  }
})
test('胶片只允许已收录的实录帧，不能用图片、跨片编号或传入的网址替换',()=>{
  for (const p of [null,{}, {id:'steam-3567847603'}, {film:{gameId:'steam-4115450'},token:'silk-1'},
     {film:{gameId:'steam-4115450'},token:'blade-960'}, {film:{gameId:'steam-4115450'},token:'blade-01'}])
    assert.equal(exposures(p),null)
  const {film}=exposures({film:{gameId:'steam-4115450',src:'https://invalid.example'},token:'blade-0'})
  assert.equal(film.src,'./loft/replays/blade.mp4')
})
