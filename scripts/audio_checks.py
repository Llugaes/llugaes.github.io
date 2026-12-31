"""Measure the TV and pointer separately, upstream of the shared room output."""
from playwright.sync_api import expect

meter = r"""
{
  const bytes = new WeakMap(), names = new WeakMap(), edges = new WeakMap()
  const read = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = async function() {
    const data = await read.call(this)
    if (this.url.includes('/loft/sound/')) bytes.set(data,new URL(this.url).pathname.split('/').pop().slice(0,-4))
    return data
  }
  const decode = AudioContext.prototype.decodeAudioData
  AudioContext.prototype.decodeAudioData = async function(data,...args) {
    const name = bytes.get(data)
    const buffer = await decode.call(this,data,...args)
    if (name) names.set(buffer,name)
    return buffer
  }
  mix.voices = []
  mix.live = () => mix.voices.filter(row=>!row.done && row.name.startsWith('tv-') && row.name!=='tv-cuts')
  mix.film = () => document.querySelector('#tv-video')
  const wire = AudioNode.prototype.connect
  AudioNode.prototype.connect = function(out,...args) {
    edges.set(this,out)
    return wire.call(this,out,...args)
  }
  const play = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function(when,offset,length) {
    const name = names.get(this.buffer)
    if (name==='paws'||name?.startsWith('tv-')) {
      let last = this
      while (edges.has(last) && edges.get(last)!==mix.bus) last=edges.get(last)
      if (edges.get(last)!==mix.bus || edges.get(mix.bus)!==this.context.destination) throw Error(name+' detached')
      const node = this.context.createAnalyser()
      node.fftSize = 1024
      wire.call(last,node)
      const samples = new Float32Array(node.fftSize)
      const row = {name,offset,length,done:false,peak:0,clock:mix.film().currentTime,
         action:document.querySelector('[data-companion]').dataset.action, frame:document.querySelector('[data-companion]').dataset.frame}
      mix.voices.push(row)
      const timer = setInterval(()=>{
        node.getFloatTimeDomainData(samples)
        row.peak=Math.max(row.peak, ...samples.map(Math.abs))
        row.gain=edges.get(this).gain?.value
        row.rate=this.playbackRate.value
      },11)
      this.addEventListener('ended',()=>{clearInterval(timer);row.done=true;node.disconnect()})
    }
    return play.apply(this,arguments)
  }
}
"""


def sounding(p, clip):
    p.wait_for_function("""key=>{
        const a=mix.live(), v=mix.film()
        return !v.paused && !v.seeking && v.dataset.track===key && a.length===1 &&
          a[0].name==='tv-'+(key==='effects'?'air':key) && a[0].peak>.002 && mix.gain.value>.01 &&
          mix.samples.some(x=>x>.002) && mix.context.state==='running'
    }""",arg=clip,timeout=19000)
    row=p.evaluate("mix.live()[0]")
    if clip!='effects':
        assert abs(row['clock']-row['offset'])<.055,row
    return row


def stopped(p):
    p.wait_for_function("!mix.live().length && !mix.film().dataset.track",timeout=3200)
    p.wait_for_timeout(230)
    assert not p.evaluate('mix.live().length')


def native_track(p,qa,home):
    # Exercise the browser's own media decoder, including the cached WebKit
    # path that reports a zero frame counter and a stale initial seek time.
    p.add_init_script("""{
      const create=window.Audio
      window.speakers=[]
      window.Audio=function(url){
        const el=url?new create(url):new create()
        speakers.push(el)
        return el
      }
      window.inSync=key=>{
        const v=document.querySelector('#tv-video')
        const a=speakers.filter(s=>s.src.includes('/tv-') && !s.paused)
        return v.dataset.track===key && a.length===1 && a[0].src.endsWith('/tv-'+key+'.mp3') &&
          a[0].volume>0 && !a[0].muted && a[0].readyState>2 && Math.abs(v.currentTime-a[0].currentTime)<.14
      }
    }""")
    p.goto(home+'?motion=on&play='+qa.BLADE,wait_until='domcontentloaded')
    qa.movie(p,'blade')
    p.locator('.stereo').click()
    qa.ready(p,'tv')
    p.wait_for_function("inSync('blade')")
    p.locator('[data-tv-time]').fill('17.1')
    p.wait_for_function("inSync('blade') && document.querySelector('video').currentTime>17.8")
    p.locator('[data-tv-sound]').click()
    assert p.evaluate("!speakers.some(s=>s.src.includes('/tv-')&&!s.paused)")
    p.locator('[data-tv-sound]').click()
    p.wait_for_function("inSync('blade')")
    p.locator('[data-film=\"2\"]').click()
    qa.movie(p,'silk')
    p.wait_for_function("inSync('silk')")
    qa.log('PASS native MP3 decoder, cached seek, mute, restore and switch')


def television(p,qa,home,probe):
    if not p.evaluate("typeof AudioContext==='function'"):
        return native_track(p,qa,home)
    p.add_init_script(probe+meter)
    # The interaction harness seeds a pinned game in this tab.
    p.evaluate("sessionStorage.removeItem('loft-now-showing-v1')")
    p.goto(home,wait_until='domcontentloaded')
    qa.movie(p,'blade')
    expect(p.locator('[data-sound]')).to_have_attribute('aria-pressed','true')
    expect(p.locator('.framed img')).to_have_attribute('alt','空之轨迹 the 2nd 游戏挂画')
    p.mouse.move(726,245)
    p.wait_for_selector('html[data-player=active]')
    p.mouse.click(726,245)
    sounding(p,'blade')
    assert p.evaluate("!localStorage.getItem('loft-sound')")
    p.keyboard.down('v')
    p.wait_for_function("mix.film().playbackRate===.25 && mix.live()[0]?.rate===.25")
    p.wait_for_timeout(475)
    sounding(p,'blade')
    p.keyboard.up('v')
    p.wait_for_function("mix.film().playbackRate===1 && mix.live()[0]?.rate===1")
    p.locator('.stereo').click()
    qa.ready(p,'tv')
    sounding(p,'blade')
    p.locator('[data-tv-time]').fill('17.4')
    p.wait_for_function("mix.live().some(a=>a.offset>=17.32)")
    sounding(p,'blade')
    p.locator('[data-tv-play]').click()
    stopped(p)
    p.locator('[data-tv-time]').fill('8.7')
    stopped(p)
    p.locator('[data-tv-play]').click()
    row=sounding(p,'blade')
    assert 8.6<=row['offset']<9.15,row
    p.locator('[data-tv-volume]').fill('42')
    p.wait_for_function("Math.abs(mix.live()[0]?.gain-.42)<.005")
    p.locator('[data-tv-sound]').click()
    stopped(p)
    expect(p.locator('[data-tv-status]')).to_have_text('已静音')
    assert p.evaluate("mix.context.state==='running'&&!mix.film().paused")
    p.locator('[data-tv-sound]').click()
    sounding(p,'blade')
    expect(p.locator('[data-tv-volume]')).to_have_value('42')
    levels={}
    for index,clip in enumerate(['blade','silk','sora','sword','duel'],1):
        p.locator('[data-film="'+str(index)+'"]').click()
        qa.movie(p,clip)
        row=sounding(p,clip)
        levels[clip]=round(row['peak'],4)
        expect(p.locator('[data-tv-status]')).to_have_text('画面拟音' if clip=='duel' else '实录原声')
    for index in [1,5,3,4,2]:
        p.locator('[data-film="'+str(index)+'"]').click()
    qa.movie(p,'silk')
    sounding(p,'silk')
    p.locator('[data-snap]').click()
    p.wait_for_selector('.fresh-print')
    sounding(p,'silk')
    p.locator('.fresh-print').click()
    qa.ready(p,'poster')
    stopped(p)
    p.locator('.portrait-wall > a').click()
    qa.ready(p,'tv')
    sounding(p,'silk')
    qa.close(p)
    sounding(p,'silk')
    p.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
    stopped(p)
    p.wait_for_function("mix.context.state==='suspended'")
    p.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    sounding(p,'silk')
    p.locator('[data-sound]').click()
    stopped(p)
    p.reload(wait_until='domcontentloaded')
    qa.movie(p,'silk')
    p.mouse.click(750,250)
    expect(p.locator('[data-sound]')).to_have_attribute('aria-pressed','false')
    assert p.evaluate("!mix.context && !mix.voices.length")
    p.locator('.stereo').click()
    qa.ready(p,'tv')
    p.locator('[data-tv-sound]').click()
    sounding(p,'silk')
    expect(p.locator('[data-tv-volume]')).to_have_value('42')
    qa.log('PASS metered TV, default, V, seek, pause, volume, mute, retune, poster, hidden and saved preferences',levels)


def queue(p,qa,home,probe):
    p.add_init_script(probe+meter+r"""
    {
      const request=window.fetch
      window.upcoming=[]
      window.fetch=async (...args)=>{
        if(!String(args[0]).endsWith('tv-sword.mp3'))return request(...args)
        upcoming.push(mix.film().currentSrc.split('/').pop())
        const r=await request(...args)
        await new Promise(done=>setTimeout(done,900))
        return r
      }
    }
    """)
    # Firefox can already have played the harness's initial Blade visit.
    # Count requests from the actual three-title invitation, including loads
    # which might be fulfilled from the HTTP cache.
    begin=len(p.requests)
    p.goto(home+'?motion=on&play='+qa.SILK+'&next=steam-3974650.steam-4115450&hold=1',wait_until='domcontentloaded')
    qa.movie(p,'silk')
    p.keyboard.press('Shift')
    sounding(p,'silk')
    p.evaluate("async()=>{window.queueCheck=await import('./loft/furniture.js?v=39')}")
    p.evaluate("mix.film().currentTime=mix.film().duration-7.9")
    p.wait_for_timeout(500)
    assert not p.evaluate('upcoming.length')
    p.locator('.stereo').click()
    qa.ready(p,'tv')
    p.locator('[data-tv-play]').click()
    stopped(p)
    p.evaluate("queueCheck.lineup.hold(false)")
    p.locator('[data-tv-time]').fill('16.1')
    p.wait_for_timeout(370)
    assert not p.evaluate('upcoming.length')
    p.locator('[data-tv-sound]').click()
    p.locator('[data-tv-play]').click()
    p.wait_for_timeout(450)
    assert not p.evaluate('upcoming.length')
    p.locator('[data-tv-sound]').click()
    sounding(p,'silk')
    p.wait_for_function("upcoming.length===1",timeout=2400)
    assert p.evaluate("upcoming[0]==='silk.mp4'")
    assert not any('tv-blade.mp3' in u for u in p.requests[begin:])
    p.wait_for_timeout(1350)
    sounding(p,'silk')
    assert p.evaluate("!mix.voices.some(r=>r.name==='tv-sword')")
    p.wait_for_function("mix.film().currentSrc.endsWith('/sword.mp4')",timeout=10000)
    row=sounding(p,'sword')
    assert p.evaluate("upcoming.length===1") and row['offset']<.3,row
    assert not any('tv-blade.mp3' in u for u in p.requests[begin:])
    assert not p.evaluate("mix.voices.some(r=>r.name==='tv-blade')")
    qa.log('PASS prepared only the next track, no early playback, respecting hold, pause and mute',row['offset'])


def interruptions(p,qa,home,probe):
    """Hold the first response across a channel change, then fail two loads."""
    p.add_init_script(probe+meter+r"""
    {
      const original=window.fetch
      window.attempts=0
      window.fetch=async (...args)=>{
        if(!String(args[0]).endsWith('tv-blade.mp3'))return original(...args)
        attempts++
        if(attempts===1){
          const response=await original(...args)
          await new Promise(ok=>window.releaseFirst=ok)
          return response
        }
        if(attempts<=3)return new Response('',{status:503})
        return original(...args)
      }
    }
    """)
    p.goto(home+'?motion=on&play='+qa.BLADE,wait_until='domcontentloaded')
    qa.movie(p,'blade')
    p.locator('.stereo').click()
    qa.ready(p,'tv')
    p.wait_for_function('!!window.releaseFirst')
    p.locator('[data-film="2"]').click()
    sounding(p,'silk')
    p.evaluate("releaseFirst()")
    p.wait_for_timeout(750)
    assert p.evaluate("attempts===1 && mix.voices.every(a=>a.name!=='tv-blade')")
    sounding(p,'silk')
    # Reload to start with an empty decoded-buffer cache.
    p.add_init_script("window.addEventListener('DOMContentLoaded',()=>{window.attempts=1})")
    p.goto(home+'?motion=on&play='+qa.BLADE,wait_until='domcontentloaded')
    qa.movie(p,'blade')
    p.locator('.stereo').click()
    qa.ready(p,'tv')
    p.wait_for_function('attempts===3')
    expect(p.locator('[data-tv-status]')).to_have_text('点喇叭重试')
    stopped(p)
    p.locator('[data-tv-sound]').click()
    row=sounding(p,'blade')
    assert p.evaluate("attempts===4") and row['offset']>1.4,row
    qa.log('PASS ignored late audio, automatic retry, manual retry at current clock',row['offset'])


def paws(p,qa,home,probe):
    p.add_init_script(probe+meter)
    p.goto(home+'?motion=on&play='+qa.BLADE,wait_until='domcontentloaded')
    qa.movie(p,'blade')
    p.mouse.move(705,260)
    p.wait_for_selector('html[data-player=active]')
    p.keyboard.press('Shift')
    sounding(p,'blade')
    x,y=705,260
    for key,action,index in [('left','left','8'),('right','right','8'),('middle','both','10'),('wheel','roll','0')]:
        p.evaluate('mix.voices=mix.voices.filter(a=>a.name!=="paws")')
        if key=='wheel':
            p.mouse.wheel(0,240)
        else:
            p.mouse.click(x,y,button=key)
        p.wait_for_function("""act=>mix.voices.some(a=>a.name==='paws' && a.action===act && a.peak>.008)""",arg=action)
        p.wait_for_timeout(750)
        rows=p.evaluate("mix.voices.filter(a=>a.name==='paws')")
        assert len(rows)==1 and rows[0]['done'] and rows[0]['frame']==index,rows
        qa.log('PASS cursor',action,'frame',index,'peak',round(rows[0]['peak'],4))
    p.mouse.move(320,336,steps=42)
    p.wait_for_function("mix.voices.some(a=>a.name==='paws'&&['walk','run'].includes(a.action)&&a.peak>.001)")
    p.evaluate("mix.voices=mix.voices.filter(a=>a.name!=='paws')")
    p.locator('[data-lamp]').click()
    p.wait_for_function("mix.voices.some(a=>a.name==='paws'&&a.action==='left'&&a.peak>.008)")
    p.locator('[data-sound]').click()
    p.wait_for_function("mix.context.state==='suspended'")
    n=p.evaluate('mix.voices.length')
    p.mouse.click(x,y)
    p.wait_for_timeout(600)
    p.mouse.wheel(0,-310)
    p.wait_for_timeout(680)
    assert n==p.evaluate('mix.voices.length')
    qa.log('PASS steps, control hit, no new sounds after master mute')
