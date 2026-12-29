"""Real inputs and decoded audio for the optional interactive loft checks."""
from pathlib import Path
from playwright.sync_api import expect
import json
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
    mix.bus = this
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

    def new(touch=False,reduced=False,portrait=False):
        p = qa.visit(browser,home,390 if touch or portrait else 1440,844 if touch or portrait else 900,
                     'reduce' if reduced else 'no-preference',touch,
                     '?play='+qa.BLADE if reduced else '?motion=on&play='+qa.BLADE)
        p.evaluate("async()=>{window.libraryCheck=await import('./loft/furniture.js?v=21')}")
        p.wait_for_function("libraryCheck.lookup('steam-1030300')?.shots.length > 0")
        return p

    def sofa(page):
        page.add_init_script(probe)
        page.reload(wait_until='domcontentloaded')
        qa.movie(page,'blade')
        assert not [u for u in page.requests if '/loft/sound/' in u]
        page.locator('[data-headphones]').click()
        page.wait_for_function("mix.samples.some(x=>x>.002) && mix.starts.filter(x=>x[0]).length===2")
        page.evaluate("""()=>{window.angle=id=>{const t=document.getElementById(id).transform.baseVal
          return t.numberOfItems ? t.getItem(t.numberOfItems-1).angle : 0}}""")
        x,y=center(page,'[data-poke=far]')
        page.mouse.move(x,y)
        page.mouse.down()
        page.wait_for_function("angle('foot-far')>10 && !angle('foot-near')")
        page.wait_for_function("angle('tail-tip')>5")
        page.wait_for_timeout(470)
        assert page.evaluate("angle('foot-far')>4 && mix.starts.some(x=>x[1]===2 && x[2]===.27)")
        qa.take_image(page,dest,'sofa-far')
        page.mouse.up()
        page.wait_for_function("angle('foot-far')<.2")
        page.locator('[data-poke=near]').press('Enter')
        page.wait_for_function("angle('foot-near')>9 && angle('foot-far')<.2")
        page.wait_for_function("mix.starts.some(x=>x[1]===2.37 && x[2]===.29)")
        page.wait_for_function("!document.querySelector('#haunch').hasAttribute('clip-path')")
        page.wait_for_timeout(920)
        page.locator('[data-poke=tail]').click()
        page.wait_for_function("angle('tail-tip')>6")
        page.wait_for_function("mix.starts.some(x=>x[1]===6.05)")
        for target,joint,minimum in [('[data-pet]','shades',8),('[data-pad]','grip',11)]:
            x,y=center(page,target)
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x-92,y-19,steps=7)
            page.wait_for_timeout(410)
            a=page.evaluate("id=>angle(id)",joint)
            page.mouse.move(x+92,y+19,steps=9)
            page.wait_for_timeout(370)
            z=page.evaluate("id=>angle(id)",joint)
            assert z-a>minimum,(target,a,z)
            page.mouse.up()
        page.wait_for_function("Math.abs(angle('grip'))<.12")
        page.locator('[data-pause-scene]').click()
        expect(page.locator('[data-poke]:visible')).to_have_count(0)
        frozen=page.locator('#cat-recline').inner_html()
        page.wait_for_timeout(280)
        assert page.locator('#cat-recline').inner_html()==frozen
        page.locator('[data-pause-scene]').click()
        expect(page.locator('[data-poke]:visible')).to_have_count(3)
        qa.movie(page,'blade')
        qa.log('PASS two independent hind paws, tail response, sound, finger tracking, controller tilt and pause')

    def sofa_phone(page):
        qa.movie(page,'blade')
        for w,h in [(320,568),(568,320),(390,844)]:
            page.set_viewport_size(dict(width=w,height=h))
            page.wait_for_timeout(270)
            assert page.evaluate("""()=>{
              const boxes=[...document.querySelectorAll('[data-poke]')].map(el=>el.getBoundingClientRect())
              const points=[[[45,1017],[104,996],[98,1042]],[[399,1145],[462,1156],[440,1189]],[[716,1191],[779,1140]]]
              const matrix=document.getElementById('cat-recline').getScreenCTM()
              return boxes.every((r,i)=>r.width>=41.9&&r.height>=41.9&&(!i||boxes[i-1].right<=r.left+.2)&&
                points[i].every(([x,y])=>{
                  const p=new DOMPoint(x,y).matrixTransform(matrix)
                  return document.elementFromPoint(p.x,p.y)?.dataset?.poke===['far','near','tail'][i]
                }))
            }"""),(w,h)
        conn=page.context.new_cdp_session(page)
        for part in ['far','near','tail']:
            target='[data-poke='+part+']'
            x,y=center(page,target)
            node='#tail-tip' if part=='tail' else '#foot-'+part
            conn.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=y,id=1)]))
            page.wait_for_function("s=>{const t=document.querySelector(s).transform.baseVal;return t.numberOfItems && t.getItem(0).angle>6}",arg=node)
            conn.send('Input.dispatchTouchEvent',dict(type='touchCancel' if part=='far' else 'touchEnd',touchPoints=[]))
            page.wait_for_function("!document.querySelector('#haunch').hasAttribute('clip-path')")
        conn.detach()
        qa.apartment(page)
        page.locator('[data-pad]').tap()
        expect(page.locator('svg.lounger')).to_have_attribute('data-pose','burst')
        page.locator('.tea').tap()
        qa.ready(page,'written')
        qa.log('PASS independent toes and tail using touch, cancellation, grip and nearby coffee still reachable')

    def turn_bay(page):
        # Rotate while BOTH full-resolution images are stalled. Waiting longer
        # cannot fix this case. The same video and pointer must stay alive.
        def press(selector):
            if page.context.browser.browser_type.name=='chromium':
                page.locator(selector).tap()
            else:
                page.locator(selector).click()
        qa.movie(page,'blade')
        page.wait_for_function("""[...document.querySelectorAll('.still img')].every(i=>i.complete&&i.naturalWidth)""")
        wide=re.compile(r'/loft/bay/(?:day|night)\.webp(?:\?|$)')
        held={}
        page.route(wide,lambda r:held.setdefault(Path(urlsplit(r.request.url).path).stem,r))
        page.evaluate("""()=>{
          const v=window.rotatingFilm=document.querySelector('#tv-video')
          window.dropouts=[]
          for(const n of ['pause','emptied','abort','loadstart']) v.addEventListener(n,()=>dropouts.push(n))
        }""")
        with page.expect_request('**/loft/bay/night.webp*'), page.expect_request('**/loft/bay/day.webp*'):
            page.set_viewport_size(dict(width=568,height=320))
        expect(page.locator('.still[data-preview]')).to_have_count(2)
        assert page.evaluate("""()=>[...document.querySelectorAll('.still')].every(e=>
          getComputedStyle(e).backgroundImage.includes('data:image/webp') &&
          getComputedStyle(e).backgroundPosition===getComputedStyle(e.querySelector('img')).objectPosition)""")
        for s in ['[data-pet]','[data-pad]','[data-poke=tail]','.stereo','.floor-case','.tea','.today']:
            expect(page.locator(s)).to_be_visible()
        for foot in ['far','near']:
            press('[data-poke='+foot+']')
            page.wait_for_function("""f=>{const t=document.getElementById('foot-'+f).transform.baseVal
              return t.numberOfItems && t.getItem(0).angle>6}""",arg=foot)
        press('[data-pad]')
        expect(page.locator('.lounger')).to_have_attribute('data-pose','burst')
        press('[data-lamp]')
        page.wait_for_function("!!document.querySelector('.night').style.maskImage")
        page.wait_for_function("""document.querySelector('.night').style.opacity==='1' &&
          !document.querySelector('.night').style.maskImage && document.querySelector('.still').style.visibility==='hidden'""")
        qa.movie(page,'blade')
        qa.take_image(page,dest,'rotating-preview')
        page.evaluate("""()=>{
          window.glass=document.querySelector('canvas[data-video]')
          document.querySelector('[data-pet]').addEventListener('pointerdown',e=>window.captured=e.pointerId)
        }""")
        x,y=center(page,'[data-pet]')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-16,y,steps=4)
        expect(page.locator('.lounger')).to_have_attribute('data-pose','purr')
        held['day'].fallback()
        expect(page.locator('.still[data-preview]')).to_have_count(1)
        held['night'].abort()
        page.wait_for_function("document.querySelector('.night img').complete && !document.querySelector('.night img').naturalWidth")
        page.mouse.move(x+18,y,steps=5)
        page.wait_for_timeout(220)
        assert page.evaluate("""()=>document.querySelector('[data-pet]').hasPointerCapture(captured) &&
          glass && glass===document.querySelector('canvas[data-video]') &&
          !!document.querySelector('.night[data-preview]') && !dropouts.length &&
          rotatingFilm===document.querySelector('.television-glass[data-ready] #tv-video')""")
        page.mouse.up()
        page.unroute(wide)
        qa.movie(page,'blade')
        press('.stereo')
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        page.wait_for_function('rotatingFilm.paused')
        at=page.evaluate('rotatingFilm.currentTime')
        page.set_viewport_size(dict(width=390,height=844))
        page.wait_for_function("!document.querySelector('.still[data-preview]')")
        assert page.evaluate("t=>rotatingFilm.paused && Math.abs(rotatingFilm.currentTime-t)<.15",at)
        qa.close(page)
        assert page.evaluate('rotatingFilm.paused')
        qa.log('PASS two stalled backgrounds, uninterrupted TV, feet, lighting, held head, partial failure and paused rotation')

    def turn_dark(page):
        # Even on a cold start with both images missing the app must respect
        # reduced motion, then allow the visitor to start the room manually.
        wide=re.compile(r'/loft/bay/(?:day|night)\.webp(?:\?|$)')
        page.route(wide,lambda r:r.abort())
        page.set_viewport_size(dict(width=568,height=320))
        page.emulate_media(reduced_motion='reduce')
        page.goto(home+'?bay=night&play='+qa.BLADE,wait_until='domcontentloaded')
        page.wait_for_function("[...document.querySelectorAll('.still img')].every(i=>i.complete&&!i.naturalWidth)")
        expect(page.locator('.still[data-preview]')).to_have_count(2)
        expect(page.locator('html')).to_have_attribute('data-motion','off')
        expect(page.locator('[data-poke]:visible')).to_have_count(0)
        assert page.evaluate("document.querySelector('#tv-video').paused")
        page.locator('[data-pause-scene]').tap()
        qa.movie(page,'blade')
        page.locator('[data-lamp]').tap()
        page.wait_for_function("document.querySelector('.night').style.opacity==='0'")
        qa.take_image(page,dest,'cold-preview')
        for foot in ['near','far']:
            page.locator('[data-poke='+foot+']').tap()
            page.wait_for_function("""f=>{const t=document.getElementById('foot-'+f).transform.baseVal
              return t.numberOfItems && t.getItem(0).angle>6}""",arg=foot)
        page.locator('[data-pad]').tap()
        expect(page.locator('.lounger')).to_have_attribute('data-pose','burst')
        page.locator('[data-pet]').tap()
        expect(page.locator('.lounger')).to_have_attribute('data-pose','purr')
        page.locator('.tea').tap()
        qa.ready(page,'written')
        page.wait_for_function("document.querySelector('#tv-video').paused")
        qa.close(page)
        qa.movie(page,'blade')
        qa.log('PASS cold reduced motion with two missing backgrounds, touch controls, modal pause and return')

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
        # Measure the friction voice independently of the constant rain bed.
        page.evaluate("""()=>{
          const edges=new WeakMap(), wire=AudioNode.prototype.connect
          AudioNode.prototype.connect=function(out,...rest) {
            edges.set(this,out)
            return wire.call(this,out,...rest)
          }
          const start=AudioBufferSourceNode.prototype.start
          AudioBufferSourceNode.prototype.start=function(...args) {
            if (this.loop && Math.abs(this.buffer.duration-.46)<.001) {
              const filter=this.context.createAnalyser()
              filter.fftSize=512
              const values=new Float32Array(512)
              let voice=this
              while(edges.has(voice)&&edges.get(voice)!==mix.bus)voice=edges.get(voice)
              if(edges.get(voice)!==mix.bus) throw Error('Unconnected glass voice')
              wire.call(voice,filter)
              const brush=mix.brush={ended:false,peak:0}
              const measure=setInterval(()=>{
                filter.getFloatTimeDomainData(values)
                brush.peak=Math.max(brush.peak,...values)
              },13)
              this.addEventListener('ended',()=>{brush.ended=true;clearInterval(measure);filter.disconnect()})
            }
            return start.apply(this,args)
          }
        }""")
        page.mouse.move(748,270)
        page.mouse.down()
        page.mouse.move(889,310,steps=14)
        page.mouse.up()
        page.wait_for_function('mix.brush?.ended && mix.brush.peak>.001')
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
        audio = page.evaluate("""()=>({peakRMS:Math.max(...mix.samples),level:mix.gain.value,friction:mix.brush,beds:mix.starts.filter(x=>x[0]&&x[3]>1).length,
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
        expect(page.locator('.room-map')).to_contain_text('上拖挂画')
        page.locator('[data-view]').tap()
        page.wait_for_selector('html[data-resting]')
        assert page.locator('.restore-room').evaluate('a=>Number(getComputedStyle(a).opacity)>.5')
        page.locator('.restore-room').tap()
        expect(page.locator('.mast.over')).to_be_visible()
        session = page.context.new_cdp_session(page)
        x,y = center(page,'.stereo')
        session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=y,id=1)]))
        page.wait_for_timeout(680)
        session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        session.detach()
        assert not page.locator('dialog[open]').count()
        page.locator('.stereo').tap()
        qa.ready(page,'tv')
        qa.close(page)
        page.locator('.collection').tap()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(qa.SILK)
        pointer(page,'.case-preview','.stack',touch=True,dest=picture('phone-stack'))
        qa.apartment(page)
        qa.movie(page,'blade')
        expect(page.locator('.waiting-cases')).to_have_attribute('data-top',qa.SILK)
        page.locator('.waiting-cases b').tap()
        qa.ready(page,'playing')
        page.locator('.on-the-rug header a').tap()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill('steam-3974650')
        page.locator('[data-enqueue="steam-3974650"]').tap()
        page.locator('.loft-panel-backstep').tap()
        qa.ready(page,'playing')
        page.wait_for_timeout(540)
        session = page.context.new_cdp_session(page)
        x,y = center(page,'.on-the-rug li:first-child i')
        u,v = center(page,'.on-the-rug li:nth-child(2) i')
        session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=y,id=1)]))
        for i in range(1,11):
            session.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=x+(u-x)*i/10,y=v,id=1)]))
        expect(page.locator('[data-raised]')).to_be_visible()
        session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        session.detach()
        expect(page.locator('.on-the-rug li').first).to_have_attribute('data-station','steam-3974650')
        # Tap twice at the same physical spot immediately after a drag, with
        # no wait for the remaining jacket to finish its slide.
        remove = center(page,'.on-the-rug li:first-child [data-remove]')
        page.touchscreen.tap(*remove)
        assert page.evaluate('libraryCheck.lineup.ids') == [qa.SILK]
        page.touchscreen.tap(*remove)
        assert page.evaluate('libraryCheck.lineup.ids') == []
        expect(page.locator('.on-the-rug')).to_have_count(0)
        qa.close(page)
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
        page.locator('[data-enqueue]').click()
        expect(page.locator('[data-cycle]')).to_have_text('单次放映')
        expect(page.locator('[data-cycle]')).to_be_disabled()
        page.eval_on_selector('video','v=>v.currentTime=v.duration-.38')
        page.wait_for_function('document.querySelector("video").ended')
        expect(page.locator('[data-tv-play]')).to_have_text('重新播放')
        assert page.evaluate('libraryCheck.lineup.ids') == [qa.BLADE]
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
        press(7,450)
        assert page.evaluate('libraryCheck.lineup.ids') == [first]
        press(7)
        assert page.evaluate('libraryCheck.lineup.ids') == []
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
        press(6)
        expect(page.locator('.framed')).to_have_attribute('data-still','ready')
        expect(page.locator('.fresh-print')).to_be_visible()
        press(7)
        assert page.evaluate('libraryCheck.lineup.ids') == [qa.SILK]
        page.evaluate("controllerCheck.buttons[0].pressed=true;controllerCheck.buttons[1].pressed=true")
        page.wait_for_timeout(180)
        page.evaluate("controllerCheck.buttons[1].pressed=false")
        page.wait_for_timeout(150)
        qa.apartment(page)
        page.evaluate("controllerCheck.buttons[0].pressed=false")
        press(7)
        qa.ready(page,'playing')
        press(3)
        assert page.evaluate('libraryCheck.lineup.paused')
        press(2)
        assert page.evaluate('libraryCheck.lineup.ids') == []
        press(1)
        qa.apartment(page)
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
        page.locator('[data-explore]').click()
        page.locator('[data-leave-note]').click()
        page.wait_for_selector('html[data-writing] canvas[data-sky=rain]')
        press(2)
        expect(page.locator('[data-undo]')).to_be_disabled()
        press(9)
        press(15)
        press(2)
        expect(page.locator('[data-undo]')).to_be_enabled()
        expect(page.locator('.mist-pane')).to_have_attribute('data-nib','')
        press(12)
        press(2)
        press(3)
        expect(page.locator('[data-undo]')).to_be_enabled()
        press(1)
        expect(page.locator('.mist-editor')).to_be_hidden()
        qa.apartment(page)
        page.evaluate("location.hash='calendar=2026-10-05-steam-4225980'")
        qa.ready(page,'calendar')
        press(13)
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id','steam-3814504880')
        press(0)
        qa.ready(page,'frames')
        expect(page.locator('[data-photo-id]')).to_have_attribute('data-photo-id','steam-3814504880')
        press(1)
        qa.ready(page,'calendar')
        press(4)
        expect(page.locator('.calendar-day')).not_to_have_attribute('datetime','2026-10-05')
        press(5)
        expect(page.locator('.calendar-day')).to_have_attribute('datetime','2026-10-05')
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
          const {library}=await import('./loft/furniture.js?v=21')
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

    def calendar(page):
        qa.movie(page,'blade')
        page.wait_for_function("async()=> (await import('./loft/welcome.js?v=14')).journalForGame()?.mode==='live'")
        clock=page.locator('.today time')
        today=clock.get_attribute('datetime')
        page.locator('.today').hover()
        page.mouse.wheel(0,99)
        expect(page.locator('.today')).to_have_attribute('data-browsing','')
        first=clock.get_attribute('datetime')
        page.locator('.today').press('ArrowLeft')
        expect(clock).not_to_have_attribute('datetime',first)
        picked=clock.get_attribute('datetime')
        page.keyboard.press('Enter')
        qa.ready(page,'calendar')
        date=page.locator('.calendar-day')
        expect(date).to_have_attribute('datetime',picked)
        expect(clock).to_have_attribute('datetime',today)
        page.keyboard.press('Home')
        expect(date).to_have_attribute('datetime',first)
        expect(page.locator('[data-leaf="-1"]')).to_be_disabled()
        page.keyboard.press('End')
        expect(page.locator('[data-leaf="1"]')).to_be_disabled()
        page.locator('.daybook select').select_option('2017-11-09')
        expect(page.locator('.day-strip button')).to_have_count(8)
        all_games=set()
        for k in range(8):
            page.locator('.day-strip button').nth(k).click()
            url=page.locator('[data-day-open]').get_attribute('href')
            assert url.startswith('#written=') and url not in all_games
            all_games.add(url)
        page.locator('.daybook select').select_option('2026-10-05')
        expect(page.locator('.day-strip button')).to_have_count(8)
        expect(page.locator('[data-day-open]')).to_have_attribute('href','#written=steam-4225980')
        page.locator('.day-picture').click()
        qa.ready(page,'written')
        expect(page.locator('.leaf header time a')).to_have_attribute('href','#calendar=2026-10-05-steam-4225980')
        page.locator('.leaf header time a').click()
        qa.ready(page,'calendar')
        expect(date).to_have_attribute('datetime','2026-10-05')
        page.keyboard.press('ArrowDown')
        expect(page.locator('[data-day-open]')).to_have_attribute('href','#frames=steam-3814504880')
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id','steam-3814504880')
        page.locator('[data-day-open]').click()
        qa.ready(page,'frames')
        expect(page.locator('[data-photo-id]')).to_have_attribute('data-photo-id','steam-3814504880')
        page.locator('.loft-panel-backstep').click()
        qa.ready(page,'calendar')
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id','steam-3814504880')
        page.wait_for_timeout(540)
        pointer(page,'.day-picture','.framed',dest=picture('day-to-wall'))
        qa.apartment(page)
        qa.movie(page,'blade')
        expect(page.locator('.framed img')).to_have_attribute('src',re.compile('3814504880'))
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(qa.SILK)
        page.wait_for_timeout(550)
        pointer(page,'.case-preview','.today',dest=picture('box-to-day'))
        qa.ready(page,'calendar')
        expect(date).to_have_attribute('datetime','2025-09-18')
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id','steam-3570690425')
        page.wait_for_timeout(510)
        if dest:qa.take_image(page,dest,'daybook')
        x,y=center(page,'.calendar-day')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-35,y-71,steps=10)
        assert page.locator('.calendar-day').evaluate('t=>t.style.transform.includes("rotateX")')
        page.mouse.up()
        expect(date).not_to_have_attribute('datetime','2025-09-18')
        page.locator('.daybook select').select_option('2025-09-11')
        page.wait_for_timeout(530)
        pointer(page,'.day-picture','.stereo')
        qa.apartment(page)
        qa.movie(page,'silk')
        expect(page.locator('.framed img')).to_have_attribute('src',re.compile('3814504880'))
        qa.log('PASS wall calendar, day drag, eight articles and seven shots, from review to album, to wall and to TV')

    def day_phone(page):
        page.goto(home+'?motion=on&play='+qa.BLADE+'#frames=steam-3567423111',wait_until='domcontentloaded')
        qa.ready(page,'frames')
        expect(page.locator('[data-photo-id]')).to_have_attribute('data-photo-id','steam-3567423111',timeout=14000)
        page.wait_for_timeout(610)
        expect(page.locator('.photo-stamp')).to_have_attribute('href','#calendar=2025-09-13-steam-3567423111')
        pointer(page,'.print-card','.today',touch=True,hold=True)
        qa.ready(page,'calendar')
        expect(page.locator('.calendar-day')).to_have_attribute('datetime','2025-09-13')
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id','steam-3567423111')
        page.wait_for_timeout(610)
        session=page.context.new_cdp_session(page)
        x,y=center(page,'.calendar-day')
        for k in range(9):
            session.send('Input.dispatchTouchEvent',dict(type='touchMove' if k else 'touchStart',touchPoints=[dict(x=x+1,y=y-k*7,id=1)]))
        session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        session.detach()
        expect(page.locator('.calendar-day')).to_have_attribute('datetime','2025-09-11')
        page.locator('[data-leaf="-1"]').tap()
        expect(page.locator('.calendar-day')).to_have_attribute('datetime','2025-09-13')
        page.locator('.day-strip button').nth(1).tap()
        page.wait_for_timeout(510)
        pointer(page,'.day-picture','.framed',touch=True)
        qa.apartment(page)
        expect(page.locator('.framed img')).to_have_attribute('src',re.compile('3567423111'))
        qa.movie(page,'blade')
        qa.log('PASS phone pull an album photo to its day, swipe the paper, return and hang without switching TV')

    def calendar_data(page):
        without_cache(page)
        page.add_init_script("""const source=fetch
          const gate=new Promise(resolve=>window.unblock=resolve)
          window.fetch=async (url,...args)=>{
            const value=await source(url,...args)
            if(!String(url).includes('journal-data.json'))return value
            const data=await value.json()
            window.readyToDeliver=true
            await gate
            return Response.json(data)
          }""")
        page.goto(home+'?motion=on&play='+qa.BLADE+'#calendar=2026-10-05-steam-4225980',wait_until='domcontentloaded')
        page.wait_for_function("!!window.readyToDeliver")
        expect(page.locator('.day-source')).to_contain_text('本地选页')
        page.wait_for_timeout(560)
        x,y=center(page,'.day-picture')
        u,v=center(page,'.framed')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move((x+u)/2,(y+v)/2,steps=9)
        expect(page.locator('.carried-edition')).to_be_visible()
        page.evaluate('unblock()')
        page.wait_for_function("async()=> (await import('./loft/welcome.js?v=14')).journalForGame()?.mode==='live'")
        expect(page.locator('.carried-edition')).to_be_visible()
        page.mouse.move(u,v,steps=8)
        page.mouse.up()
        qa.apartment(page)
        expect(page.locator('.framed')).to_have_attribute('data-game','steam-4225980')
        qa.movie(page,'blade')
        page.evaluate("location.hash='calendar=2099-02-30'")
        qa.ready(page,'calendar')
        expect(page.locator('.day-source')).to_contain_text('没找到')
        page.locator('[data-leaf="1"]').click()
        expect(page.locator('.day-source')).to_be_empty()
        assert '2099' not in page.url
        qa.log('PASS delayed journal during a held calendar card, bundled date and malformed deep link')

    def print_frame(page):
        qa.movie(page,'blade')
        page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
          value:{writeText:async url=>window.roomWithFrame=url}})""")
        tv = page.locator('.stereo')
        wall = page.locator('.framed')
        pointer(page,'.stereo','.framed',cancel=True)
        expect(wall).not_to_have_attribute('data-still','ready')
        pointer(page,'.stereo','.framed',dest=picture('develop'))
        expect(wall).to_have_attribute('data-still','ready')
        assert page.locator('.framed img').get_attribute('src').startswith('data:image/jpeg')
        qa.movie(page,'blade')
        qa.apartment(page)
        tv.click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        page.wait_for_function('document.querySelector("video").paused')
        slider=page.locator('.loft-panel-tv-actions input')
        slider.evaluate("input=>{input.value=12.4;input.dispatchEvent(new Event('input'))}")
        page.wait_for_function("""()=>{const v=document.querySelector('video')
          return !v.seeking && Math.abs(v.currentTime-12.4)<.01 && v.readyState>=2}""")
        counter=page.locator('.film-jog time')
        expect(counter).to_have_text('00:12.40')
        page.get_by_role('button',name='下一帧',exact=True).click()
        expect(counter).to_have_text('00:12.43')
        page.keyboard.press(',')
        expect(counter).to_have_text('00:12.40')
        x,y=center(page,'.cinema-screen video')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-110,y+5,steps=11)
        page.mouse.up()
        page.wait_for_function("!document.querySelector('video').seeking")
        assert page.locator('video').evaluate('v=>v.paused && v.currentTime>12 && v.currentTime<12.16')
        slider.evaluate("input=>{input.value=12.4;input.dispatchEvent(new Event('input'))}")
        page.keyboard.press('p')
        expect(page.locator('.fresh-print')).to_contain_text('已挂墙')
        page.wait_for_timeout(550)
        qa.take_image(page,dest,'printed')
        frozen=page.locator('.framed img').get_attribute('src')
        page.locator('[data-film="2"]').click()
        qa.movie(page,'silk')
        qa.close(page)
        assert page.locator('.framed img').get_attribute('src')==frozen
        page.keyboard.press('?')
        page.locator('[data-link]').click()
        href=page.evaluate('roomWithFrame')
        query=parse_qs(urlsplit(href).query)
        assert query['wall']==[qa.BLADE] and query['play']==[qa.SILK] and 'photo' not in query,query
        assert abs(int(query['still'][0].split('-')[1])-372)<=1,query
        assert 'data:image' not in page.evaluate('JSON.stringify(sessionStorage)')
        other=qa.visit(browser,home,390,844,'no-preference',True,suffix=href[len(home):])
        try:
            qa.movie(other,'silk')
            expect(other.locator('.framed')).to_have_attribute('data-still','ready',timeout=18000)
            assert other.locator('.framed img').get_attribute('src')==frozen
            other.locator('.framed').tap()
            qa.ready(other,'poster')
            qa.take_image(other,dest,'frame-phone')
            direct=other.locator('.book-edges [data-moment]').get_attribute('href')
            assert direct.startswith('#tv='+qa.BLADE+'-at-blade-')
            other.locator('.book-edges [data-moment]').tap()
            qa.ready(other,'tv')
            qa.movie(other,'blade')
            assert 12.3 < other.locator('video').evaluate('v=>v.currentTime') < 16
            qa.close(other)
            other.locator('.framed').tap()
            other.locator('[data-follow]').tap()
            qa.apartment(other)
            expect(other.locator('.framed')).not_to_have_attribute('data-still','ready')
            pointer(other,'.stereo','.framed',touch=True)
            expect(other.locator('.framed')).to_have_attribute('data-still','ready')
            qa.movie(other,'blade')
            other.locator('.stereo').tap()
            qa.ready(other,'tv')
            other.locator('.cinema-screen video').tap()
            other.wait_for_selector('.film-jog')
            x,y=center(other,'.cinema-screen video')
            t=other.locator('video').evaluate('v=>v.currentTime')
            session=other.context.new_cdp_session(other)
            for k in range(10):
                session.send('Input.dispatchTouchEvent',dict(type='touchMove' if k else 'touchStart',
                    touchPoints=[{'x':x+k*8,'y':y,'id':1}]))
            session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
            session.detach()
            other.wait_for_function("!document.querySelector('video').seeking")
            assert other.locator('video').evaluate('(v,t)=>v.paused && v.currentTime>t+.35',t)
            other.locator('[data-snap]').tap()
            expect(other.locator('.fresh-print')).to_be_visible()
            qa.track(other)
        finally:
            other.close()
        fresh=qa.visit(browser,home,1024,768,'reduce',suffix=direct)
        try:
            qa.ready(fresh,'tv')
            expect(fresh.locator('[data-snap]')).to_be_disabled()
            fresh.locator('[data-tv-play]').click()
            qa.movie(fresh,'blade')
            assert 12.3 < fresh.locator('video').evaluate('v=>v.currentTime') < 16
            qa.track(fresh)
        finally:
            fresh.close()
        qa.log('PASS pull a still off the TV, cancel, paused keyboard shot, shared frame pixel match, jump and touch')

    def sides(page):
        pv=qa.SILK+'-pv'
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        pick=page.locator('.search-spine input')
        pick.fill(qa.SILK)
        expect(page.locator('[data-side][aria-pressed=true]')).to_have_attribute('data-side',qa.SILK)
        page.locator('[data-enqueue]').click()
        page.locator('[data-side="'+pv+'"]').click()
        expect(page.locator('[data-enqueue]')).to_have_attribute('aria-pressed','false')
        expect(page.locator('[data-watch]')).to_have_attribute('href','#tv='+pv)
        pointer(page,'.case-preview','.stack')
        qa.apartment(page)
        assert page.evaluate('libraryCheck.lineup.ids')==[qa.SILK,pv]
        page.locator('.stack').click()
        qa.ready(page,'playing')
        expect(page.locator('.on-the-rug li').first).to_contain_text('我的实录')
        expect(page.locator('.on-the-rug li').last).to_contain_text('Steam 官方预告')
        page.locator('[data-hold]').click()
        qa.close(page)
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        expect(page.locator('[data-side][aria-pressed=true]')).to_have_attribute('data-side',pv)
        page.locator('.case-preview').click()
        case=qa.open_box(page,qa.SILK)
        case.get_by_role('button',name='取出光盘').click()
        case.get_by_role('button',name='放进主机').click()
        qa.apartment(page)
        qa.movie(page)
        expect(page.locator('.panorama')).to_have_attribute('data-channel','6')
        expected = page.evaluate("""async id=>(await import('./loft/programs.js?v=15')).byStation.get(id).hlsURL""",pv)
        assert any(u in (expected,expected.replace('.akamai.', '.fastly.')) for u in page.requests)
        assert urlsplit(expected).path in qa.track(page)
        assert page.evaluate('libraryCheck.lineup.ids')==[qa.SILK,pv]
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        expect(page.locator('[data-snap]')).to_be_hidden()
        page.locator('[data-film="2"]').click()
        qa.movie(page,'silk')
        qa.close(page)
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        expect(page.locator('[data-side][aria-pressed=true]')).to_have_attribute('data-side',qa.SILK)
        pointer(page,'.case-preview','.stereo')
        qa.apartment(page)
        qa.movie(page,'silk')
        qa.log('PASS two versions queued separately, 3D disc matches selected PV, dial sets same-game recording for drag')

    def darkroom(page):
        url=home+'?motion=on&bay=night&wall='+qa.SILK+'&play='+qa.BLADE+'&next=steam-3920660&still='
        clip=home+'loft/replays/silk.mp4'
        for token in ['silk-660','blade-35','silk--5','https://invalid.example/']:
            page.goto(url+token,wait_until='domcontentloaded')
            qa.movie(page,'blade')
            expect(page.locator('.framed')).to_have_attribute('data-game',qa.SILK)
            assert not page.locator('[data-still]').count()
            assert clip not in page.requests
        page.route(clip,lambda r:r.abort())
        page.goto(url+'silk-300',wait_until='domcontentloaded')
        expect(page.locator('.framed')).to_have_attribute('data-still','failed',timeout=17500)
        qa.movie(page,'blade')
        page.locator('.framed').click()
        qa.ready(page,'poster')
        expect(page.locator('.film-time')).to_contain_text('暂时没取到')
        page.unroute(clip)
        page.locator('[data-develop]').click()
        expect(page.locator('.framed')).to_have_attribute('data-still','ready',timeout=17500)
        expect(page.locator('.film-time')).to_contain_text('00:10.00')
        qa.close(page)
        qa.movie(page,'blade')
        expect(page.locator('.waiting-cases')).to_have_attribute('data-top','steam-3920660')
        delayed=[]
        page.route(clip,lambda r:delayed.append(r))
        page.goto(url+'silk-115',wait_until='domcontentloaded')
        page.wait_for_selector('.framed[data-still=loading]')
        page.locator('.framed').click()
        qa.ready(page,'poster')
        page.locator('[data-follow]').click()
        qa.apartment(page)
        for r in delayed:r.abort()
        page.unroute(clip)
        qa.movie(page,'blade')
        assert not page.locator('.framed[data-still]').count()
        expect(page.locator('.framed')).to_have_attribute('data-game',qa.BLADE)
        page.add_init_script("""Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true})""")
        requests=len(page.requests)
        page.goto(url+'silk-0',wait_until='domcontentloaded')
        page.wait_for_selector('.framed[data-still=deferred]')
        page.locator('.framed').click()
        qa.ready(page,'poster')
        expect(page.locator('.film-time')).to_contain_text('省流')
        assert not [u for u in page.requests[requests:] if '.mp4' in u or '.m3u8' in u]
        page.locator('[data-develop]').click()
        expect(page.locator('.framed')).to_have_attribute('data-still','ready',timeout=17500)
        expect(page.locator('.film-time')).to_contain_text('00:00.00')
        assert page.locator('video').evaluate('v=>v.paused')
        qa.log('PASS malformed print links, aborted frame, retry, replacement while loading, untouched queue, Data Saver and frame zero')

    def letter(page):
        qa.movie(page,'blade')
        page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
          value:{writeText:async url=>window.letterLink=url}})""")
        page.keyboard.press('?')
        page.locator('[data-leave-note]').click()
        page.wait_for_selector('html[data-writing] canvas[data-sky=rain]')
        page.wait_for_function("!document.querySelector('.panorama').getAnimations().length")
        expect(page.locator('[data-inklink]')).to_be_disabled()
        page.keyboard.press('ArrowUp')
        page.keyboard.press('Space')
        page.keyboard.press('ArrowLeft')
        page.keyboard.press('Shift+ArrowLeft')
        page.keyboard.press('Control+z')
        x,y = center(page,'.mist-pane')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+65,y+80,steps=16)
        page.mouse.move(x+130,y,steps=16)
        page.mouse.up()
        page.mouse.click(x+155,y-45)
        page.locator('[data-inklink]').click()
        url=page.evaluate('letterLink')
        fragment = urlsplit(url).fragment
        assert re.fullmatch(r'mist=1[A-Za-z0-9_-]{16,960}',fragment)
        kinds=page.evaluate("""async hash=>(await import('./loft/mist.js?v=20')).readMist(hash)
                            .filter(pt=>pt.kind!==1).map(pt=>pt.kind)""",'#'+fragment)
        assert kinds==[2,0,2],kinds
        page.locator('[data-replay]').click()
        page.wait_for_selector('[data-letter=drawing]')
        page.wait_for_selector('[data-letter=still]')
        page.keyboard.press('Escape')
        expect(page.locator('.mist-editor')).to_be_hidden()
        page.keyboard.press('?')
        page.locator('[data-link]').click()
        assert page.evaluate('letterLink')==url.split('#')[0]
        assert not page.errors
        another = qa.visit(browser,home,390,844,'reduce',True,suffix=url[len(home):])
        try:
            assert another.url==home
            another.wait_for_selector('[data-letter=still] canvas[data-sky=rain]')
            assert another.eval_on_selector('video','v=>v.paused')
            another.locator('[data-pause-scene]').tap()
            another.wait_for_selector('[data-letter=drawing]')
            another.wait_for_selector('[data-letter=drying]')
            expect(another.locator('[data-sound]')).to_have_attribute('aria-pressed','false')
            assert not any('/loft/sound/' in u or '#mist=' in u for u in another.requests)
            another.touchscreen.tap(139,436)
            expect(another.locator('[data-letter]')).to_have_count(0)
            qa.track(another)
        finally:
            another.close()
        qa.log('PASS deliberate rain letter, keyboard, mouse, undo, ordinary copy, still on phone, replay and take over')

    def without_cache(page):
        # The previous document may still finish a live request while we
        # navigate. Clear its snapshot in the new document, before the app
        # reads it. Keep the session's last game to exercise deep links.
        key = page.evaluate("async () => (await import('./content.js')).CACHE_KEY")
        page.add_init_script("if (window === window.top) localStorage.removeItem(" + json.dumps(key) + ")")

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
        without_cache(page)
        page.emulate_media(reduced_motion='reduce')
        page.goto(home+'?play='+missing,wait_until='domcontentloaded')
        page.evaluate("async()=>{window.hub=await import('./loft/welcome.js?v=14')}")
        page.wait_for_function("hub.journalForGame()?.mode==='bundled'")
        assert page.evaluate("id=>!hub.journalForGame().games.some(g=>g.id===id)", missing)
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
        without_cache(page)
        page.goto(home+'?motion=on&play='+qa.BLADE,wait_until='domcontentloaded')
        page.evaluate("async()=>{window.hub=await import('./loft/welcome.js?v=14')}")
        page.wait_for_function("!hub.loadingLibrary() && hub.journalForGame()?.mode==='bundled'")
        assert page.evaluate("id=>!hub.journalForGame().games.some(g=>g.id===id)", qa.BLADE)
        qa.movie(page,'blade')
        qa.coupled(page,qa.BLADE)
        for step,key in [('ArrowRight','silk'),('ArrowLeft','blade')]:
            page.locator('.stereo').press(step)
            qa.movie(page,key)
        qa.log('PASS station missing from stale snapshot, live journal offline, two personal recordings and return')

    def pile(page):
        # A spine dropped on the rug must not retune or restart the current TV.
        silk = '.painted-rack [data-game="steam-1030300"]'
        qa.movie(page,'blade')
        start = page.eval_on_selector('video', 'v=>v.currentTime')
        pointer(page,silk,'.stack',True)
        assert not page.locator('.waiting-cases').count()
        pointer(page,silk,'.stack',dest=picture('stack-drag'))
        pointer(page,silk,'.stack')
        expect(page.locator('.waiting-cases')).to_have_attribute('data-top',qa.SILK)
        assert page.evaluate('libraryCheck.lineup.ids') == [qa.SILK]
        assert qa.movie(page,'blade')[0] > start
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        search = page.locator('.search-spine input')
        search.fill('switch-0100770008dd8000')
        expect(page.locator('.pull-out [data-take]')).to_have_attribute('data-take','switch-0100770008dd8000')
        assert not page.locator('[data-enqueue]').count()
        search.fill('steam-3974650')
        page.locator('[data-enqueue="steam-3974650"]').click()
        expect(page.locator('[data-enqueue]')).to_have_attribute('aria-pressed','true')
        search.fill('steam-3920660')
        pointer(page,'.case-preview','.stack')
        qa.apartment(page)
        assert page.evaluate('libraryCheck.lineup.ids') == [qa.SILK,'steam-3974650','steam-3920660']
        qa.movie(page,'blade')
        page.mouse.move(111,184)
        qa.take_image(page,dest,'rug-full')
        page.locator('.stack').click()
        qa.ready(page,'playing')
        expect(page.locator('.on-the-rug .put-in')).to_have_count(3)
        assert page.locator('#playing').is_visible()
        assert page.locator('.on-the-rug img').evaluate_all('imgs=>Promise.all(imgs.map(i=>i.decode())).then(()=>imgs.every(i=>i.naturalWidth))')
        qa.take_image(page,dest,'rug-list')
        x,y = center(page,'.on-the-rug li:first-child .put-in')
        u,v = center(page,'.on-the-rug li:last-child .put-in')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(u,v,steps=11)
        expect(page.locator('[data-raised]')).to_be_visible()
        page.keyboard.press('Escape')
        page.mouse.up()
        expect(page.locator('[data-arranging]')).to_have_count(0)
        assert page.evaluate('libraryCheck.lineup.ids') == [qa.SILK,'steam-3974650','steam-3920660']
        page.mouse.move(u,v)
        page.mouse.down()
        page.mouse.move(x,y,steps=11)
        page.mouse.up()
        expect(page.locator('.on-the-rug li').first).to_have_attribute('data-station','steam-3920660')
        page.locator('.put-in').first.press('ArrowRight')
        page.locator('.put-in').nth(1).press('ArrowRight')
        assert page.evaluate('libraryCheck.lineup.ids') == [qa.SILK,'steam-3974650','steam-3920660']
        page.locator('.on-the-rug [data-first]').last.click()
        expect(page.locator('.on-the-rug li').first).to_have_attribute('data-station','steam-3920660')
        page.locator('.put-in').first.press('ArrowRight')
        page.locator('.on-the-rug [data-remove]').last.click()
        page.locator('[data-hold]').click()
        expected = [qa.SILK,'steam-3920660']
        assert page.evaluate('libraryCheck.lineup.ids') == expected
        link = page.evaluate('libraryCheck.roomLink()')
        params = parse_qs(urlsplit(link).query)
        assert params['next'] == ['.'.join(expected)] and params['hold'] == ['1']
        qa.close(page)
        page.reload(wait_until='domcontentloaded')
        qa.movie(page,'blade')
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        expect(page.locator('[data-cycle]')).to_have_text('单片循环')
        expect(page.locator('[data-list-link]')).to_have_text('片单 2')
        page.eval_on_selector('video','v=>v.currentTime=v.duration-.45')
        page.wait_for_function('document.querySelector("video").currentTime<3')
        qa.movie(page,'blade')
        page.locator('[data-cycle]').click()
        expect(page.locator('[data-cycle]')).to_have_text('按片单放')
        for clip,left in [('silk',1),('sora',0)]:
            page.eval_on_selector('video','v=>v.currentTime=v.duration-.4')
            qa.movie(page,clip)
            expect(page.locator('.waiting-cases img')).to_have_count(left)
        expect(page.locator('[data-cycle]')).to_have_text('单片循环')
        expect(page.locator('[data-list-link]')).to_be_hidden()
        qa.close(page)
        page.goto(link+'&motion=on',wait_until='domcontentloaded')
        qa.movie(page,'blade')
        page.locator('.stack').click()
        qa.ready(page,'playing')
        expect(page.locator('[data-hold]')).to_have_text('继续接播')
        page.locator('.put-in').last.click()
        qa.apartment(page)
        qa.movie(page,'sora')
        expect(page.locator('.waiting-cases')).to_have_attribute('data-top',qa.SILK)
        qa.log('PASS rug from spine and shelf, deduplication, order, pause across reload, auto advance, link and selected play')

    def recovery(page):
        # Stop both paths for the next PV. Retrying must not fall back to the
        # game ID's default recording or remove the next item before playback.
        pv = qa.SILK+'-pv'
        url = page.evaluate("""async id=>(await import('./loft/programs.js?v=15')).byStation.get(id).hlsURL""",pv)
        alt = url.replace('.akamai.', '.fastly.')
        def lost(r):
            r.fulfill(status=404,headers={'access-control-allow-origin':'*'},body='not found')
        page.route(url,lost)
        page.route(alt,lost)
        page.goto(home+'?motion=on&play='+qa.BLADE+'&next='+pv+'.'+qa.SILK,wait_until='domcontentloaded')
        qa.movie(page,'blade')
        page.eval_on_selector('video','v=>v.currentTime=v.duration-.35')
        page.wait_for_selector('.television-glass[data-signal="点电视重试"]',state='attached',timeout=22000)
        assert url in page.requests and alt in page.requests
        expect(page.locator('.waiting-cases')).to_have_attribute('data-top',pv)
        expect(page.locator('.waiting-cases img')).to_have_count(2)
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        expect(page.locator('[data-tv-play]')).to_have_text('重试播放')
        expect(page.locator('[data-film="6"]')).to_have_attribute('aria-pressed','true')
        page.unroute(url)
        page.unroute(alt)
        page.locator('[data-tv-play]').click()
        qa.movie(page)
        expect(page.locator('.waiting-cases')).to_have_attribute('data-top',qa.SILK)
        expect(page.locator('.waiting-cases img')).to_have_count(1)
        assert page.requests.count(url)==2
        page.eval_on_selector('video','v=>v.currentTime=v.duration-.65')
        qa.movie(page,'silk')
        expect(page.locator('.waiting-cases')).to_have_count(0)
        qa.log('PASS queued official PV, both routes blocked, retained, retried, then same-game recording')

    def segments(page):
        game='switch-01006b601380e000'
        page.goto(home+'?motion=on&play='+game+'&next='+qa.BLADE,wait_until='domcontentloaded')
        clips = page.evaluate("""async id=>(await import('./loft/programs.js?v=15')).byId.get(id).scenes""",game)
        assert len(clips)==3
        for clip in clips:
            page.wait_for_function("url=>document.querySelector('video').currentSrc===url",arg=clip,timeout=22000)
            qa.movie(page)
            expect(page.locator('.waiting-cases')).to_have_attribute('data-top',qa.BLADE)
            page.eval_on_selector('video','v=>v.currentTime=v.duration-.35')
        qa.movie(page,'blade')
        expect(page.locator('.waiting-cases')).to_have_count(0)
        qa.log('PASS three real scenes in order before automatic take from the rug')

    def save_data(page):
        page.add_init_script("Object.defineProperty(navigator,'connection',{value:{saveData:true}})")
        page.goto(home+'?motion=on&play='+qa.BLADE+'&next='+qa.SILK+'.steam-3974650',wait_until='domcontentloaded')
        page.wait_for_selector('.waiting-cases')
        assert page.evaluate('document.querySelector("video").paused')
        page.locator('.stack').click()
        qa.ready(page,'playing')
        expect(page.locator('.on-the-rug header small')).to_contain_text('点封面放映')
        page.locator('.put-in').first.click()
        qa.ready(page,'tv')
        qa.movie(page,'silk')
        expect(page.locator('.waiting-cases')).to_have_attribute('data-top','steam-3974650')
        expect(page.locator('[data-cycle]')).to_have_text('单次放映')
        page.eval_on_selector('video','v=>v.currentTime=v.duration-.4')
        expect(page.locator('[data-tv-play]')).to_have_text('重新播放')
        assert page.evaluate('document.querySelector("video").ended')
        assert not any(u.endswith('/loft/replays/sword.mp4') for u in page.requests)
        qa.log('PASS simulated Data Saver, deliberate playback in foreground, no background advance')

    for action in [audio,move,touch,still,network,pad,sky,share,letter,print_frame,darkroom,sides,keys,direct,backup,pile,recovery,segments,save_data,calendar,day_phone,calendar_data,sofa,sofa_phone,turn_bay,turn_dark]:
        if only and only!=action.__name__:
            continue
        # Firefox suppresses mouse PointerEvents in touch-only emulation.
        hybrid = action==turn_bay and browser.browser_type.name=='chromium'
        p = new(hybrid or action in (touch,day_phone,sofa_phone,turn_dark), action==still, action==turn_bay)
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
