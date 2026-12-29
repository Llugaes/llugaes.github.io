"""Real inputs and decoded audio for the optional interactive loft checks."""
from pathlib import Path
from playwright.sync_api import expect
import re
from urllib.parse import parse_qs, urlsplit


def center(page, target):
    r = page.locator(target).bounding_box()
    assert r, target
    return r['x'] + r['width']/2, r['y'] + r['height']/2


def pointer(page, source, target, cancel=False, dest=None, touch=False, hold=False):
    x, y = center(page, source)
    u, v = target if isinstance(target, tuple) else center(page, target)
    if touch:
        session = page.context.new_cdp_session(page)

        def finger(kind, x, y):
            points = [] if kind == 'touchEnd' else [{'x':x, 'y':y, 'id':1}]
            session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))

        finger('touchStart',x,y)
        if hold:
            page.wait_for_timeout(500)
        for i in range(1,13):
            finger('touchMove',x+(u-x)*i/12,y+(v-y)*i/12)
    else:
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(u,v,steps=11)
    expect(page.locator('.carried-edition')).to_be_visible()
    if not cancel:
        expect(page.locator(target)).to_have_class(re.compile(r'\bwaiting\b'))
    if dest:
        page.wait_for_timeout(460)
        page.screenshot(path=dest)
    if cancel:
        page.keyboard.press('Escape')
    if touch:
        finger('touchEnd',u,v)
        session.detach()
    else:
        page.mouse.up()
    page.wait_for_function("!document.querySelector('.waiting,[data-passing],[data-carrying],.carried-edition,[data-lifting]')")


# Tap the actual mix bus. A decoded buffer or a click handler alone does not
# prove sound made it through the gain nodes to the output.
probe = r"""
window.mix = { samples:[], starts:[] }
const connect = AudioNode.prototype.connect
AudioNode.prototype.connect = function (node,...rest) {
  const r = connect.call(this,node,...rest)
  if (node === this.context.destination && this instanceof GainNode) {
    mix.context = this.context
    mix.gain = this.gain
    const meter = mix.meter = this.context.createAnalyser()
    meter.fftSize = 2048
    connect.call(this,meter)
    const out = new Float32Array(meter.fftSize)
    setInterval(()=>{
      if (mix.context.state !== 'running') return
      meter.getFloatTimeDomainData(out)
      mix.samples.push(Math.sqrt(out.reduce((a,b)=>a+b*b,0)/out.length))
    },23)
  }
  return r
}
const start = AudioBufferSourceNode.prototype.start
AudioBufferSourceNode.prototype.start = function(when,offset,duration) {
  mix.starts.push([this.loop,offset,duration, this.buffer?.duration])
  return start.apply(this,arguments)
}
"""


def exercise(qa, browser, home, dest=None, only=''):
    if dest:
        Path(dest).mkdir(parents=True,exist_ok=True)

    def picture(tag):
        return dest/(tag+'.png') if dest else None

    def new(touch=False,reduced=False):
        p = qa.visit(browser,home,390 if touch else 1440,844 if touch else 900,
                     'reduce' if reduced else 'no-preference',touch,
                     '?play='+qa.BLADE if reduced else '?motion=on&play='+qa.BLADE)
        p.evaluate("async()=>{window.libraryCheck=await import('./loft/furniture.js?v=17')}")
        p.wait_for_function("libraryCheck.lookup('steam-1030300')?.shots.length > 0")
        return p

    def audio(page):
        page.add_init_script(probe)
        page.reload(wait_until='domcontentloaded')
        page.wait_for_selector('[data-sound]')
        qa.movie(page,'blade')
        assert not [u for u in page.requests if '/loft/sound/' in u]
        page.locator('[data-headphones]').click()
        page.wait_for_function("mix.samples.some(x=>x>.002) && mix.starts.filter(x=>x[0]).length===2")
        expect(page.locator('[data-sound]')).to_have_attribute('aria-pressed','true')
        page.locator('[data-sound]').hover()
        page.wait_for_selector('.speaker label',state='attached')
        page.locator('[data-volume]').press('Home')
        page.wait_for_function("mix.context.state==='suspended'")
        assert page.evaluate("mix.gain.value<.005 && document.querySelector('[data-volume]').value=='0'")
        page.locator('[data-volume]').press('End')
        page.locator('[data-volume]').press('PageDown')
        page.wait_for_function("mix.context.state==='running' && Math.abs(mix.gain.value-.90)<.005")
        page.locator('[data-headphones]').hover()
        page.mouse.wheel(0,80)
        page.wait_for_function("Math.abs(mix.gain.value-.86)<.006")
        page.mouse.move(730,245)
        page.wait_for_selector('html[data-player=active]')
        page.mouse.click(730,245)
        page.wait_for_function("mix.starts.some(x=>x[1]===0 && x[2]===1.9)")
        page.wait_for_function("mix.starts.some(x=>x[1]===2 && x[2]===.27)")
        page.mouse.click(770,245,button='right')
        page.wait_for_function("mix.starts.some(x=>x[1]===2.37)")
        for sel,pose in [('[data-pet]','purr'),('[data-pad]','burst')]:
            page.mouse.move(*center(page,sel))
            page.mouse.down()
            page.wait_for_timeout(1810)
            expect(page.locator('.lounger')).to_have_attribute('data-pose',pose,timeout=200)
            page.mouse.up()
        page.locator('[data-lamp]').click()
        page.mouse.click(730,245)
        page.wait_for_function("mix.starts.some(x=>x[1]===3.12)")
        page.mouse.click(715,464)
        page.wait_for_function("mix.starts.some(x=>x[1]===4.89)")
        page.locator('[data-weather]').click()
        page.wait_for_function("mix.starts.filter(x=>x[0]).length===3")
        page.wait_for_selector('canvas[data-sky=rain]')
        page.locator('.line-stop').click()
        page.locator('.ticket footer button').click()
        page.wait_for_timeout(410)
        page.keyboard.press('Escape')
        qa.apartment(page)
        page.locator('.tea').click()
        qa.ready(page,'written')
        qa.close(page)
        for stamp in [7.799,.404,2.162,2.537,3.178,4.24]:
            page.wait_for_function("s=>mix.starts.some(x=>x[1]===s)",arg=stamp,timeout=3000)
        # Some headless builds keep all pages foreground. Exercise the visibility
        # callback deterministically instead of inferring sleep from a timer.
        page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true}); document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_function("mix.context.state==='suspended'")
        page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_function("mix.context.state==='running' && mix.gain.value>.84")
        audio = page.evaluate("""()=>({peakRMS:Math.max(...mix.samples),level:mix.gain.value,beds:mix.starts.filter(x=>x[0]).length,
                     offsets:[...new Set(mix.starts.map(x=>x[1]))]})""")
        page.reload(wait_until='domcontentloaded')
        page.wait_for_selector('[data-headphones]')
        assert page.evaluate('!mix.context')
        expect(page.locator('[data-sound]')).to_have_attribute('aria-pressed','true')
        page.locator('[data-pet]').click()
        page.wait_for_function("mix.samples.some(x=>x>.002)&&mix.gain.value>.84")
        page.locator('[data-sound]').click()
        page.wait_for_function("mix.context.state==='suspended'")
        qa.log('PASS real Web Audio output, rain, pet, pad, ticket, volume, hidden callback, saved level', audio)

    def move(page):
        blade = '.painted-rack [data-game="steam-4115450"]'
        silk = '.painted-rack [data-game="steam-1030300"]'
        qa.movie(page,'blade')
        pointer(page,silk,'.framed',dest=picture('wall-drop'))
        qa.apartment(page)
        expect(page.locator('.framed')).to_have_attribute('data-game',qa.SILK)
        expect(page.locator('.panorama')).to_have_attribute('data-showing',qa.BLADE)
        qa.movie(page,'blade')
        old = page.locator('.framed img').get_attribute('src')
        page.locator('.framed').hover()
        page.mouse.wheel(0,86)
        expect(page.locator('.framed img')).not_to_have_attribute('src',old)
        qa.movie(page,'blade')
        pointer(page,silk,'.console-slot',True)
        qa.apartment(page)
        qa.movie(page,'blade')
        pointer(page,silk,'.stereo')
        qa.apartment(page)
        qa.movie(page,'silk')
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        page.wait_for_function('document.querySelector("video").paused')
        qa.close(page)
        pointer(page,'.floor-case','.console-slot')
        qa.movie(page,'silk')
        pointer(page,blade,'[data-pad]')
        case = qa.open_box(page,qa.BLADE)
        case.get_by_role('button',name='放回游戏柜').click()
        qa.apartment(page)
        assert page.evaluate("history.state?.loftRoomsPanel===undefined")
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        search = page.locator('.search-spine input')
        search.fill('steam-3259780')
        pointer(page,'.case-preview',(750,413),True)
        qa.ready(page,'shelf')
        expect(search).to_have_value('steam-3259780')
        pointer(page,'.case-preview','.tea',dest=picture('read-drop'))
        qa.ready(page,'written')
        expect(page.locator('.handwritten h3')).to_have_text(re.compile('共鸣'))
        page.locator('.loft-panel-backstep').click()
        qa.ready(page,'shelf')
        search.fill(qa.BLADE)
        pointer(page,'.case-preview','.console-slot',dest=picture('shelf-drop'))
        qa.apartment(page)
        qa.movie(page,'blade')
        expect(page.locator('.framed')).to_have_attribute('data-game',qa.SILK)
        page.locator('.camera-roll').click()
        qa.ready(page,'frames')
        page.locator('.contact-strip button[aria-label*="丝之歌"]').first.click()
        photo = page.locator('.print-face img').get_attribute('src')
        pointer(page,'.print-card','.framed',dest=picture('album-drop'))
        qa.apartment(page)
        expect(page.locator('.framed img')).to_have_attribute('src',photo)
        qa.movie(page,'blade')
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.framed img')).to_have_attribute('src',photo)
        qa.movie(page,'blade')
        qa.log('PASS shelf, album and rug, Escape, game on controller, reading, same game resume and independent wall')

    def touch(page):
        qa.movie(page,'blade')
        page.locator('[data-explore]').tap()
        expect(page.locator('.room-map')).to_contain_text('横滑换台')
        page.locator('[data-view]').tap()
        page.wait_for_selector('html[data-resting]')
        assert page.locator('.restore-room').evaluate('a=>Number(getComputedStyle(a).opacity)>.5')
        page.locator('.restore-room').tap()
        expect(page.locator('.mast.over')).to_be_visible()
        page.locator('.collection').tap()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(qa.SILK)
        pointer(page,'.case-preview','.stereo',touch=True,dest=picture('phone-carry'))
        qa.apartment(page)
        qa.movie(page,'silk')
        pointer(page,'.floor-case','.framed',touch=True)
        expect(page.locator('.framed')).to_have_class(re.compile('landscape-print'))
        page.locator('[data-weather]').tap()
        page.wait_for_selector('[data-sky=rain]')
        page.locator('[data-weather]').tap()
        page.wait_for_selector('[data-sky=rain]',state='detached')
        page.locator('[data-sound]').tap()
        page.wait_for_function("getComputedStyle(document.querySelector('.speaker label')).opacity==='1'")
        page.touchscreen.tap(130,311)
        page.wait_for_function("getComputedStyle(document.querySelector('.speaker label')).opacity==='0'")
        qa.log('PASS real touch events, cabinet to TV, hanging, rain and transient audio control')

    def still(page):
        assert page.locator('html').get_attribute('data-motion')=='off'
        assert not page.locator('[data-weather]').is_visible()
        assert page.evaluate('document.querySelector("video").paused')
        page.locator('.console-slot').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(qa.BLADE)
        page.locator('[data-insert]').click()
        qa.apartment(page)
        qa.movie(page,'blade')
        page.eval_on_selector('video','v=>v.currentTime=v.duration-.42')
        page.wait_for_function('document.querySelector("video").ended')
        assert page.evaluate('document.querySelector("video").paused && document.documentElement.dataset.motion==="off"')
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        qa.movie(page,'blade')
        qa.close(page)
        page.wait_for_function('document.querySelector("video").paused')
        qa.log('PASS reduced motion stays still, requested video plays once, explicit replay works')

    def network(page):
        qa.movie(page,'blade')
        key = 'steam-1245620'
        url = page.evaluate("""async id=>(await import('./loft/programs.js?v=15')).byId.get(id).hlsURL""",key)
        other = url.replace('.akamai.', '.fastly.') if '.akamai.' in url else url.replace('.fastly.', '.akamai.')
        def lost(r):
            r.fulfill(status=404,headers={'access-control-allow-origin':'*'},body='not found')
        page.route(url,lost)
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(key)
        page.locator('[data-insert]').click()
        qa.apartment(page)
        page.wait_for_function("v=>document.querySelector('.panorama').dataset.showing===v",arg=key)
        qa.movie(page)
        assert url in page.requests and other in page.requests, qa.track(page)
        qa.coupled(page,key)
        page.wait_for_function("document.querySelector('.screen-light').style.color.startsWith('rgb')")
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        expect(page.locator('[data-cycle]')).to_have_attribute('aria-pressed','false')
        page.locator('[data-skip="1"]').click()
        expect(page.locator('.panorama')).to_have_attribute('data-channel','0')
        page.locator('[data-film="0"]').click()
        page.locator('[data-film="1"]').click()
        page.locator('[data-film="2"]').click()
        qa.movie(page,'silk')
        page.wait_for_timeout(800)
        qa.movie(page,'silk')
        qa.log('PASS 404 on primary, same game on alternative CDN, quick retune to owned recording')
        qa.close(page)
        page.route(other,lost)
        # Fail the first manifest while the rug box temporarily covers the TV.
        # Both endpoints must keep the requested game, even after both fail.
        page.unroute(url,lost)
        hold = []
        page.route(url,lambda r:hold.append(r))
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(key)
        page.locator('[data-insert]').click()
        qa.apartment(page)
        page.locator('.floor-case').hover()
        page.wait_for_selector('.panorama[data-edition]')
        assert len(hold)==1
        lost(hold[0])
        page.wait_for_timeout(430)
        assert page.requests.count(other)==1
        page.mouse.move(761,366)
        page.wait_for_selector('.television-glass[data-signal="点电视重试"]',timeout=16000,state='attached')
        assert page.requests.count(other)==2
        qa.coupled(page,key)
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        expect(page.locator('[data-tv-play]')).to_have_text('重试播放')
        page.unroute(url)
        page.unroute(other)
        page.locator('[data-tv-play]').click()
        qa.movie(page)
        qa.coupled(page,key)
        qa.log('PASS deferred CDN recovery behind a lifted case, dual failure stays on game and manual retry decodes')

    def pad(page):
        qa.movie(page,'blade')
        page.evaluate("""()=>{
          const pad=window.controllerCheck={index:0,connected:true,mapping:'standard',axes:[0,0],
            buttons:Array.from({length:16},()=>({pressed:false}))}
          Object.defineProperty(navigator,'getGamepads',{value:()=>pad.connected?[pad]:[]})
          window.dispatchEvent(new Event('gamepadconnected'))
        }""")
        page.wait_for_selector('.controller-hint')
        def press(index, ms=117):
            page.evaluate("i=>controllerCheck.buttons[i].pressed=true",index)
            page.wait_for_timeout(ms)
            page.evaluate("i=>controllerCheck.buttons[i].pressed=false",index)
            page.wait_for_timeout(91)
        press(3)
        qa.apartment(page)
        press(9)
        expect(page.locator('.stereo')).to_have_attribute('data-pointed','')
        press(3,650)
        qa.ready(page,'shelf')
        first=page.locator('[data-pick][aria-pressed=true]').get_attribute('data-pick')
        press(15)
        expect(page.locator('[data-pick][aria-pressed=true]')).not_to_have_attribute('data-pick',first)
        press(14)
        expect(page.locator('[data-pick][aria-pressed=true]')).to_have_attribute('data-pick',first)
        press(0,450)
        f=qa.open_box(page,first)
        press(15)
        press(0,600)
        expect(f.locator('.bench')).to_have_attribute('data-holding','media')
        press(0)
        qa.apartment(page)
        qa.movie(page,'blade')
        press(5)
        qa.movie(page,'silk')
        press(0)
        qa.ready(page,'tv')
        page.evaluate("controllerCheck.buttons[0].pressed=true;controllerCheck.buttons[1].pressed=true")
        page.wait_for_timeout(180)
        page.evaluate("controllerCheck.buttons[1].pressed=false")
        page.wait_for_timeout(150)
        qa.apartment(page)
        page.evaluate("controllerCheck.buttons[0].pressed=false")
        page.locator('.line-stop').click()
        press(9)
        title = page.locator('.ticket h2')
        before = title.inner_text()
        press(15)
        press(5)
        expect(title).to_have_text(before)
        press(2)
        expect(title).not_to_have_text(before)
        press(1)
        qa.apartment(page)
        page.evaluate("""()=>{controllerCheck.connected=false
          window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:controllerCheck}))}""")
        page.wait_for_selector('[data-pointed]',state='detached')
        press(3)
        qa.apartment(page)
        qa.log('PASS simulated standard controller, deliberate activation, selection, held button, real 3D case, insert, TV and disconnect')

    def sky(page):
        qa.movie(page,'blade')
        page.mouse.click(660,462)
        page.wait_for_selector('[data-sky=water]')
        page.mouse.click(730,245)
        page.wait_for_selector('[data-sky=birds]')
        page.mouse.down()
        page.mouse.move(874,245,steps=9)
        page.wait_for_function("!!document.querySelector('.night').style.maskImage")
        val=page.locator('.night').evaluate('n=>n.style.maskImage')
        page.wait_for_timeout(390)
        assert page.locator('.night').evaluate('n=>n.style.maskImage')==val
        if dest:page.screenshot(path=picture('half-day'))
        page.mouse.move(743,245,steps=5)
        page.mouse.up()
        page.wait_for_function("document.querySelector('.night').style.opacity==='0'")
        page.mouse.down()
        page.mouse.move(1009,245,steps=14)
        page.mouse.up()
        page.wait_for_function("document.querySelector('.night').style.opacity==='1' && document.documentElement.dataset.light==='off'")
        page.mouse.click(740,242)
        page.wait_for_selector('[data-sky=stars]')
        page.mouse.down()
        page.wait_for_selector('[data-sky=rain]')
        page.mouse.up()
        page.wait_for_timeout(1200)
        # Read canvas alpha at the actual tap, independent of pixel density.
        mist="""()=>{
          const c=document.querySelector('[data-sky=rain]'),r=c.getBoundingClientRect()
          const x=c.width/r.width, y=c.height/r.height
          const pixels=c.getContext('2d').getImageData((769-r.x)*x,(252-r.y)*y,32*x,32*y).data
          return pixels.filter((v,i)=>i%4===3 && v<18).length*4/pixels.length
        }"""
        assert page.evaluate(mist)<.04
        page.mouse.click(785,267)
        page.wait_for_function("("+mist+")()>.26")
        page.wait_for_function("("+mist+")()<.04",timeout=16000)
        page.mouse.move(740,242)
        page.wait_for_function("("+mist+")()===0")
        alpha="document.querySelector('[data-sky=rain]').getContext('2d').getImageData(0,0,700,400).data.filter((x,i)=>i%4===3&&x>25).length"
        old=page.evaluate(alpha)
        page.mouse.down()
        page.mouse.move(935,281,steps=18)
        page.mouse.up()
        page.wait_for_timeout(200)
        assert page.evaluate(alpha) < old-3000
        page.locator('[data-pause-scene]').click()
        page.wait_for_selector('[data-detail=weather]',state='detached')
        page.locator('[data-pause-scene]').click()
        page.wait_for_selector('[data-sky=rain]')
        page.locator('[data-weather]').click()
        page.wait_for_selector('[data-detail=weather]',state='detached')
        qa.log('PASS water, birds, reversible twilight, meteor, rain, paw print, refog, wipe and pause')

    def share(page):
        # Capture the outgoing value without ever altering the system clipboard.
        page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
          value:{writeText:async url=>window.roomCopy=url}})""")
        qa.movie(page,'blade')
        pointer(page,'.painted-rack [data-game="steam-1030300"]','.framed')
        wall = page.locator('.framed img').get_attribute('src')
        page.locator('[data-lamp]').click()
        page.locator('[data-weather]').click()
        page.wait_for_selector('canvas[data-sky=rain]')
        page.locator('[data-explore]').click()
        page.wait_for_timeout(800)
        expect(page.locator('.room-map')).to_contain_text('划开水汽')
        if dest:page.screenshot(path=picture('explore'))
        page.locator('[data-link]').click()
        expect(page.locator('[data-link]')).to_have_text('客厅链接已复制')
        link = page.evaluate('roomCopy')
        url = urlsplit(link)
        params = parse_qs(url.query)
        assert (url.scheme,url.netloc,url.path)==urlsplit(home)[:3] and not url.fragment
        assert params == dict(play=[qa.BLADE],wall=[qa.SILK],bay=['night-rain'],photo=[wall.split('/')[-1].split('.')[0]]), params
        page.locator('[data-view]').click()
        page.wait_for_selector('.mast.over',state='hidden')
        page.wait_for_selector('html[data-resting]')
        page.wait_for_function("getComputedStyle(document.querySelector('[data-companion]')).opacity==='0'")
        page.mouse.move(840,312)
        page.wait_for_function("getComputedStyle(document.querySelector('[data-companion]')).opacity==='1'")
        page.locator('[data-pet]').click()
        page.wait_for_selector('.lounger[data-pose=purr]')
        page.keyboard.press('Escape')
        page.wait_for_selector('.mast.over')
        page.keyboard.press('h')
        page.wait_for_selector('html[data-scenery]')
        page.keyboard.press('Tab')
        page.wait_for_selector('.mast.over')
        page.keyboard.press('?')
        expect(page.locator('.room-map')).to_be_visible()
        page.evaluate("Object.defineProperty(navigator,'clipboard',{value:null})")
        page.locator('[data-link]').click()
        expect(page.locator('.map-tools input')).to_have_value(link)
        page.keyboard.press('Escape')
        expect(page.locator('.room-map')).to_be_hidden()
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        search = page.locator('.search-spine input')
        search.press('h')
        expect(search).to_have_value('h')
        assert not page.locator('html[data-scenery]').count()
        qa.close(page)
        for reduced in ('no-preference','reduce'):
            another = qa.visit(browser,home,1024,768,reduced,suffix='?'+url.query)
            try:
                expect(another.locator('.panorama')).to_have_attribute('data-showing',qa.BLADE)
                expect(another.locator('.framed img')).to_have_attribute('src',wall)
                expect(another.locator('html')).to_have_attribute('data-light','off')
                expect(another.locator('[data-sound]')).to_have_attribute('aria-pressed','false')
                assert another.url==home
                assert another.evaluate("!localStorage.getItem('loft-light') && !sessionStorage.getItem('loft-now-showing-v1')")
                if reduced=='reduce':
                    expect(another.locator('html')).to_have_attribute('data-motion','off')
                    assert another.locator('video').evaluate('v=>v.paused')
                    expect(another.locator('[data-weather]')).to_be_hidden()
                else:
                    qa.movie(another,'blade')
                    another.wait_for_selector('canvas[data-sky=rain]')
                qa.track(another)
            finally:
                another.close()
        qa.log('PASS postcard roundtrip in two isolated contexts, no motion/sound override, copy denial, H and Escape',link)

    def keys(page):
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        page.wait_for_selector('.woodwork [data-pick]')
        # Get a real short row from the current collection. In the original
        # five-column layout the two steam-384… matches triggered a -1 index.
        query = page.evaluate("""async()=>{
          const {library}=await import('./loft/furniture.js?v=17')
          const {selectBooks}=await import('./loft/collection.js?v=15')
          const books=library(), cols=Number(document.querySelector('.woodwork').style.getPropertyValue('--columns'))
          for(const b of books)for(let n=8;n<=11;n++){
            const query=b.id.slice(0,n)
            const count=selectBooks(books,{query}).length
            if(count>1 && count<cols && cols%count!==0)return query
          }
        }""")
        assert query
        search=page.locator('.search-spine input')
        search.fill(query)
        picked=page.locator('[aria-pressed=true][data-pick]')
        first=picked.get_attribute('data-pick')
        picked.press('ArrowUp')
        expect(picked).not_to_have_attribute('data-pick',first)
        expect(picked).to_be_focused()
        page.keyboard.press('ArrowDown')
        expect(picked).to_have_attribute('data-pick',first)
        search.fill(qa.BLADE)
        picked.press('ArrowUp')
        expect(picked).to_have_attribute('data-pick',qa.BLADE)
        qa.close(page)
        page.locator('.camera-roll').click()
        qa.ready(page,'frames')
        page.locator('.print-card').focus()
        photos=page.locator('[data-photo-id]')
        frames=[]
        for key in ('ArrowRight','ArrowRight','Control+ArrowLeft','ArrowLeft'):
            page.keyboard.press(key)
            expect(page.locator('.print-card')).to_be_focused()
            frames.append(photos.get_attribute('data-photo-id'))
        assert frames[0]!=frames[1] and frames[1]==frames[2] and frames[0]==frames[3], frames
        page.evaluate("location.hash='#frames=not-in-this-album'")
        page.wait_for_selector('[data-first]')
        page.locator('.turn-prev').click()
        count=page.locator('.contact-strip button').count()
        expect(page.locator('.print-label b')).to_have_text(f'{count:02} / {count:02}')
        page.locator('.turn-next').click()
        expect(page.locator('.print-label b')).to_have_text(f'01 / {count:02}')
        qa.close(page)
        page.locator('.tea').click()
        qa.ready(page,'written')
        page.locator('.bookmark').focus()
        page.keyboard.press('ArrowRight')
        expect(page.locator('.handwritten')).to_be_focused()
        name=page.locator('.handwritten h3').inner_text()
        page.keyboard.press('Control+ArrowLeft')
        expect(page.locator('.handwritten h3')).to_have_text(name)
        page.keyboard.press('ArrowRight')
        expect(page.locator('.handwritten h3')).not_to_have_text(name)
        qa.log('PASS one-row shelf, repeated photo and journal turns, modifiers, stale photo and last-to-first wrap')

    def direct(page):
        # The first snapshot might predate a game. Delay the live journal and
        # make sure neither the stale copy nor the last disc wins over the link.
        missing = 'switch-0100770008dd8000'
        page.add_init_script("""const originalFetch=fetch
          const gate=new Promise(resolve=>window.finishJournal=resolve)
          window.fetch=async (uri,...params)=>{
            if (String(uri).includes('journal-data.json')) await gate
            const res=await originalFetch(uri,...params)
            if (!String(uri).includes('journal-fallback.json')) return res
            const data=await res.json()
            data.games=data.games.filter(g=>g.id!=='switch-0100770008dd8000')
            return Response.json(data)
          }""")
        page.evaluate("async()=>{const {CACHE_KEY}=await import('./content.js');localStorage.removeItem(CACHE_KEY)}")
        page.emulate_media(reduced_motion='reduce')
        page.goto(home+'?play='+missing,wait_until='domcontentloaded')
        page.evaluate("async()=>{window.hub=await import('./loft/welcome.js?v=14')}")
        page.wait_for_function("hub.journalForGame()?.mode==='bundled'")
        assert page.url==home
        page.evaluate("finishJournal()")
        page.wait_for_function("hub.journalForGame()?.mode==='live'")
        qa.coupled(page,missing)
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        expect(page.locator('.credits h3')).to_have_text('怪物猎人 GU')
        page.locator('[data-skip="-1"]').click()
        expect(page.locator('.panorama')).to_have_attribute('data-channel','20')
        page.keyboard.press('ArrowRight')
        expect(page.locator('.panorama')).to_have_attribute('data-channel','0')
        qa.log('PASS still-only direct link over old session and stale snapshot, dial wraps within presets')

    def backup(page):
        # A cached snapshot can be older than a newly released recording.
        page.add_init_script("""const networkFetch=fetch
          window.fetch=async (uri,...params)=>{
            if (String(uri).includes('journal-data.json')) throw TypeError('journal offline')
            const res=await networkFetch(uri,...params)
            if (!String(uri).includes('journal-fallback.json')) return res
            const data=await res.json()
            data.games=data.games.filter(g=>g.id!=='steam-4115450')
            return Response.json(data)
          }""")
        page.evaluate("async()=>{const {CACHE_KEY}=await import('./content.js');localStorage.removeItem(CACHE_KEY)}")
        page.goto(home+'?motion=on&play='+qa.BLADE,wait_until='domcontentloaded')
        page.evaluate("async()=>{window.hub=await import('./loft/welcome.js?v=14')}")
        page.wait_for_function("!hub.loadingLibrary() && hub.journalForGame()?.mode==='bundled'")
        qa.movie(page,'blade')
        qa.coupled(page,qa.BLADE)
        for step,key in [('ArrowRight','silk'),('ArrowLeft','blade')]:
            page.locator('.stereo').press(step)
            qa.movie(page,key)
        qa.log('PASS station missing from stale snapshot, live journal offline, two personal recordings and return')

    for action in [audio,move,touch,still,network,pad,sky,share,keys,direct,backup]:
        if only and only!=action.__name__:
            continue
        p = new(action==touch, action==still)
        try:
            action(p)
            qa.track(p)
        except Exception:
            qa.log('FAILED',action.__name__,p.url,p.errors,p.evaluate("""()=>[document.documentElement.outerHTML.slice(0,255),
              document.querySelector('.panorama')?.dataset.showing,document.querySelector('video')?.currentSrc,
              document.querySelector('dialog[open]')?.dataset.inside,window.mix?.starts?.slice(-10)]"""))
            qa.take_image(p,dest,'failure-'+action.__name__)
            raise
        finally:
            p.close()
