"""Real inputs and decoded audio for the optional interactive loft checks."""
from pathlib import Path
from playwright.sync_api import expect
import base64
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

    def new(touch=False,reduced=False,portrait=False,muted=False):
        p = qa.visit(browser,home,390 if touch or portrait else 1440,844 if touch or portrait else 900,
                     'reduce' if reduced else 'no-preference',touch,
                     '?play='+qa.BLADE if reduced else '?motion=on&play='+qa.BLADE,muted=muted)
        p.evaluate("async()=>{window.libraryCheck=await import('./loft/furniture.js?v=39')}")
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
        water(page,715,464)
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
        assert page.evaluate("mix.context && document.querySelector('[data-volume]').value==='86'")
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
          pad.reads=0
          Object.defineProperty(navigator,'getGamepads',{value:()=>{pad.reads++;return pad.connected?[pad]:[]}})
          window.dispatchEvent(new Event('gamepadconnected'))
        }""")
        page.wait_for_selector('.controller-hint')
        def press(index, ms=117):
            # Slow software rendering can take more than one short press per
            # frame. Verify that the browser sampled both edges of the button.
            n=page.evaluate("i=>{controllerCheck.buttons[i].pressed=true;return controllerCheck.reads}",index)
            page.wait_for_timeout(ms)
            page.wait_for_function('n=>controllerCheck.reads>n',arg=n)
            n=page.evaluate("i=>{controllerCheck.buttons[i].pressed=false;return controllerCheck.reads}",index)
            page.wait_for_timeout(91)
            page.wait_for_function('n=>controllerCheck.reads>n',arg=n)
        press(3)
        qa.apartment(page)
        press(9)
        expect(page.locator('.stereo')).to_have_attribute('data-pointed','')
        first_row=spines(page)
        press(8,450)
        expect(page.locator('.display-shelf')).to_be_visible()
        press(15)
        expect(page.locator('[data-slot="1"]')).to_have_attribute('data-front','')
        press(4)
        assert spines(page)==[qa.SILK,qa.BLADE,*first_row[2:]]
        press(2)
        assert spines(page)==first_row
        press(1)
        expect(page.locator('.display-shelf')).to_be_hidden()
        press(6,520)
        expect(page.locator('.screen-face')).to_be_visible()
        expect(page.locator('.stereo')).to_have_attribute('data-pointed','')
        press(6)
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        qa.movie(page,'blade')
        press(3,650)
        qa.ready(page,'shelf')
        first=page.locator('[data-pick][aria-pressed=true]').get_attribute('data-pick')
        press(8)
        expect(page.locator('.display-shelf')).to_have_attribute('data-offered','')
        press(2)
        expect(page.locator('.display-shelf')).to_have_attribute('data-offered','')
        press(15)
        press(0)
        expect(page.locator('[data-slot="1"]')).to_have_attribute('data-game',first)
        press(2)
        assert spines(page)==first_row
        press(1)
        qa.apartment(page)
        press(3)
        qa.ready(page,'shelf')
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
        channel=page.locator('.panorama').get_attribute('data-showing')
        press(15)
        expect(title).not_to_have_text(before)
        press(4)
        expect(title).to_have_text(before)
        press(7)
        expect(page.locator('.ticket')).to_have_attribute('data-reverse','')
        press(7)
        expect(page.locator('.ticket-front')).not_to_have_attribute('inert','')
        press(5)
        expect(title).not_to_have_text(before)
        press(14)
        expect(title).to_have_text(before)
        expect(page.locator('.panorama')).to_have_attribute('data-showing',channel)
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
        press(7)
        mailed(page,'steam-3814504880')
        original=page.url
        press(14)
        assert original!=page.url and page.url.endswith('-1514-221')
        press(0)
        style=(int(original.split('-ink-')[1][0])+1)%3
        assert '-ink-'+str(style)+'-' in page.url
        press(6)
        expect(page.locator('.post-office[data-back]')).to_be_visible()
        expect(page.locator('[data-return=cloud]')).to_have_text(['让海湾放晴','让海湾入夜','让海湾下雨'][style])
        press(6)
        expect(page.locator('.post-office[data-back]')).to_have_count(0)
        press(1)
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
        press(8)
        press(7)
        assert page.evaluate('libraryCheck.lineup.ids')==[id for id in first_row if id!=qa.SILK]
        press(1)
        expect(page.locator('.display-shelf')).to_be_hidden()
        page.evaluate("""()=>{controllerCheck.connected=false
          window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:controllerCheck}))}""")
        page.wait_for_selector('[data-pointed]',state='detached')
        reads=page.evaluate('controllerCheck.reads')
        page.evaluate('controllerCheck.buttons[3].pressed=true')
        page.wait_for_timeout(250)
        assert page.evaluate('controllerCheck.reads')==reads
        qa.apartment(page)
        qa.log('PASS simulated controller, deliberate activation, View, swap, undo, batch queue, hold, 3D case, insert, TV, disconnect')

    def water(page,x,y):
        # The ferry crosses the same points. Keep both original water
        # targets in this test, waiting for the hull to pass before clicking.
        page.mouse.move(730,245)
        page.wait_for_function("""([x,y])=>{
          const boat=document.querySelector('.mail-boat').getBoundingClientRect()
          return document.elementFromPoint(x,y)===document.querySelector('.vista') &&
            (!boat.width || x<boat.left-9 || x>boat.right+9)
        }""",arg=[x,y])
        page.mouse.click(x,y)
        expect(page.locator('.post-office')).to_have_count(0)

    def sky(page):
        qa.movie(page,'blade')
        water(page,660,462)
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
        page.evaluate("""()=>{navigator.clipboard.writeText=async()=>{throw Error('denied')}}""")
        page.locator('[data-link]').click()
        field=page.locator('.room-map input')
        expect(field).to_be_focused()
        expect(page.locator('[data-link]')).to_have_text('已选中，请复制')
        assert field.evaluate("""(e,link)=>{
          const r=e.getBoundingClientRect(), bar=e.parentElement.getBoundingClientRect()
          return e.value===link && e.selectionStart===0 && e.selectionEnd===e.value.length &&
            r.left>=bar.left && r.right<=bar.right && e.parentElement.scrollWidth<=e.parentElement.clientWidth+1
        }""",link)
        page.evaluate("""()=>{navigator.clipboard.writeText=async url=>window.roomCopy=url}""")
        page.locator('[data-link]').click()
        expect(field).to_have_count(0)
        expect(page.locator('[data-link]')).to_have_text('客厅链接已复制')
        page.evaluate("""()=>{navigator.clipboard.writeText=()=>new Promise((_,reject)=>window.failLater=reject)}""")
        page.locator('[data-link]').click()
        page.locator('[data-fold]').click()
        page.locator('[data-explore]').click()
        page.evaluate("()=>failLater(Error('late rejection'))")
        expect(field).to_have_count(0)
        expect(page.locator('[data-link]')).to_have_text('复制客厅链接')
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
            another = qa.visit(browser,home,1024,768,reduced,suffix='?'+url.query,muted=True)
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
          const {library}=await import('./loft/furniture.js?v=39')
          const {selectBooks}=await import('./loft/collection.js?v=31')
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
        slider=page.locator('[data-tv-time]')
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
            assert other.url.endswith(direct)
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
        another = qa.visit(browser,home,390,844,'reduce',True,suffix=url[len(home):],muted=True)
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

    def visible_film(page):
        # Check the browser's composited result. A decoded video can still
        # be entirely hidden by the canvas displaying the fallback poster.
        glass=page.locator('.panorama[data-beaming] .television-glass[data-ready]')
        expect(glass).to_be_visible()
        rect=glass.bounding_box()
        clip={k:round(rect[k]+rect[dim]*.24) for k,dim in [('x','width'),('y','height')]}
        clip.update({k:round(rect[k]*.52) for k in ('width','height')})
        def screen_pixels():
            png=page.screenshot(clip=clip)
            return page.evaluate("""async raw=>{
                const bytes=Uint8Array.from(atob(raw),c=>c.charCodeAt(0))
                const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
                const tile=document.createElement('canvas')
                tile.width=48;tile.height=27
                const context=tile.getContext('2d')
                context.drawImage(image,0,0,48,27)
                image.close()
                return Array.from(context.getImageData(0,0,48,27).data)
            }""",base64.b64encode(png).decode('ascii'))
        first=screen_pixels()
        deltas=[]
        for _ in range(4):
            page.wait_for_timeout(470)
            other=screen_pixels()
            deltas.append(round(sum(abs(x-y) for x,y in zip(first,other))/len(first),2))
            if deltas[-1]>3:break
        layers=glass.evaluate("""g=>[g,g.parentElement.querySelector('canvas[data-detail=flight]')].map(e=>Number(getComputedStyle(e).zIndex))""")
        assert max(deltas)>3 and layers[0]>layers[1],(deltas,layers)
        qa.log('PASS projected image pixels change on screen, above fallback',deltas,layers)

    def project(page):
        # The existing video changes planes, even when caught mid-travel.
        start = qa.movie(page,'blade')
        page.evaluate("""()=>{window.reel=document.getElementById('tv-video');window.pauses=0;
            reel.addEventListener('pause',()=>pauses++)}""")
        same=len([s for s in page.requests if s.endswith('blade.mp4')])
        pull=page.locator('.screen-pull')
        face=page.locator('.screen-face')
        x,y=center(page,'.screen-pull')
        pos=lambda:float(page.locator('.panorama').evaluate("e=>e.style.getPropertyValue('--unrolled')"))
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x,y+175,steps=12)
        a=pos()
        assert .4<a<.65, a
        page.wait_for_timeout(280)
        assert pos()==a and page.evaluate('!reel.paused')
        page.mouse.move(x,y+68,steps=6)
        assert 0<pos()<a
        page.keyboard.press('Escape')
        page.mouse.up()
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        pull.click()
        expect(face).to_be_visible()
        assert pos()==1
        page.keyboard.press('c')
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+4,y+235,steps=16)
        page.mouse.up()
        expect(face).to_be_visible()
        expect(page.locator('.cinema-deck strong')).to_contain_text('影之刃零')
        expect(page.locator('.disc-dial')).to_be_visible()
        assert len([s for s in page.requests if s.endswith('blade.mp4')])==same
        page.locator('.floor-case').hover()
        page.wait_for_timeout(250)
        assert page.evaluate("!document.querySelector('.panorama[data-edition]') && !reel.paused")
        advanced=qa.movie(page,'blade')
        assert all(b>a for a,b in zip(start,advanced)) and page.evaluate("""!pauses &&
             reel===document.querySelector('.panorama .television-glass video') && document.querySelectorAll('video').length===1""")
        qa.take_image(page,dest,'project')
        visible_film(page)
        page.keyboard.press('?')
        expect(page.locator('.room-map')).to_be_visible()
        page.keyboard.press('Escape')
        expect(page.locator('.room-map')).to_be_hidden()
        expect(face).to_be_visible()
        page.keyboard.press('h')
        expect(page.locator('html[data-scenery]')).to_have_count(1)
        page.keyboard.press('Escape')
        expect(face).to_be_visible()
        # Escape cancels picking up a frame, even before it has moved.
        page.mouse.move(*center(page,'.screen-face'))
        page.mouse.down()
        page.keyboard.press('Escape')
        page.mouse.up()
        qa.apartment(page)
        expect(face).to_be_visible()
        face.click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        page.wait_for_function('reel.paused')
        page.keyboard.press('c')
        qa.ready(page,'tv')
        page.keyboard.press('Escape')
        qa.apartment(page)
        expect(face).to_be_visible()
        at=page.evaluate('reel.currentTime')
        page.set_viewport_size(dict(width=390,height=844))
        page.wait_for_function("document.querySelector('.screen-face').getBoundingClientRect().width<390")
        expect(page.locator('.disc-dial')).to_be_visible()
        assert page.evaluate('reel.paused && reel.currentTime')==at
        page.locator('.disc-dial').press('ArrowRight')
        page.wait_for_function("!reel.seeking && reel.readyState>=2")
        assert abs(page.evaluate('reel.currentTime')-at-1)<.1 and page.evaluate('reel.paused')
        page.keyboard.press('Escape')
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        expect(page.locator('.disc-dial')).to_be_hidden()
        assert page.evaluate('reel.paused')
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        qa.close(page)
        qa.movie(page,'blade')
        page.keyboard.press('c')
        expect(face).to_be_visible()
        page.keyboard.press('?')
        page.locator('[data-leave-note]').click()
        page.wait_for_selector('html[data-writing]')
        expect(face).to_be_hidden()
        expect(page.locator('[data-beaming]')).to_have_count(0)
        page.keyboard.press('Escape')
        page.wait_for_function("!document.documentElement.hasAttribute('data-writing')")
        qa.log('PASS pull, reverse, cancel, project, no new request or pause, map, scenery, Escape, paused rotation, rain letter')

    def spin(page):
        import math
        qa.movie(page,'blade')
        page.keyboard.press('c')
        page.wait_for_selector('.disc-dial')
        page.evaluate("""()=>{window.reel=document.getElementById('tv-video');reel.currentTime=8}""")
        page.wait_for_function("!reel.seeking && !reel.paused")
        def rotate(amount, cancel=False):
            x,y=center(page,'.disc-dial')
            page.mouse.move(x,y-52)
            page.mouse.down()
            page.wait_for_function('reel.paused')
            before=page.evaluate('reel.currentTime')
            for i in range(1,21):
                t=math.pi*amount*i/20
                page.mouse.move(x+52*math.sin(t),y-52*math.cos(t))
            page.wait_for_function("!reel.seeking && reel.readyState>=2")
            page.wait_for_timeout(175)
            after=page.evaluate('reel.currentTime')
            assert page.evaluate('reel.paused')
            assert abs(after-before-amount*page.evaluate('reel.duration')/4)<.075,(before,after,amount)
            if cancel:page.keyboard.press('Escape')
            page.mouse.up()
            page.wait_for_function("!document.querySelector('.disc-dial[data-held]') && !reel.seeking")
            return before,after
        a,b=rotate(.5)
        assert qa.movie(page,'blade')[0]>=b-.01
        p,q=rotate(-.75,True)
        now=qa.movie(page,'blade')[0]
        assert p-.05<=now<p+1,(p,q,now)
        expect(page.locator('.screen-face')).to_be_visible()
        page.locator('.screen-face').click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        page.wait_for_function('reel.paused')
        qa.close(page)
        expect(page.locator('.disc-dial')).to_be_visible()
        start,end=rotate(-.5)
        page.wait_for_timeout(480)
        assert abs(page.evaluate('reel.currentTime')-end)<.02 and page.evaluate('reel.paused')
        page.locator('.disc-dial').press('Home')
        page.wait_for_function('!reel.seeking && reel.currentTime<.01')
        page.locator('.disc-dial').press('Shift+ArrowRight')
        page.wait_for_function('!reel.seeking && Math.abs(reel.currentTime-5)<.05')
        pointer(page,'.screen-face','.framed')
        expect(page.locator('.framed')).to_have_attribute('data-still','ready')
        assert page.evaluate("libraryCheck.wallStill().token")=='blade-150'
        qa.log('PASS real disc motion, clockwise, reverse, Escape restores time, deliberate pause, keyboard and still',a,b,p,q)

    def matinee(page):
        qa.movie(page,'blade')
        page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
          value:{writeText:async url=>window.projectionURL=url}})""")
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(qa.SILK)
        pointer(page,'.case-preview','.screen-pull',dest=picture('drop-pulley'))
        qa.apartment(page)
        face=page.locator('.screen-face')
        expect(face).to_be_visible()
        qa.movie(page,'silk')
        expect(page.locator('.cinema-deck strong')).to_contain_text('丝之歌')
        pointer(page,'.painted-rack [data-game="steam-4115450"]','.screen-face')
        qa.movie(page,'blade')
        expect(page.locator('.cinema-deck strong')).to_contain_text('影之刃零')
        pointer(page,'.screen-face','.framed',cancel=True)
        expect(face).to_be_visible()
        pointer(page,'.screen-face','.framed')
        expect(page.locator('.framed')).to_have_attribute('data-still','ready')
        face.press('ArrowRight')
        qa.movie(page,'silk')
        face.hover()
        page.mouse.wheel(0,-130)
        qa.movie(page,'blade')
        pointer(page,'.painted-rack [data-game="steam-1030300"]','.stack')
        page.keyboard.press('?')
        page.locator('[data-link]').click()
        page.wait_for_function("typeof projectionURL==='string'")
        href=page.evaluate('projectionURL')
        query=parse_qs(urlsplit(href).query)
        assert query['screen']==['down'] and query['play']==[qa.BLADE] and query['next']==[qa.SILK]
        assert query['still'][0].startswith('blade-') and 'motion' not in query
        other=qa.visit(browser,home,390,844,suffix=href[len(home):])
        try:
            expect(other.locator('.screen-face')).to_be_visible()
            qa.movie(other,'blade')
            expect(other.locator('.framed')).to_have_attribute('data-still','ready',timeout=15000)
            expect(other.locator('.waiting-cases')).to_have_attribute('data-top',qa.SILK)
            other.eval_on_selector('#tv-video','v=>v.currentTime=v.duration-.48')
            qa.movie(other,'silk')
            expect(other.locator('.cinema-deck strong')).to_contain_text('丝之歌')
            visible_film(other)
            expect(other.locator('.framed')).to_have_attribute('data-game',qa.BLADE)
            expect(other.locator('.waiting-cases')).to_be_hidden()
            qa.track(other)
        finally:other.close()
        qa.log('PASS cabinet to cord, new film on cloth, still, keys and wheel, queue and shared projection in fresh context',href)

    def reel_touch(page):
        import math
        qa.movie(page,'blade')
        session = page.context.new_cdp_session(page)
        def send(kind,coords=None):
            points = [] if coords is None else [dict(x=coords[0],y=coords[1],id=1)]
            session.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=points))
        def gesture(target,dx,dy,cancel=False):
            x,y=center(page,target)
            send('Start',(x,y))
            for i in range(1,11):send('Move',(x+dx*i/10,y+dy*i/10))
            send('Cancel' if cancel else 'End')
        face=page.locator('.screen-face')
        gesture('.screen-pull',3,87,True)
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        expect(face).to_be_hidden()
        gesture('.screen-pull',3,93)
        expect(face).to_be_visible()
        qa.movie(page,'blade')
        gesture('.screen-face',-75,37)
        qa.movie(page,'silk')
        expect(page.locator('[data-still]')).to_have_count(0)
        gesture('.screen-face',77,-6)
        qa.movie(page,'blade')
        gesture('.screen-face',-45,-95,True)
        qa.apartment(page)
        assert not page.locator('[data-lifting],[data-carrying],.carried-edition').count()
        pointer(page,'.screen-face','.framed',touch=True,hold=True)
        expect(page.locator('.framed')).to_have_attribute('data-still','ready')
        page.wait_for_timeout(240)
        face.tap()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').tap()
        page.wait_for_function("document.querySelector('video').paused")
        page.locator('.loft-panel-close').tap()
        qa.apartment(page)
        expect(page.locator('.disc-dial')).to_be_visible()
        x,y=center(page,'.disc-dial')
        start=page.eval_on_selector('video','v=>v.currentTime')
        send('Start',(x,y-20))
        for i in range(1,13):
            a=i*math.pi/24
            send('Move',(x+20*math.sin(a),y-20*math.cos(a)))
        send('End')
        page.wait_for_function("!document.querySelector('video').seeking")
        end=page.eval_on_selector('video','v=>v.currentTime')
        assert 3.75<end-start<4.25 and page.eval_on_selector('video','v=>v.paused'),(start,end)
        gesture('.screen-pull',-5,-68)
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        page.locator('.screen-pull').tap()
        expect(face).to_be_visible()
        gesture('.screen-face',0,0)
        qa.ready(page,'tv')
        session.detach()
        qa.log('PASS touch, interrupted pull, diagonal swipe, reverse, cancellation, held still, tap and quarter-turn',start,end)

    def reel_modes(page):
        # Start with both playback preferences disabled, including on the shared link.
        page.add_init_script("Object.defineProperty(navigator,'connection',{value:{saveData:true}})")
        page.goto(home+'?screen=down&play='+qa.BLADE,wait_until='domcontentloaded')
        face=page.locator('.screen-face')
        expect(face).to_be_visible()
        count=lambda:len([s for s in page.requests if s.endswith('blade.mp4')])
        page.wait_for_timeout(360)
        assert not count() and page.eval_on_selector('video','v=>v.paused')
        page.locator('.screen-pull').click()
        expect(face).to_be_hidden()
        page.keyboard.press('c')
        expect(face).to_be_visible()
        assert not count()
        face.click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        qa.movie(page,'blade')
        qa.close(page)
        page.wait_for_function("document.querySelector('video').paused")
        page.keyboard.press('c')
        page.keyboard.press('c')
        assert page.eval_on_selector('video','v=>v.paused')
        page.goto(home+'?motion=on&screen=down&play=switch-0100770008dd8000',wait_until='domcontentloaded')
        expect(face).to_be_visible()
        expect(page.locator('.cinema-deck strong')).to_have_text('怪物猎人 GU')
        expect(page.locator('.disc-dial')).to_be_hidden()
        expect(page.locator('.cinema-deck span')).to_be_hidden()
        expect(face).not_to_have_attribute('data-recording','')
        assert page.eval_on_selector('video','v=>v.paused && !v.currentSrc')
        qa.take_image(page,dest,'project-still')
        face.click()
        qa.ready(page,'tv')
        expect(page.locator('.credits h3')).to_have_text('怪物猎人 GU')
        qa.log('PASS shared curtain, reduced motion, Data Saver, no unsolicited playback, explicit play, still-only film')

    def reel_pv(page):
        # Select the other side for a game with both kinds of footage.
        qa.movie(page,'blade')
        page.keyboard.press('c')
        page.wait_for_selector('.screen-face')
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(qa.SILK)
        page.locator('[data-side="'+qa.SILK+'-pv"]').click()
        pointer(page,'.case-preview','.screen-face')
        qa.apartment(page)
        qa.movie(page)
        expect(page.locator('.cinema-deck small')).to_have_text('Steam 官方预告')
        visible_film(page)
        expect(page.locator('.screen-face')).not_to_have_attribute('data-recording','')
        expect(page.locator('.panorama')).to_have_attribute('data-channel','6')
        assert any('/'+qa.SILK.split('-')[1]+'/' in path for path in qa.track(page))
        page.locator('.screen-face').click()
        qa.ready(page,'tv')
        expect(page.locator('[data-snap]')).to_be_hidden()
        page.locator('[data-film="2"]').click()
        qa.movie(page,'silk')
        qa.close(page)
        expect(page.locator('.screen-face')).to_have_attribute('data-recording','')
        pointer(page,'.screen-face','.framed')
        expect(page.locator('.framed')).to_have_attribute('data-still','ready')
        qa.log('PASS cabinet-selected official Steam trailer in projector, own recording, clean still')

    shelf_key = 'loft-six-boxes-v1'
    sora = 'steam-3920660'
    sword = 'steam-3974650'

    def spines(page):
        return page.eval_on_selector_all('.painted-rack a','els=>els.map(e=>e.dataset.game)')

    def shelf_row(page):
        page.wait_for_function("Array.from(document.querySelectorAll('.rack-case img')).filter(e=>e.naturalWidth).length===6")
        row = spines(page)
        assert row == page.eval_on_selector_all('.rack-case','els=>els.map(e=>e.dataset.game)')
        assert len(row)==len(set(row))==6
        assert page.evaluate("""()=>[...document.querySelectorAll('.rack-case')].every((e,i)=>{
          const a=document.querySelector('.painted-rack').children[i]
          return a.hash==='#shelf='+e.dataset.game && e.hash==='#box='+e.dataset.game &&
            e.querySelector('img').src.endsWith('/'+e.dataset.game+'.webp')
        })""")
        return row

    def cabinet_box(page, game):
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(game)
        expect(page.locator('.case-preview')).to_have_attribute('href','#box='+game)

    def shelve(page,game,where,cancel=False,phone=False):
        x,y = center(page,'.case-preview')
        u,v = center(page,'.painted-rack')
        if phone:
            session = page.context.new_cdp_session(page)
            def finger(kind,x,y):
                points=[] if kind=='touchEnd' else [dict(x=x,y=y,id=1)]
                session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
            finger('touchStart',x,y)
            for i in range(1,12):
                finger('touchMove',x+(u-x)*i/11,y+(v-y)*i/11)
        else:
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(u,v,steps=12)
        expect(page.locator('.display-shelf')).to_be_visible()
        expect(page.locator('html[data-passing]')).to_have_count(1)
        dest_case = '[data-slot="%d"]'%where
        a,b = center(page,dest_case)
        if phone:
            for i in range(1,14):
                finger('touchMove',u+(a-u)*i/13,v+(b-v)*i/13)
        else:
            page.mouse.move(a,b,steps=17)
        expect(page.locator(dest_case)).to_have_attribute('data-front','')
        expect(page.locator('.painted-rack')).to_have_class(re.compile('waiting'))
        if dest:
            qa.take_image(page,dest,'position-'+('phone' if phone else 'cover'))
        if cancel:page.keyboard.press('Escape')
        if phone:
            finger('touchEnd',a,b)
            session.detach()
        else:page.mouse.up()
        page.wait_for_function("!document.querySelector('.waiting,[data-passing],[data-carrying],.carried-edition,[data-lifting],[data-picking]')")
        if cancel:
            qa.ready(page,'shelf')
            expect(page.locator('.search-spine input')).to_have_value(game)
            expect(page.locator('.display-shelf')).to_be_hidden()
        else:
            qa.apartment(page)
            expect(page.locator(dest_case)).to_have_attribute('data-game',game)
            expect(page.locator('.display-shelf')).to_be_visible()
            assert shelf_row(page)[where]==game

    def rack(page):
        qa.movie(page,'blade')
        original=shelf_row(page)
        # A player can start dragging during the opening spring, including
        # the first slow frame after the 3D cabinet hands the pointer back.
        def check_opening():
            ok=page.evaluate("""()=>{
              const tray=document.querySelector('.display-shelf')
              const cells=[...tray.querySelectorAll('.rack-case')]
              const moving=tray.getAnimations({subtree:true}).filter(a=>a.id==='shelf-open'||a.effect.target.matches('.tray-rail'))
              if(!moving.length)return false
              const measure=()=>cells.map(el=>{
                const r=el.getBoundingClientRect()
                return [r.left+r.width/2,r.top+r.height/2]
              })
              for(const a of moving)a.finish()
              const points=measure()
              const results=[0,55,145,255,330].map(t=>{
                for(const a of moving){a.pause();a.currentTime=t}
                const now=measure()
                return points.every(([x,y],i)=>Math.hypot(x-now[i][0],y-now[i][1])<1 &&
                  cells[i].contains(document.elementFromPoint(x,y)))
              })
              for(const a of moving)a.play()
              return results.every(Boolean)
            }""")
            assert ok, 'opening the shelf shifted a pick target'
        x,y=center(page,'.painted-rack a:first-child')
        page.mouse.move(x,y)
        page.mouse.down()
        page.wait_for_timeout(620)
        page.mouse.up()
        expect(page.locator('.display-shelf')).to_be_visible()
        expect(page.locator('[data-slot="0"]')).to_be_focused()
        qa.apartment(page)
        page.wait_for_timeout(260)
        pointer(page,'[data-slot="0"]','[data-slot="5"]',cancel=True)
        assert shelf_row(page)==original
        baseline = qa.movie(page,'blade')
        page.eval_on_selector('#tv-video',"""v=>{
            window.sorting = {screen:v,pauses:0}
            v.addEventListener('pause',()=>sorting.pauses++)
        }""")
        page.mouse.move(*center(page,'[data-slot="0"]'))
        page.mouse.down()
        page.mouse.move(*center(page,'[data-slot="5"]'),steps=18)
        assert not page.locator('.panorama[data-edition]').count(), 'sorting should not replace the film with a still'
        running = qa.movie(page,'blade')
        assert running[0]>baseline[0] and running[1]>baseline[1], (baseline,running)
        page.mouse.up()
        expect(page.locator('[data-slot="5"]')).to_have_attribute('data-on','')
        qa.movie(page,'blade')
        assert page.eval_on_selector('#tv-video','v=>v===sorting.screen && sorting.pauses===0')
        assert shelf_row(page)==[original[5],*original[1:5],original[0]]
        page.locator('[data-undo-shelf]').click()
        assert shelf_row(page)==original
        cabinet_box(page,sora)
        shelve(page,sora,0,cancel=True)
        shelve(page,sora,4)
        assert shelf_row(page)==[*original[:4],sora,original[-1]]
        qa.movie(page,'blade')
        page.locator('[data-slot="4"]').click()
        qa.open_box(page,sora).get_by_role('button',name='放回游戏柜').click()
        qa.apartment(page)
        page.keyboard.press('r')
        check_opening()
        pointer(page,'[data-slot="4"]','.console-slot')
        qa.movie(page,'sora')
        qa.coupled(page,sora)
        expect(page.locator('.display-shelf')).to_be_hidden()
        page.keyboard.press('c')
        page.wait_for_selector('.screen-face')
        page.keyboard.press('r')
        page.wait_for_timeout(530)
        pointer(page,'[data-slot="1"]','.screen-face')
        qa.movie(page,'silk')
        visible_film(page)
        page.keyboard.press('r')
        expect(page.locator('[data-slot="1"]')).to_have_attribute('data-on','')
        page.wait_for_timeout(510)
        pointer(page,'[data-slot="4"]','.framed')
        expect(page.locator('.framed')).to_have_attribute('data-game',sora)
        qa.movie(page,'silk')
        page.keyboard.press('r')
        page.wait_for_timeout(480)
        pointer(page,'[data-slot="0"]','.stack')
        assert page.evaluate('libraryCheck.lineup.ids')==[qa.BLADE]
        page.keyboard.press('r')
        page.keyboard.press('Escape')
        expect(page.locator('.display-shelf')).to_be_hidden()
        expect(page.locator('.screen-face')).to_be_visible()
        qa.log('PASS hold a real spine, cancel and swap, cabinet to ledge, real open box, console, screen, frame and queue')

    def rack_touch(page):
        qa.movie(page,'blade')
        original=shelf_row(page)
        page.locator('.collection').tap()
        qa.ready(page,'shelf')
        qa.close(page)
        def long_press():
            x,y=center(page,'.collection')
            session=page.context.new_cdp_session(page)
            session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=y,id=1)]))
            page.wait_for_timeout(570)
            session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
            session.detach()
            page.wait_for_timeout(360)
            expect(page.locator('.display-shelf')).to_be_visible()
            qa.apartment(page)
        long_press()
        page.locator('[data-slot="0"]').tap()
        qa.open_box(page,qa.BLADE).get_by_role('button',name='放回游戏柜').tap()
        qa.apartment(page)
        cabinet_box(page,sword)
        shelve(page,sword,1,phone=True)
        page.locator('[data-stow]').tap()
        long_press()
        assert shelf_row(page)==[original[0],sword,*original[2:]]
        pointer(page,'[data-slot="1"]','.stereo',touch=True)
        qa.movie(page,'sword')
        page.keyboard.press('c')
        page.wait_for_selector('.screen-face')
        long_press()
        pointer(page,'[data-slot="0"]','.screen-face',touch=True)
        qa.movie(page,'blade')
        page.set_viewport_size(dict(width=568,height=320))
        page.wait_for_timeout(710)
        long_press()
        pointer(page,'[data-slot="1"]','.screen-face',touch=True)
        qa.movie(page,'sword')
        long_press()
        page.locator('[data-original-shelf]').tap()
        assert shelf_row(page)==original
        page.locator('[data-stow]').tap()
        qa.apartment(page)
        qa.log('PASS touch tap vs hold, boxed game, drag to chosen slot, TV, portrait and landscape projection, reset')

    def rack_keys(page):
        qa.movie(page,'blade')
        initial = shelf_row(page)
        cabinet_box(page,sora)
        search = page.locator('.search-spine input')
        search.press('r')
        expect(search).to_have_value(sora+'r')
        search.fill(sora)
        page.locator('.case-preview').focus()
        page.keyboard.press('r')
        qa.apartment(page)
        expect(page.locator('.display-shelf')).to_have_attribute('data-offered','')
        page.keyboard.press('ArrowLeft')
        page.keyboard.press('Enter')
        custom=[*initial[:5],sora]
        assert shelf_row(page)==custom
        expect(page.locator('[data-slot="5"]')).to_be_focused()
        page.keyboard.press('Shift+ArrowRight')
        assert shelf_row(page)==[sora,*initial[1:5],initial[0]]
        page.keyboard.press('Backspace')
        assert shelf_row(page)==custom
        page.keyboard.press('Escape')
        assert page.evaluate('k=>localStorage.getItem(k)',shelf_key)=='.'.join(custom)
        page.reload(wait_until='domcontentloaded')
        page.wait_for_selector('.rack-case',state='attached')
        assert shelf_row(page)==custom
        page.keyboard.press('r')
        page.locator('[data-original-shelf]').click()
        assert shelf_row(page)==initial
        page.locator('[data-undo-shelf]').click()
        assert shelf_row(page)==custom
        page.keyboard.press('?')
        expect(page.locator('.display-shelf')).to_be_hidden()
        page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async link=>window.rowLink=link}})")
        page.locator('[data-link]').click()
        page.wait_for_function('typeof rowLink==="string"')
        link=page.evaluate('rowLink')
        assert parse_qs(urlsplit(link).query)['rack']==['.'.join(custom)]
        local=list(reversed(initial))
        page.evaluate('([k,s])=>localStorage.setItem(k,s)',[shelf_key,'.'.join(local)])
        page.goto(link,wait_until='domcontentloaded')
        page.wait_for_selector('.rack-case',state='attached')
        assert shelf_row(page)==custom
        page.keyboard.press('r')
        expect(page.locator('[data-original-shelf]')).to_have_text('回到我的')
        page.keyboard.press('Shift+ArrowRight')
        changed = shelf_row(page)
        assert changed!=custom
        assert parse_qs(urlsplit(page.url).query)['rack']==['.'.join(changed)]
        page.reload(wait_until='domcontentloaded')
        page.wait_for_selector('.rack-case',state='attached')
        assert shelf_row(page)==changed
        page.keyboard.press('r')
        page.locator('[data-original-shelf]').click()
        assert shelf_row(page)==local
        assert page.evaluate('k=>localStorage.getItem(k)',shelf_key)=='.'.join(local)
        assert 'rack=' not in page.url
        page.goto(home+'?rack='+'.'.join([*initial[:5],'steam-999999999']),wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('.rack-case') && !location.search.includes('rack=')")
        assert shelf_row(page)==local
        # A deliberate reset is shareable even when a friend has a different six.
        page.keyboard.press('r')
        page.locator('[data-original-shelf]').click()
        assert shelf_row(page)==initial
        page.keyboard.press('?')
        page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async link=>window.rowLink=link}})")
        page.locator('[data-link]').click()
        page.wait_for_function('typeof rowLink==="string"')
        default_link=page.evaluate('rowLink')
        assert parse_qs(urlsplit(default_link).query)['rack']==['.'.join(initial)]
        page.evaluate('([k,s])=>localStorage.setItem(k,s)',[shelf_key,'.'.join(local)])
        page.goto(default_link,wait_until='domcontentloaded')
        page.wait_for_selector('.rack-case',state='attached')
        assert shelf_row(page)==initial
        page.keyboard.press('r')
        page.locator('[data-original-shelf]').click()
        assert shelf_row(page)==local
        qa.log('PASS keyboard choose and wrap, cancel, restore, reload, share, guest isolation, invalid game',link)

    def rack_glide(page):
        qa.movie(page,'blade')
        row=shelf_row(page)
        s=page.context.new_cdp_session(page)
        def finger(kind,point=None):
            points=[] if not point else [dict(x=point[0],y=point[1],id=1)]
            s.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
        def slide(a,b,n=13):
            for i in range(1,n+1):
                finger('touchMove',[p+(q-p)*i/n for p,q in zip(a,b)])
        for how in ['cancel','release','take']:
            a=center(page,'.collection')
            finger('touchStart',a)
            page.wait_for_selector('.display-shelf[data-scanning]')
            u=center(page,'[data-slot="4"]')
            v=center(page,'[data-slot="1"]')
            slide(a,u)
            slide(u,v)
            expect(page.locator('[data-slot="1"]')).to_have_attribute('data-front','')
            if how=='cancel':
                finger('touchCancel')
                expect(page.locator('.display-shelf')).to_be_hidden()
                qa.apartment(page)
            if how=='release':
                finger('touchEnd')
                f=qa.open_box(page,qa.SILK)
                assert page.evaluate('history.state.loftRoomsPanel.depth')==1
                s.detach()
                s=page.context.new_cdp_session(page)
                f.get_by_role('button',name='放回游戏柜').tap()
                qa.apartment(page)
            if how=='take':
                slide(v,center(page,'.console-slot'))
                expect(page.locator('.carried-edition')).to_have_attribute('src',re.compile(qa.SILK))
                expect(page.locator('.console-slot')).to_have_class(re.compile('waiting'))
                assert not page.locator('.panorama[data-edition]').count()
                qa.movie(page,'blade')
                finger('touchEnd')
                qa.movie(page,'silk')
                qa.apartment(page)
            assert shelf_row(page)==row
            assert not page.locator('[data-scanning],[data-carrying],[data-picking],[data-lifting],.waiting').count()
        s.detach()
        qa.log('PASS continuous one-finger long press, browse across jackets, cancel, open or carry to console in one gesture')

    def rack_queue(page):
        initial=shelf_row(page)
        still='switch-0100770008dd8000'
        row=[qa.BLADE,qa.SILK,still,sora,sword,initial[-1]]
        page.goto(home+'?motion=on&play='+qa.BLADE+'&next='+sword+'.'+qa.SILK+'&hold=1&rack='+'.'.join(row)+'#rack',wait_until='domcontentloaded')
        qa.movie(page,'blade')
        page.evaluate("async()=>{window.lib=await import('./loft/furniture.js?v=39');window.film=document.querySelector('#tv-video')}")
        page.wait_for_function("lib.lookup('switch-0100770008dd8000') && lib.lookup('steam-1030300')?.shots.length")
        assert shelf_row(page)==row
        assert page.evaluate('lib.lineup.paused && !lib.lookup("switch-0100770008dd8000").film')
        expect(page.locator('.display-shelf')).to_be_visible()
        assert not urlsplit(page.url).fragment
        page.locator('[data-run-row]').click()
        expect(page.locator('.tray-head b')).to_have_text('已加 2 盒')
        expected=[sword,qa.SILK,sora,initial[-1]]
        assert page.evaluate('lib.lineup.ids')==expected
        assert page.evaluate('lib.lineup.paused && !film.paused && film===document.querySelector("#tv-video")')
        page.locator('[data-run-row]').click()
        expect(page.locator('.tray-head b')).to_have_text('没有新片')
        assert page.evaluate('lib.lineup.ids')==expected
        assert page.evaluate('lib.setSide("steam-1030300","steam-1030300-pv")')
        page.locator('[data-run-row]').click()
        expect(page.locator('.tray-head b')).to_have_text('已加 1 盒')
        assert page.evaluate('lib.lineup.ids')==[*expected,qa.SILK+'-pv']
        assert page.evaluate('lib.lineup.paused && !film.paused && film===document.querySelector("#tv-video")')
        page.wait_for_selector('.carried-edition',state='detached')
        page.keyboard.press('Escape')
        # On a cold range request the network delay may put a fixed-time
        # sample at 31.99s. Prove that this film itself ended and restarted.
        page.evaluate("""()=>{
          window.loopedSource=''
          film.addEventListener('ended',()=>window.loopedSource=film.currentSrc,{once:true})
          film.currentTime=film.duration-.4
        }""")
        page.wait_for_function("""()=>loopedSource.endsWith('/blade.mp4') && film.currentSrc===loopedSource &&
          !film.seeking && !film.paused && film.currentTime>0 && film.currentTime<3""",timeout=22000)
        qa.movie(page,'blade')
        assert page.evaluate('lib.lineup.paused && lib.lineup.ids[0]')==sword
        page.evaluate('lib.lineup.hold(false);film.currentTime=film.duration-.57')
        qa.movie(page,'sword')
        assert page.evaluate('lib.lineup.ids')==[qa.SILK,sora,initial[-1],qa.SILK+'-pv']
        qa.log('PASS ordered batch append, dedup, still-only, paused queue, paired PV, no retune and real next film')

    def projection_print(page,id=None):
        page.wait_for_function("""id=>{
          const r=document.querySelector('.vista'),gate=r.querySelector('.slide-gate'),img=gate.querySelector('img')
          return !document.querySelector('dialog[open]') && !!r.dataset.slide && gate.dataset.ready===r.dataset.slide &&
            (!id || id===r.dataset.slide) && img?.naturalWidth && new URL(img.currentSrc).pathname.endsWith(r.dataset.slide+'.webp') &&
            !r.querySelector('.screen-face').hidden && r.querySelector('.slide-controls').offsetWidth>0 &&
            document.querySelector('#tv-video').paused
        }""",arg=id,timeout=18000)
        expect(page.locator('.disc-dial')).to_be_hidden()
        expect(page.locator('.panorama .television-glass')).to_be_hidden()
        assert page.evaluate("""()=>{
          const current=document.querySelector('.slide-gate img')
          const label=document.querySelector('.slide-reel section div:nth-child(2) img')
          return current.currentSrc===label.src && document.querySelector('.panorama [data-detail=flight]').offsetWidth===0
        }""")
        return page.locator('.vista').get_attribute('data-slide')

    def slides(page):
        qa.movie(page,'blade')
        page.evaluate("""async()=>{
          const mod=await import('./loft/filmstrip.js?v=31')
          window.ids=mod.photographs(libraryCheck.library()).map(x=>x.id)
          window.original=document.querySelector('#tv-video')
          libraryCheck.lineup.add('steam-1030300')
          Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async url=>window.guestLink=url}})
        }""")
        page.locator('.mast.over a[href="#frames"]').click()
        qa.ready(page,'frames')
        page.wait_for_function("original.paused")
        frozen=page.evaluate('original.currentTime')
        photo=page.locator('[data-project-shot]').get_attribute('data-project-shot')
        ids=page.evaluate('ids')
        n=ids.index(photo)
        other=ids[(n+1)%len(ids)]
        pointer(page,'.print-card','.screen-pull',cancel=True)
        expect(page.locator('[data-project-shot]')).to_have_attribute('data-project-shot',photo)
        assert not page.locator('[data-slide]').count()
        pointer(page,'.print-card','.screen-pull',dest=picture('photo-feed'))
        projection_print(page,photo)
        page.locator('[data-slide-step="1"]').click()
        projection_print(page,other)
        page.locator('.screen-face').press('ArrowLeft')
        projection_print(page,photo)
        page.mouse.move(*center(page,'.screen-face'))
        page.mouse.wheel(0,90)
        projection_print(page,other)
        page.keyboard.press('p')
        assert page.evaluate('libraryCheck.onWall().id')==other
        page.keyboard.press('ArrowLeft')
        projection_print(page,photo)
        pointer(page,'.screen-face','.framed')
        assert page.evaluate('libraryCheck.onWall().id')==photo
        page.locator('[data-slide-auto]').click()
        expect(page.locator('[data-slide-auto]')).to_have_attribute('aria-pressed','true')
        projection_print(page,other)
        page.locator('[data-slide-auto]').click()
        expect(page.locator('[data-slide-auto]')).to_have_attribute('aria-pressed','false')
        page.mouse.move(8,9)
        qa.take_image(page,dest,'project-album')
        page.locator('.screen-face').click()
        qa.ready(page,'frames')
        expect(page.locator('[data-project-shot]')).to_have_attribute('data-project-shot',other)
        page.locator('.turn-prev').click()
        pointer(page,'.print-card','.screen-face')
        projection_print(page,photo)
        page.keyboard.press('ArrowRight')
        projection_print(page,other)
        page.locator('[data-explore]').click()
        page.locator('[data-link]').click()
        page.wait_for_function('!!window.guestLink')
        link=page.evaluate('guestLink')
        params=parse_qs(urlsplit(link).query)
        assert params['wall'] and params['photo']==[photo] and params['slide']==[other] and params['screen']==['down'],params
        assert params['play']==[qa.BLADE] and params['next']==[qa.SILK]
        page.keyboard.press('Escape')
        assert page.evaluate("""t=>original===document.querySelector('video') && original.paused &&
          Math.abs(original.currentTime-t)<.001 && libraryCheck.lineup.ids.join()==='steam-1030300'""",frozen)
        page.keyboard.press('c')
        qa.movie(page,'blade')
        assert frozen<page.evaluate('original.currentTime')<frozen+2.5
        page.wait_for_function("!document.querySelector('[data-beaming],[data-slide]')")
        page.keyboard.press('c')
        visible_film(page)
        page.locator('.screen-face').click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        page.wait_for_function('original.paused')
        qa.close(page)
        frozen=page.evaluate('original.currentTime')
        page.locator('.mast.over a[href="#frames"]').click()
        qa.ready(page,'frames')
        page.locator('[data-project-shot]').press('Enter')
        projection_print(page)
        page.wait_for_function("document.activeElement.hasAttribute('data-slide-auto')")
        page.keyboard.press('Escape')
        page.wait_for_function("!document.querySelector('[data-beaming],[data-slide]')")
        assert page.evaluate("t=>original.paused && original.currentTime===t",frozen)
        page.goto(link,wait_until='domcontentloaded')
        projection_print(page,other)
        expect(page.locator('.framed img')).to_have_attribute('src',re.compile(photo))
        assert page.evaluate("!document.querySelector('video').currentSrc && !location.search.includes('slide=')")
        pointer(page,'.painted-rack a:nth-child(2)','.screen-face')
        qa.movie(page,'silk')
        assert not page.locator('[data-slide]').count()
        visible_film(page)
        qa.log('PASS album -> cord, cancel, three ways to change slides, automatic advance, pin, sharing, held film and pause intent, new cartridge')

    def slide_paths(page):
        qa.movie(page,'blade')
        key='steam-3567847603'
        page.evaluate("()=>libraryCheck.lineup.add('steam-3920660')")
        page.locator('.mast.over a[href="#frames"]').click()
        qa.ready(page,'frames')
        page.locator('[data-shot]').first.wait_for()
        page.evaluate("""async key=>{
          const {photographs}=await import('./loft/filmstrip.js?v=31')
          const i=photographs(libraryCheck.library()).findIndex(s=>s.id===key)
          document.querySelector('[data-shot="'+i+'"]').click()
          // Simulate a rotate/resize before history.go has closed the album.
          const back=history.go.bind(history)
          history.go=n=>{ history.go=back; window.finishClosing=()=>back(n) }
        }""",key)
        expect(page.locator('[data-project-shot]')).to_have_attribute('data-project-shot',key)
        page.locator('[data-project-shot]').press('Enter')
        page.wait_for_function("!!window.finishClosing")
        page.set_viewport_size(dict(width=1080,height=820))
        page.wait_for_function("!document.querySelector('.screen-face').hidden")
        page.evaluate("finishClosing()")
        projection_print(page,key)
        page.set_viewport_size(dict(width=1440,height=900))
        projection_print(page,key)
        page.keyboard.press('p')
        page.keyboard.press('c')
        qa.movie(page,'blade')
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        assert page.locator('.framed img').evaluate("i=>i.decode().then(()=>i.naturalWidth>0)")
        pointer(page,'.framed','.screen-pull',cancel=True)
        assert not page.locator('[data-slide]').count()
        qa.apartment(page)
        pointer(page,'.framed','.screen-pull',dest=picture('reverse-wall'))
        projection_print(page,key)
        t=page.eval_on_selector('video','v=>v.currentTime')
        page.keyboard.press('ArrowRight')
        page.wait_for_function("id=>document.querySelector('.vista').dataset.slide!==id",arg=key)
        projection_print(page)
        pointer(page,'.framed','.screen-face')
        projection_print(page,key)
        pointer(page,'.screen-face','.today')
        qa.ready(page,'calendar')
        expect(page.locator('.calendar-day')).to_have_attribute('datetime','2025-09-13')
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id',key)
        qa.close(page)
        projection_print(page,key)
        pointer(page,'.screen-face','.tea')
        qa.ready(page,'written')
        expect(page.locator('.handwritten .bookmark')).to_have_attribute('href','#box='+qa.SILK)
        qa.close(page)
        projection_print(page,key)
        assert page.eval_on_selector('video','v=>v.currentTime')==t
        assert page.evaluate('libraryCheck.onWall().id')==key
        pointer(page,'.screen-face','.console-slot')
        qa.movie(page,'silk')
        assert not page.locator('[data-slide]').count()
        assert page.evaluate("libraryCheck.lineup.ids.join()==='steam-3920660'")
        assert page.evaluate('libraryCheck.onWall().id')==key
        visible_film(page)
        qa.log('PASS rotating while closing album, wall -> ring, wall -> screen, screen -> day, article and matching movie, intact queue')

    def slides_touch(page):
        qa.movie(page,'blade')
        page.locator('.mast.over a[href="#frames"]').tap()
        qa.ready(page,'frames')
        key=page.locator('[data-project-shot]').get_attribute('data-project-shot')
        page.wait_for_timeout(520)
        qa.take_image(page,dest,'phone-filmstrip')
        pointer(page,'.print-card','.screen-pull',touch=True,hold=True)
        projection_print(page,key)
        session=page.context.new_cdp_session(page)
        def swipe(dx):
            x,y=center(page,'.screen-face')
            for i in range(10):
                session.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',
                  touchPoints=[dict(x=x+dx*i/9,y=y+3*i/9,id=1)]))
            session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        swipe(-89)
        page.wait_for_function("k=>document.querySelector('.vista').dataset.slide!==k",arg=key)
        other=projection_print(page)
        assert key!=other
        swipe(84)
        projection_print(page,key)
        x,y=center(page,'[data-slide-auto]')
        pitch=max(34,min(110,page.locator('.slide-controls').evaluate('el=>el.clientWidth')/4))
        for i in range(10):
            session.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',
                touchPoints=[dict(x=x-pitch*i/9,y=y,id=1)]))
        session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        projection_print(page,other)
        expect(page.locator('[data-slide-auto]')).to_have_attribute('aria-pressed','false')
        page.locator('[data-slide-step="-1"]').tap()
        projection_print(page,key)
        pointer(page,'.screen-face','.framed',touch=True,hold=True)
        projection_print(page,key)
        assert page.evaluate('libraryCheck.onWall().id')==key
        page.locator('[data-slide-step="1"]').tap()
        projection_print(page,other)
        page.set_viewport_size({'width':844,'height':390})
        projection_print(page,other)
        page.locator('.screen-face').tap()
        qa.ready(page,'frames')
        expect(page.locator('[data-project-shot]')).to_have_attribute('data-project-shot',other)
        page.locator('[data-project-shot]').tap()
        projection_print(page,other)
        page.locator('.screen-pull').tap()
        page.wait_for_function("!document.querySelector('[data-beaming],[data-slide]')")
        qa.movie(page,'blade')
        page.set_viewport_size(dict(width=390,height=844))
        page.wait_for_timeout(600)
        assert page.locator('.framed img').evaluate("i=>i.decode().then(()=>i.naturalWidth>0)")
        pointer(page,'.framed','.screen-pull',touch=True,hold=True)
        projection_print(page,key)
        assert page.evaluate("libraryCheck.onWall().id")==key
        x,y=center(page,'.screen-face')
        session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=y,id=1)]))
        page.wait_for_selector('.carried-edition')
        session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        page.wait_for_selector('.carried-edition',state='detached')
        projection_print(page,key)
        qa.apartment(page)
        x,y=center(page,'.framed')
        for i in range(10):
            session.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',
               touchPoints=[dict(x=x+8*i,y=y,id=1)]))
        session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        page.wait_for_function('id=>libraryCheck.onWall()?.id!==id',arg=key)
        projection_print(page,key)
        page.locator('.framed').tap()
        qa.ready(page,'poster')
        session.detach()
        qa.log('PASS long press and drag, swipe, hang, tap, landscape, retract, original playback, reproject from wall and wall swipe')

    def slide_wind(page):
        key='steam-3567847603'
        page.goto(home+'?motion=on&play='+qa.BLADE+'&screen=down&slide='+key,wait_until='domcontentloaded')
        page.evaluate("async()=>{window.albumCheck=await import('./loft/welcome.js?v=14')}")
        page.wait_for_function("albumCheck.journalForGame()?.mode==='live'",timeout=18000)
        ids=page.evaluate("""async()=>{
          const {photographs}=await import('./loft/filmstrip.js?v=31')
          const {library}=await import('./loft/furniture.js?v=39')
          return photographs(library()).map(photo=>photo.id)
        }""")
        n=ids.index(key)
        projection_print(page,key)
        middle=page.locator('[data-slide-auto]')
        # The slide pixels may arrive before room.js has fitted the controls
        # to the glass. Start the drag on the actual button after placement.
        page.wait_for_function("""()=>{
          const bar=document.querySelector('.slide-controls'), el=bar.querySelector('[data-slide-auto]')
          const r=el.getBoundingClientRect()
          return bar.style.top && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }""")
        middle.hover()
        pitch=max(34,min(110,page.locator('.slide-controls').evaluate('el=>el.clientWidth')/4))
        x,y=center(page,'[data-slide-auto]')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-.86*pitch,y,steps=6)
        page.evaluate("window.dispatchEvent(new Event('loft:library'))")
        expect(page.locator('.slide-controls[data-winding]')).to_have_count(1)
        page.mouse.move(x-1.97*pitch,y,steps=7)
        projection_print(page,ids[n+2])
        page.mouse.move(x-.96*pitch,y+7,steps=10)
        projection_print(page,ids[n+1])
        page.mouse.up()
        projection_print(page,ids[n+1])
        expect(middle).to_have_attribute('aria-pressed','false')
        middle.click()
        expect(middle).to_have_attribute('aria-pressed','true')
        page.wait_for_function("document.querySelector('.slide-reel footer s').getAnimations()[0]?.currentTime>40")
        page.mouse.down()
        page.mouse.move(x+2*pitch,y,steps=13)
        projection_print(page,ids[n-1])
        page.keyboard.press('Escape')
        page.mouse.up()
        projection_print(page,ids[n+1])
        expect(middle).to_have_attribute('aria-pressed','true')
        middle.click()
        expect(middle).to_have_attribute('aria-pressed','false')
        page.keyboard.press('ArrowLeft')
        projection_print(page,key)
        page.keyboard.press('c')
        qa.movie(page,'blade')
        qa.log('PASS wind reel both ways, settle, no synthetic press, cancel restores slide and auto, resume film')

    def slide_recovery(page):
        # The next print should neither open the wrong album page while
        # loading nor be able to replace a later selection when it arrives.
        key='steam-3567847603'
        other='steam-3569551627'
        base=home+'?motion=on&play='+qa.BLADE+'&screen=down&slide='
        broken='**/media/steam/'+other+'.webp'
        page.route(broken,lambda r:r.fulfill(status=200,content_type='image/webp',body=b'invalid image'))
        page.goto(base+key,wait_until='domcontentloaded')
        page.wait_for_function("async()=>(await import('./loft/welcome.js?v=14')).journalForGame()?.mode==='live'")
        projection_print(page,key)
        page.keyboard.press('ArrowLeft')
        expect(page.locator('.slide-gate')).to_have_attribute('data-failed',other)
        expect(page.locator('.slide-gate')).to_contain_text('点幕布重试')
        page.unroute(broken)
        page.locator('.screen-face').click()
        projection_print(page,other)
        qa.apartment(page)
        delayed='steam-3570690425'
        held=[]
        page.route('**/media/steam/'+delayed+'.webp',lambda r:held.append(r))
        page.goto(base+key,wait_until='domcontentloaded')
        page.wait_for_function("async()=>(await import('./loft/welcome.js?v=14')).journalForGame()?.mode==='live'")
        projection_print(page,key)
        page.keyboard.press('ArrowLeft')
        projection_print(page,other)
        page.keyboard.press('ArrowLeft')
        expect(page.locator('.vista')).to_have_attribute('data-slide',delayed)
        expect(page.locator('.screen-face')).to_have_attribute('aria-busy','true')
        page.locator('.screen-face').click()
        page.keyboard.press('p')
        qa.apartment(page)
        assert not page.locator('.framed.landscape-print').count()
        assert held
        page.keyboard.press('ArrowRight')
        projection_print(page,other)
        for route in held:route.fallback()
        page.unroute('**/media/steam/'+delayed+'.webp')
        page.wait_for_function("()=>document.querySelector('.slide-reel section img')?.naturalWidth>0")
        projection_print(page,other)
        page.keyboard.press('ArrowLeft')
        projection_print(page,delayed)
        page.keyboard.press('c')
        qa.movie(page,'blade')
        without_cache(page)
        page.add_init_script("""const originalFetch=fetch
          const gate=new Promise(resolve=>window.deliverPhotos=resolve)
          window.fetch=async (uri,...params)=>{
            if (String(uri).includes('journal-')) await gate
            return originalFetch(uri,...params)
          }""")
        page.goto(base+other,wait_until='domcontentloaded')
        page.wait_for_selector('.screen-face')
        page.locator('.screen-face').press('ArrowRight')
        page.evaluate('deliverPhotos()')
        page.wait_for_function("async()=>(await import('./loft/welcome.js?v=14')).journalForGame()?.mode==='live'")
        qa.movie(page,'silk')
        assert not page.locator('[data-slide]').count()
        visible_film(page)
        qa.log('PASS corrupt print and retry, late photo cannot open or pin, stale response ignored, tuning cancels a pending shared slide')

    def slide_modes(page):
        # Motion and data saving take precedence over automatic projection.
        page.add_init_script("Object.defineProperty(navigator,'connection',{value:{saveData:true}})")
        photo='steam-3567847603'
        base=home+'?play='+qa.BLADE+'&next='+qa.SILK+'&screen=down&slide='
        page.goto(base+photo,wait_until='domcontentloaded')
        projection_print(page,photo)
        expect(page.locator('html')).to_have_attribute('data-motion','off')
        expect(page.locator('[data-slide-auto]')).to_have_attribute('aria-label','把这张挂到墙上')
        page.locator('[data-slide-auto]').click()
        expect(page.locator('.framed img')).to_have_attribute('src',re.compile(photo))
        expect(page.locator('[data-slide-auto]')).to_have_attribute('aria-pressed','false')
        assert page.locator('.slide-reel img').count()==1
        assert not page.evaluate("document.querySelector('video').currentSrc")
        x,y=center(page,'[data-slide-auto]')
        pitch=max(34,min(110,page.locator('.slide-controls').evaluate('el=>el.clientWidth')/4))
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-2*pitch,y,steps=14)
        projection_print(page,photo)
        page.mouse.up()
        assert projection_print(page)!=photo
        assert page.locator('.slide-reel img').count()==1
        page.keyboard.press('ArrowLeft')
        page.keyboard.press('ArrowLeft')
        projection_print(page,photo)
        page.keyboard.press('ArrowRight')
        chosen=projection_print(page)
        assert chosen!=photo
        assert not page.evaluate("document.querySelector('.slide-gate').getAnimations({subtree:true}).length")
        page.keyboard.press('Escape')
        expect(page.locator('.screen-face')).to_be_hidden()
        assert not page.evaluate("document.querySelector('video').currentSrc")
        page.goto(base+'steam-000000',wait_until='domcontentloaded')
        expect(page.locator('.cinema-deck strong')).to_have_text('影之刃零',timeout=16000)
        expect(page.locator('.slide-controls')).to_be_hidden()
        page.goto(base+'https%3A%2F%2Fexternal.invalid%2Ftest',wait_until='domcontentloaded')
        expect(page.locator('.cinema-deck strong')).to_have_text('影之刃零')
        assert not any('external.invalid'==urlsplit(url).hostname or url.endswith('blade.mp4') for url in page.requests)
        qa.log('PASS reduced motion and Data Saver, manual pin, no adjacent thumbnails or playback, bad slide falls back')

    def slide_pad(page):
        qa.movie(page,'blade')
        token='steam-3567847603'
        page.goto(home+'?motion=on&play='+qa.BLADE+'#calendar=2025-09-13-'+token,wait_until='domcontentloaded')
        qa.ready(page,'calendar')
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id',token,timeout=20000)
        page.wait_for_timeout(540)
        pointer(page,'.day-picture','.screen-pull')
        projection_print(page,token)
        page.locator('.screen-face').click()
        qa.ready(page,'frames')
        page.evaluate("""()=>{
          const pad=window.sim={index:0,connected:true,reads:0,mapping:'standard',axes:[0,0],
             buttons:Array.from({length:16},()=>({pressed:false}))}
          Object.defineProperty(navigator,'getGamepads',{value:()=>{pad.reads++;return [pad]}})
          window.dispatchEvent(new Event('gamepadconnected'))
        }""")
        def press(i):
            for edge in [True,False]:
                n=page.evaluate('([i,edge])=>{sim.buttons[i].pressed=edge;return sim.reads}',[i,edge])
                page.wait_for_function('n=>sim.reads>n',arg=n)
        press(9)
        expect(page.locator('.controller-hint')).to_contain_text('放幻灯片')
        press(6)
        projection_print(page,token)
        press(5)
        nxt=projection_print(page)
        assert token!=nxt
        press(2)
        expect(page.locator('.framed img')).to_have_attribute('src',re.compile(nxt))
        press(14)
        projection_print(page,token)
        press(0)
        expect(page.locator('[data-slide-auto]')).to_have_attribute('aria-pressed','true')
        press(3)
        qa.ready(page,'frames')
        expect(page.locator('[data-project-shot]')).to_have_attribute('data-project-shot',token)
        press(1)
        qa.apartment(page)
        press(1)
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        qa.movie(page,'blade')
        qa.log('PASS daybook screenshot to screen, gamepad LT, RB, X, left, A, Y, B, original programme restored')

    def rail(page):
        qa.movie(page,'blade')
        page.wait_for_function("libraryCheck.lookup('steam-1030300').review")
        page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
          value:{writeText:async s=>window.tripURL=s}})""")
        bridge=page.locator('.line-stop')
        ticket=page.locator('.ticket[open]')
        plate=page.locator('.station-board')
        x,y=center(page,'.line-stop')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-24,y,steps=5)
        expect(plate).to_be_visible()
        page.mouse.move(5,y,steps=9)
        expect(plate).to_have_attribute('data-station','steam-211420')
        expect(plate.locator('time')).to_have_text('2016.11.26')
        page.wait_for_function("""()=>document.querySelector('.panorama').dataset.edition?.endsWith('cover-211420.webp') &&
               document.querySelector('[data-detail=flight]').dataset.program==='album' && document.querySelector('#tv-video').paused""")
        held=page.locator('#tv-video').evaluate('v=>v.currentTime')
        page.mouse.move(7,y-20,steps=4)
        expect(plate).to_have_attribute('data-station','steam-384190')
        page.wait_for_function("document.querySelector('.panorama').dataset.edition?.endsWith('steam-831523880.webp')")
        assert held<=page.locator('#tv-video').evaluate('v=>v.currentTime')<held+1.4
        page.keyboard.press('Escape')
        page.mouse.up()
        expect(plate).to_be_hidden()
        expect(page.locator('.panorama[data-edition]')).to_have_count(0)
        qa.apartment(page)
        qa.movie(page,'blade')
        bridge.focus()
        page.keyboard.press('Home')
        expect(plate).to_have_attribute('data-station','steam-211420')
        page.keyboard.press('ArrowRight')
        page.keyboard.press('Enter')
        expect(ticket).to_have_attribute('data-station','steam-384190')
        page.keyboard.press('End')
        expect(ticket).to_have_attribute('data-station','steam-3841510')
        page.keyboard.press('ArrowRight')
        expect(ticket).to_have_attribute('data-station','steam-211420')
        page.keyboard.press('Escape')
        qa.apartment(page)
        page.locator('.collection').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(qa.SILK)
        expect(page.locator('.case-preview')).to_have_attribute('href','#box='+qa.SILK)
        pointer(page,'.case-preview','.line-stop',dest=picture('box-to-bridge'))
        expect(ticket).to_have_attribute('data-station',qa.SILK)
        expect(ticket.locator('[data-trip-day]')).to_have_attribute('href','#calendar=2025-09-11-'+qa.SILK)
        assert ticket.locator('.coupon img').evaluate("i=>i.decode().then(()=>i.naturalWidth>0&&i.src.includes('1030300'))")
        ticket.locator('[data-send-ticket]').click()
        page.wait_for_function("typeof tripURL==='string'")
        url=page.evaluate('tripURL')
        assert parse_qs(urlsplit(url).query)['ticket']==[qa.SILK]
        qa.take_image(page,dest,'trip-stub')
        pointer(page,'.coupon','.console-slot',True)
        expect(ticket).to_have_attribute('data-station',qa.SILK)
        pointer(page,'.coupon','.today',dest=picture('stub-to-day'))
        qa.ready(page,'calendar')
        expect(page.locator('.calendar-day')).to_have_attribute('datetime','2025-09-11')
        expect(page.locator('.day-picture')).to_have_attribute('href','#written='+qa.SILK)
        qa.close(page)
        qa.movie(page,'blade')
        page.keyboard.press('t')
        expect(ticket).to_have_attribute('data-station',qa.SILK)
        pointer(page,'.coupon','.framed')
        qa.apartment(page)
        expect(page.locator('.framed')).to_have_attribute('data-game',qa.SILK)
        qa.movie(page,'blade')
        page.keyboard.press('t')
        pointer(page,'.coupon','.stack')
        qa.apartment(page)
        assert page.evaluate('libraryCheck.lineup.ids')==[qa.SILK]
        page.keyboard.press('t')
        ticket.locator('footer a').click()
        qa.ready(page,'written')
        expect(page.locator('.handwritten h3')).to_have_text('空洞骑士：丝之歌')
        qa.close(page)
        page.goto(url,wait_until='domcontentloaded')
        expect(ticket).to_have_attribute('data-station',qa.SILK,timeout=20000)
        assert 'ticket=' not in page.url
        expect(page.locator('.panorama')).to_have_attribute('data-showing',qa.BLADE)
        pointer(page,'.coupon','.screen-pull')
        qa.movie(page,'silk')
        expect(page.locator('.screen-face')).to_be_visible()
        page.keyboard.press('t')
        expect(ticket).to_have_count(0)
        page.keyboard.press('Escape')
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        page.keyboard.press('t')
        ticket.locator('.coupon').click()
        qa.open_box(page,qa.SILK).get_by_role('button',name='放回游戏柜').click()
        qa.apartment(page)
        qa.movie(page,'silk')
        qa.log('PASS train drag, cancel, keyboard, box to bridge, stub to review date, wall, queue, share, read, screen and open box')

    def rail_back(page):
        day='steam-3566322202'
        second='steam-3566605727'
        other='steam-3567847603'
        page.add_init_script(probe)
        page.goto(home+'?motion=on&bay=night-rain&play='+qa.BLADE+'&ticket='+qa.SILK,wait_until='domcontentloaded')
        ticket=page.locator('.ticket[open]')
        expect(ticket).to_have_attribute('data-station',qa.SILK,timeout=18000)
        page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
          value:{writeText:async s=>window.noteURL=s}})""")
        assert not [u for u in page.requests if '/loft/sound/' in u]
        ticket.locator('[data-fold-ticket]').click()
        qa.movie(page,'blade')
        page.locator('[data-headphones]').click()
        page.wait_for_function("mix.samples.some(x=>x>.002)")
        bridge=page.locator('.line-stop')
        bridge.focus()
        page.keyboard.press('Home')
        expect(page.locator('.station-board')).to_be_visible()
        page.wait_for_function("mix.starts.some(x=>x[1]===2.4 && x[2]===1.85)")
        page.keyboard.press('ArrowRight')
        page.wait_for_function("mix.starts.some(x=>x[1]===0 && x[2]===.22)")
        page.keyboard.press('Escape')
        page.keyboard.press('t')
        expect(ticket).to_have_attribute('data-station',qa.SILK)
        page.wait_for_function("mix.starts.some(x=>x[1]===.32 && x[2]===1.2)")
        leaf=ticket.locator('.ticket-leaf')
        x,y=center(page,'.ticket-leaf')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-135,y,steps=9)
        expect(leaf).to_have_attribute('data-turning','')
        page.keyboard.press('Escape')
        page.mouse.up()
        expect(ticket.locator('[data-turn-ticket]')).to_have_attribute('aria-pressed','false')
        page.mouse.down()
        page.mouse.move(x+35,y,steps=9)
        page.mouse.up()
        expect(ticket).to_have_attribute('data-reverse','')
        expect(ticket.locator('.ticket-note p')).to_contain_text('8.5/10')
        expect(ticket.locator('.coupon')).to_have_attribute('data-snap-id',day)
        ticket.locator('[data-next-print]').click()
        expect(ticket.locator('.coupon')).to_have_attribute('data-snap-id',second)
        ticket.locator('.coupon').hover()
        page.mouse.wheel(0,-90)
        expect(ticket.locator('.coupon')).to_have_attribute('data-snap-id',day)
        page.keyboard.press('[')
        expect(ticket.locator('.coupon')).to_have_attribute('data-snap-id','steam-3570690425')
        for i in range(4):
            page.keyboard.press('[')
        # Five from the end is still on the review date. Move to the first
        # photo taken later and check that the calendar follows the print.
        page.keyboard.press(']')
        expect(ticket.locator('.coupon')).to_have_attribute('data-snap-id',other)
        expect(ticket.locator('.coupon')).to_have_attribute('href','#frames='+other)
        expect(ticket.locator('.stub-cut')).to_have_text('2025.09.13')
        expect(ticket.locator('[data-trip-day]')).to_have_attribute('href','#calendar=2025-09-11-'+qa.SILK)
        ticket.locator('[data-send-ticket]').click()
        page.wait_for_function("mix.starts.some(x=>x[1]===4.35 && x[2]===.24)")
        link=page.evaluate('noteURL')
        query=parse_qs(urlsplit(link).query)
        assert query['ticket']==[qa.SILK] and query['snap']==[other] and query['face']==['note']
        page.wait_for_function("document.querySelector('.coupon img').naturalWidth>0")
        qa.take_image(page,dest,'trip-back')
        pointer(page,'.coupon','.today')
        qa.ready(page,'calendar')
        expect(page.locator('.calendar-day')).to_have_attribute('datetime','2025-09-13')
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id',other)
        page.wait_for_function("document.activeElement.closest('.loft-rooms-panel')!==null")
        qa.close(page)
        expect(bridge).to_be_focused()
        page.keyboard.press('t')
        pointer(page,'.coupon','.tea')
        qa.ready(page,'written')
        expect(page.locator('.handwritten h3')).to_have_text('空洞骑士：丝之歌')
        page.wait_for_function("mix.starts.some(x=>x[1]===1.62 && x[2]===.68)")
        page.keyboard.press('Escape')
        qa.apartment(page)
        expect(bridge).to_be_focused()
        page.goto(link,wait_until='domcontentloaded')
        expect(ticket).to_have_attribute('data-reverse','',timeout=18000)
        assert 'ticket=' not in page.url and 'snap=' not in page.url
        expect(ticket.locator('.coupon')).to_have_attribute('data-snap-id',other)
        pointer(page,'.coupon','.screen-pull')
        projection_print(page,other)
        qa.take_image(page,dest,'trip-photo')
        page.keyboard.press('Escape')
        page.wait_for_function("!document.querySelector('[data-beaming]')")
        qa.movie(page,'blade')
        page.keyboard.press('t')
        page.keyboard.press('f')
        pointer(page,'.coupon','.framed')
        qa.apartment(page)
        expect(page.locator('.framed img')).to_have_attribute('src',re.compile(other+r'\.webp$'))
        page.keyboard.press('t')
        page.keyboard.press('f')
        ticket.locator('.coupon').click()
        qa.ready(page,'frames')
        expect(page.locator('[data-project-shot]')).to_have_attribute('data-project-shot',other)
        qa.close(page)
        qa.log('PASS ticket fold, Esc, five station sounds, real text, specific photo, re-open copied link, print to date, projection, frame and album')

    def rail_data(page):
        without_cache(page)
        page.add_init_script("""const nativeFetch=fetch
          const gate=new Promise(resolve=>window.finishLive=resolve)
          window.fetch=async (u,...args)=>{
            const live=String(u).includes('journal-data.json')
            if(live)await gate
            const response=await nativeFetch(u,...args)
            if(!live&&!String(u).includes('journal-fallback.json'))return response
            const data=await response.json()
            if (live) {
              if(location.search.includes('remove=1')) data.games=data.games.filter(g=>g.id!=='steam-1030300')
            } else {
              data.games.find(g=>g.id==='steam-1030300').authoredDate='2024-10-06'
            }
            return Response.json(data)
          }""")
        page.emulate_media(reduced_motion='reduce')
        for remove in (0,1):
            page.goto(home+'?play='+qa.SILK+'&remove='+str(remove),wait_until='domcontentloaded')
            page.evaluate("async()=>window.source=(await import('./loft/welcome.js?v=14')).journalForGame")
            page.wait_for_function("source()?.mode==='bundled'")
            page.keyboard.press('t')
            ticket=page.locator('.ticket[open]')
            expect(ticket).to_have_attribute('data-station',qa.SILK)
            expect(ticket.locator('time')).to_have_attribute('datetime','2024-10-06')
            page.keyboard.press('f')
            expect(ticket.locator('.ticket-note small')).to_contain_text('游历摘要')
            assert not ticket.evaluate('el=>el.getAnimations({subtree:true}).length')
            page.keyboard.press('f')
            x,y=center(page,'.coupon')
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x-55,y-46,steps=6)
            expect(page.locator('.carried-edition')).to_be_visible()
            page.evaluate('finishLive()')
            page.wait_for_function("source()?.mode==='live'")
            expect(ticket.locator('time')).to_have_attribute('datetime','2024-10-06')
            page.keyboard.press('Escape')
            page.mouse.up()
            if remove:
                expect(ticket.locator('[data-send-ticket]')).to_be_hidden()
                expect(ticket.locator('.coupon')).to_be_hidden()
                expect(ticket.locator('h2')).to_have_text('这篇游历暂时不在站里')
                ticket.locator('footer button').click()
                expect(ticket.locator('.coupon')).to_be_visible()
                expect(ticket).not_to_have_attribute('data-station',qa.SILK)
            else:
                expect(ticket.locator('time')).to_have_attribute('datetime','2025-09-11')
                assert page.evaluate("document.activeElement.closest('.ticket')!==null")
                page.keyboard.press('f')
                expect(ticket).to_have_attribute('data-reverse','')
                expect(ticket.locator('.ticket-note small')).to_contain_text('游历摘录')
                expect(ticket.locator('.coupon')).to_have_attribute('data-snap-id','steam-3566322202')
            page.keyboard.press('Escape')
            qa.apartment(page)
        qa.log('PASS stale date on a held stub, live update after cancellation, vanished stop, summary vs original, reduced motion')

    def rail_preview(page):
        base=home+'?motion=on&bay=night-rain&play='+qa.BLADE+'&next='+qa.SILK+'&wall='+qa.SILK
        page.goto(base,wait_until='domcontentloaded')
        qa.movie(page,'blade')
        page.evaluate("async()=>{window.program=await import('./loft/furniture.js?v=39')}")
        page.wait_for_function("program.lookup('steam-1030300')?.review")
        page.locator('.stereo').click()
        qa.ready(page,'tv')
        page.locator('[data-tv-play]').click()
        page.wait_for_function('document.querySelector("video").paused')
        qa.close(page)
        t=page.locator('video').evaluate('v=>v.currentTime')
        bridge=page.locator('.line-stop')
        bridge.focus()
        page.keyboard.press('Home')
        page.wait_for_function("document.querySelector('.panorama').dataset.edition?.endsWith('cover-211420.webp')")
        page.keyboard.press('ArrowRight')
        page.wait_for_function("document.querySelector('.panorama').dataset.edition?.endsWith('steam-831523880.webp')")
        page.keyboard.press('Escape')
        page.wait_for_timeout(510)
        expect(page.locator('.panorama[data-edition]')).to_have_count(0)
        assert page.locator('video').evaluate('v=>v.paused && v.currentTime')==t
        assert page.evaluate('program.lineup.ids')==[qa.SILK]
        expect(page.locator('.framed')).to_have_attribute('data-game',qa.SILK)
        expect(page.locator('html')).to_have_attribute('data-rain','')
        page.locator('.floor-case').hover()
        page.wait_for_selector('.panorama[data-edition]')
        page.mouse.move(714,275)
        expect(page.locator('.panorama[data-edition]')).to_have_count(0)
        assert page.locator('video').evaluate('v=>v.paused && v.currentTime')==t
        # Neither a stale edition link nor a network-saver visit should cause
        # unrelated photos to load. Supply a different game's screenshot ID.
        page.add_init_script("Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true})")
        page.goto(base+'&ticket='+qa.SILK+'&face=note&snap=steam-831523880',wait_until='domcontentloaded')
        expect(page.locator('.ticket[open] .coupon')).to_have_attribute('data-snap-id','steam-3566322202',timeout=18000)
        # A native close queues its close event on a later frame. Keyboard
        # focus must already be back on the bridge for an immediate turn.
        assert page.evaluate("""async()=>{
            document.querySelector('.ticket').close()
            await Promise.resolve()
            return document.activeElement===document.querySelector('.line-stop') && !document.querySelector('.vista').inert
        }""")
        page.keyboard.press('Home')
        expect(page.locator('.station-board')).to_be_visible()
        page.keyboard.press('Enter')
        expect(page.locator('.ticket[open]')).to_have_attribute('data-station','steam-211420')
        page.keyboard.press('Escape')
        qa.apartment(page)
        n=len(page.requests)
        bridge.focus()
        page.keyboard.press('Home')
        expect(page.locator('.station-board')).to_be_visible()
        page.wait_for_timeout(500)
        expect(page.locator('.panorama[data-edition]')).to_have_count(0)
        assert not any('cover-211420' in u for u in page.requests[n:])
        page.keyboard.press('Escape')
        # One broken picture must not remove the other prints in the pocket.
        broken='**/media/steam/steam-3566605239.webp'
        hits=[]
        def fail_print(route):
            hits.append(route.request.url)
            route.fulfill(status=404,body=b'')
        page.route(broken,fail_print)
        page.goto(base+'&ticket='+qa.SILK+'&face=note&snap=steam-3566605239',wait_until='domcontentloaded')
        expect(page.locator('.ticket[open]')).to_be_visible(timeout=18000)
        expect(page.locator('.ticket .stub-code')).to_have_text('照片未载入')
        assert len(hits)==1
        expect(page.locator('.ticket .coupon')).to_have_attribute('href','#box='+qa.SILK)
        page.locator('[data-next-print]').click()
        expect(page.locator('.ticket .coupon')).to_have_attribute('data-snap-id','steam-3566322705')
        assert page.locator('.ticket .coupon img').evaluate('i=>i.decode().then(()=>i.naturalWidth>0)')
        page.unroute(broken)
        assert page.errors==['404 '+hits[0]],page.errors
        page.errors.remove('404 '+hits[0])
        qa.log('PASS preview preserves pause, queue, art, weather, cover hover, saves data, rejects cross-game photos, recovers from one broken print')

    def rail_touch(page):
        qa.movie(page,'blade')
        ticket=page.locator('.ticket[open]')
        bridge=page.locator('.line-stop')
        session=page.context.new_cdp_session(page)
        def finger(kind,x=0,y=0):
            pts=[] if kind in ('touchEnd','touchCancel') else [dict(x=x,y=y,id=2)]
            session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=pts))
        page.goto(home+'?motion=on&bay=night-rain&play='+qa.BLADE,wait_until='domcontentloaded')
        qa.movie(page,'blade')
        page.wait_for_function("document.documentElement.hasAttribute('data-rain') && document.documentElement.dataset.light==='off'")
        page.locator('[data-explore]').tap()
        expect(page.locator('.room-map')).to_contain_text('拖列车选年份')
        page.locator('[data-fold]').tap()
        x,y=center(page,'.line-stop')
        finger('touchStart',x,y)
        page.wait_for_selector('.station-board')
        finger('touchMove',12,y)
        expect(page.locator('.station-board')).to_have_attribute('data-station','steam-211420')
        finger('touchCancel')
        qa.apartment(page)
        expect(page.locator('.station-board')).to_be_hidden()
        finger('touchStart',x,y)
        finger('touchMove',x-36,y)
        finger('touchMove',10,y)
        finger('touchMove',10,y-25)
        finger('touchEnd')
        expect(ticket).to_have_attribute('data-station','steam-384190')
        qa.take_image(page,dest,'ticket-touch')
        ticket.locator('[data-stop="-1"]').tap()
        expect(ticket).to_have_attribute('data-station','steam-211420')
        ticket.locator('[data-fold-ticket]').tap()
        qa.apartment(page)
        bridge.tap()
        expect(ticket).to_be_visible()
        ticket.locator('[data-fold-ticket]').tap()
        qa.apartment(page)
        page.locator('[data-switch-light]').tap()
        page.wait_for_function("document.documentElement.dataset.light==='on'")
        page.set_viewport_size(dict(width=568,height=320))
        page.wait_for_function("innerHeight===320")
        page.locator('[data-explore]').tap()
        expect(page.locator('.room-map')).to_contain_text('拖列车选年份')
        page.locator('[data-fold]').tap()
        x,y=center(page,'.line-stop')
        finger('touchStart',x,y)
        page.wait_for_selector('.station-board')
        expect(page.locator('.rail-help')).to_be_visible()
        finger('touchMove',x-46,y)
        finger('touchMove',16,y)
        finger('touchMove',16,y-25)
        finger('touchEnd')
        expect(ticket).to_have_attribute('data-station','steam-384190')
        page.wait_for_timeout(600)
        x,y=center(page,'.ticket-leaf')
        finger('touchStart',x,y)
        finger('touchMove',x-80,y)
        finger('touchMove',x-145,y)
        finger('touchEnd')
        expect(ticket).to_have_attribute('data-reverse','')
        expect(ticket.locator('.stub-cut')).to_have_text('2016.12.31')
        session.detach()
        pointer(page,'.coupon','.today',touch=True)
        qa.ready(page,'calendar')
        expect(page.locator('.calendar-day')).to_have_attribute('datetime','2016-12-31')
        qa.close(page)
        page.set_viewport_size(dict(width=390,height=844))
        page.goto(home+'?motion=on&play='+qa.BLADE+'&ticket='+qa.SILK,wait_until='domcontentloaded')
        expect(ticket).to_have_attribute('data-station',qa.SILK,timeout=22000)
        pointer(page,'.coupon','.console-slot',touch=True,dest=picture('ticket-insert'))
        qa.apartment(page)
        qa.movie(page,'silk')
        qa.coupled(page,qa.SILK)
        qa.log('PASS touch train, real cancel, year, second game, immediate next tap, ticket stub to console')

    def rack_data(page):
        original=shelf_row(page)
        personal=[*original[1:],original[0]]
        missing='switch-0100770008dd8000'
        guest=[missing,*original[1:]]
        page.evaluate('([k,s])=>localStorage.setItem(k,s)',[shelf_key,'.'.join(personal)])
        without_cache(page)
        page.add_init_script("""const originalFetch=fetch
          const gate=new Promise(resolve=>window.deliverLibrary=resolve)
          window.fetch=async (uri,...params)=>{
            if (String(uri).includes('journal-data.json')) await gate
            const res=await originalFetch(uri,...params)
            if (!String(uri).includes('journal-fallback.json')) return res
            const data=await res.json()
            data.games=data.games.filter(g=>g.id!=='switch-0100770008dd8000')
            return Response.json(data)
          }""")
        page.emulate_media(reduced_motion='reduce')
        page.goto(home+'?rack='+'.'.join(guest),wait_until='domcontentloaded')
        expect(page.locator('html')).to_have_attribute('data-motion','off')
        page.evaluate("async()=>{window.hub=await import('./loft/welcome.js?v=14')}")
        page.wait_for_function("hub.journalForGame()?.mode==='bundled'")
        page.keyboard.press('r')
        expect(page.locator('.tray-head b')).to_have_text('正在取盒')
        page.keyboard.press('Shift+ArrowRight')
        assert page.evaluate('k=>localStorage.getItem(k)',shelf_key)=='.'.join(personal)
        page.evaluate('deliverLibrary()')
        page.wait_for_function("hub.journalForGame()?.mode==='live'")
        assert shelf_row(page)==guest
        page.keyboard.press('Shift+ArrowRight')
        assert shelf_row(page)!=guest
        assert page.evaluate('k=>localStorage.getItem(k)',shelf_key)=='.'.join(personal)
        assert not page.evaluate("document.querySelector('.display-shelf').getAnimations({subtree:true}).length")
        page.locator('[data-original-shelf]').click()
        assert shelf_row(page)==personal
        page.add_init_script("""const save=Storage.prototype.setItem
          Storage.prototype.setItem=function(k,v){
            if (k==='loft-six-boxes-v1') throw new DOMException('disabled','QuotaExceededError')
            return save.call(this,k,v)
          }""")
        page.goto(home,wait_until='domcontentloaded')
        page.wait_for_selector('.rack-case',state='attached')
        page.evaluate('deliverLibrary()')
        page.keyboard.press('r')
        page.keyboard.press('Shift+ArrowLeft')
        assert shelf_row(page)!=personal
        expect(page.locator('.display-shelf p')).to_contain_text('这一页里可以继续摆放')
        assert page.evaluate('k=>localStorage.getItem(k)',shelf_key)=='.'.join(personal)
        qa.log('PASS preview during a delayed journal, no personal overwrite, reduced motion, denied local storage')

    def cabinet(page,game,mode='open'):
        route={'open':'box','media':'media','leaf':'leaf'}[mode]
        page.evaluate("hash=>location.hash=hash",route+'='+game)
        return inspector(page,game,mode)

    def inspector(page,game,mode):
        qa.ready(page,'box')
        expect(page.locator('.case-frame')).to_have_attribute('src','./game-journal/?embed=loft#game='+game+'&inspect='+mode)
        expect(page.locator(qa.DIALOG)).to_have_attribute('data-arrival','ready',timeout=21000)
        f=page.frame_locator('.case-frame')
        expect(f.locator('.bench')).to_have_attribute('data-holding',mode)
        expect(f.locator('.bench-stage[data-slot]')).to_have_attribute('data-settled','true',timeout=10000)
        assert f.locator('.bench-stage').evaluate("""el=>{
          const info=el.closest('.bench').querySelector('.bench-pass')
          return info?.offsetHeight && info.getBoundingClientRect().right<=innerWidth+1 &&
            info.getBoundingClientRect().bottom<=innerHeight+1 &&
            [...document.querySelectorAll('.bench-row button,.bench-controls,.bench-hint,.bench-title h2')].every(
              b=>b.scrollWidth<=b.clientWidth+2 && b.getBoundingClientRect().right<=innerWidth+1)
        }""")
        return f

    def transfer(page,f,kind,target=None,*,touch=False,cancel=None,tag=None,back=False):
        stage=f.locator('.bench-stage')
        expect(stage).to_have_attribute('data-settled','true')
        r=stage.bounding_box()
        x,y=r['x']+r['width']/2,r['y']+r['height']/2
        mode=f.locator('.bench').get_attribute('data-holding')
        if mode=='open':
            # The card sits below the tray centre, on a narrower box than a disc.
            size=min(r['width']*.45,r['height']*.72)
            x+=size*({'disc':.5,'leaf':-.48,'card':.35}[kind])
            if kind=='card':y+=size*.17
        original=page.evaluate("""()=>[location.hash,libraryCheck.presented().id,libraryCheck.lineup.ids,
          libraryCheck.print(),document.querySelector('#tv-video').currentSrc]""")
        assert stage.evaluate("""(el,kind)=>{
          window.realStage=el
          const face=el.querySelector(':scope > canvas') || el.querySelector('.paper-'+(kind==='leaf'?'slip':kind)+' canvas')
          return face.width>1 && face.height>1 && face.getBoundingClientRect().width>1
        }""",kind)
        if touch:
            session=page.context.new_cdp_session(page)
            def send(k,a=0,b=0):
                points=[] if k in ('End','Cancel') else [dict(x=a,y=b,id=1)]
                session.send('Input.dispatchTouchEvent',dict(type='touch'+k,touchPoints=points))
            send('Start',x,y)
            send('Move',x+2,y+1)
        else:
            page.mouse.move(x,y)
            page.mouse.down()
        prop=page.locator('dialog[open] .in-hand')
        expect(prop).to_have_attribute('data-piece',kind,timeout=3900)
        assert prop.evaluate("el=>el.hasAttribute('data-back')")==back
        assert prop.locator('canvas').evaluate("""el=>{
            const ctx=el.getContext('2d')
            return el.width>200 && el.height>200 && ctx.getImageData(45,40,1,1).data[3]>0
        }""")
        expect(page.locator('html[data-passing] .vista[data-picking][data-lifting]')).to_have_count(1)
        if tag:
            qa.take_image(page,dest,tag+'-hold')
        u,v=center(page,target) if target else (int(page.viewport_size['width']*.62),22)
        if touch:
            for n in range(1,13):send('Move',x+(u-x)*n/12,y+(v-y)*n/12)
        else:page.mouse.move(u,v,steps=13)
        if target:
            expect(page.locator(target)).to_have_class(re.compile(r'\bwaiting\b'))
            if target=='.console-slot':expect(prop).to_have_attribute('data-aligned','')
        else:expect(page.locator('.waiting[data-destination]')).to_have_count(0)
        if tag:qa.take_image(page,dest,tag+'-over')
        if cancel=='Escape':page.keyboard.press('Escape')
        if cancel=='resize':
            page.set_viewport_size(dict(width=page.viewport_size['width']-12,height=page.viewport_size['height']))
        if cancel=='blur':page.evaluate("window.dispatchEvent(new Event('blur'))")
        if cancel=='navigate':page.go_back()
        if touch:
            send('Cancel' if cancel=='pointercancel' else 'End')
            session.detach()
        else:page.mouse.up()
        page.wait_for_function("!document.querySelector('[data-carrying],.in-hand,.waiting,[data-passing],[data-lifting],[data-picking],[data-destination]')")
        if cancel and cancel!='navigate':
            expect(f.locator('.bench')).to_have_attribute('data-holding',mode)
            assert stage.evaluate("el=>el===window.realStage&&!el.classList.contains('is-held')")
            assert original==page.evaluate("""()=>[location.hash,libraryCheck.presented().id,libraryCheck.lineup.ids,
                libraryCheck.print(),document.querySelector('#tv-video').currentSrc]""")

    def pull_drive(page,how='out',touch=False,tag=None):
        x,y=center(page,'.console-slot')
        item=page.locator('.ejecting')
        if touch:
            session=page.context.new_cdp_session(page)
            def press(k,d=0):
                session.send('Input.dispatchTouchEvent',dict(type='touch'+k,touchPoints=[] if k=='End' else [dict(x=x,y=y+d,id=1)]))
            press('Start')
            for n in range(1,10):press('Move',n*7)
        else:
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x,y+96,steps=12)
        expect(item).to_be_visible()
        expect(item).to_have_attribute('data-piece',page.locator('.console-slot').get_attribute('data-medium'))
        if tag:qa.take_image(page,dest,tag)
        if how=='push':
            if touch:press('Move',5)
            else:page.mouse.move(x,y+4,steps=8)
        elif how=='esc':page.keyboard.press('Escape')
        if touch:
            press('End')
            session.detach()
        else:page.mouse.up()
        expect(item).to_have_count(0)
        expect(page.locator('[data-ejecting],[data-picking]')).to_have_count(0)
        if how!='out':
            page.wait_for_timeout(180)
            qa.apartment(page)

    def media(page):
        page.add_init_script(probe)
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.libraryCheck=await import('./loft/furniture.js?v=39')}")
        qa.movie(page,'blade')
        assert not [u for u in page.requests if '/loft/sound/' in u]
        page.locator('[data-headphones]').click()
        page.wait_for_function("mix.samples.some(x=>x>.002)")
        pull_drive(page,'push')
        pull_drive(page,'esc')
        qa.movie(page,'blade')
        page.locator('.console-slot').click()
        qa.ready(page,'shelf')
        page.locator('.search-spine input').fill(qa.SILK)
        page.locator('.case-preview').click()
        f=qa.open_box(page,qa.SILK)
        stage=f.locator('.bench-stage')
        expect(stage).to_have_attribute('data-slot','')
        page.evaluate("libraryCheck.lineup.add('steam-3920660')")
        # A long hold and a short swipe must not choose the same gesture.
        page.mouse.move(901,390)
        page.mouse.down()
        page.mouse.move(978,410,steps=6)
        page.wait_for_timeout(400)
        assert not page.locator('[data-passing]').count()
        page.mouse.up()
        f.locator('.bench-reset').click()
        expect(stage).to_have_attribute('data-settled','true')
        transfer(page,f,'disc','.console-slot',cancel='Escape')
        transfer(page,f,'disc',cancel='miss')
        transfer(page,f,'disc','.stereo',cancel='blur')
        qa.take_image(page,dest,'box-print')
        page.wait_for_function("document.querySelector('#tv-video').paused")
        page.evaluate("""window.shelfTime=document.querySelector('#tv-video').currentTime;
           window.heldFrames=new Set();new MutationObserver(()=>{
              if(document.querySelector('.in-hand'))heldFrames.add(document.querySelector('#shades').getAttribute('transform'))
           }).observe(document.querySelector('#shades'),{attributeFilter:['transform']})""")
        page.mouse.move(901,390)
        page.mouse.down()
        page.wait_for_selector('.in-hand')
        page.mouse.move(450,310,steps=6)
        page.wait_for_function("heldFrames.size>3")
        assert page.evaluate("Math.abs(document.querySelector('#tv-video').currentTime-shelfTime)<.12")
        page.keyboard.press('Escape')
        page.mouse.up()
        transfer(page,f,'disc','.console-slot',tag='silver')
        qa.apartment(page)
        qa.coupled(page,qa.SILK)
        qa.movie(page,'silk')
        assert page.evaluate("libraryCheck.lineup.ids")==['steam-3920660']
        pull_drive(page,tag='eject')
        f=inspector(page,qa.SILK,'media')
        f.locator('.bench-row button:last-child').click()
        transfer(page,f,'disc','.console-slot',cancel='resize',back=True)
        expect(f.locator('.bench-row button:last-child')).to_have_text('转回正面')
        transfer(page,f,'disc','.stack',back=True,tag='silver-back')
        qa.apartment(page)
        assert page.evaluate("libraryCheck.lineup.ids")==['steam-3920660',qa.SILK]
        qa.movie(page,'silk')
        page.keyboard.press('e')
        f=inspector(page,qa.SILK,'media')
        f.get_by_role('button',name='放回光盘').click()
        expect(f.locator('.bench')).to_have_attribute('data-holding','open')
        f.locator('.bench-stage').press('Escape')
        qa.apartment(page)
        f=cabinet(page,qa.SWITCH)
        transfer(page,f,'card','.console-slot',tag='pin')
        qa.apartment(page)
        qa.coupled(page,qa.SWITCH)
        qa.movie(page)
        pull_drive(page)
        f=inspector(page,qa.SWITCH,'media')
        f.get_by_role('button',name='翻到背面').click()
        transfer(page,f,'card','.stereo',tag='pin-back',back=True)
        qa.apartment(page)
        qa.movie(page)
        page.wait_for_function("""[0,.38,.8,1.27,1.76,2.38].every(i=>mix.starts.some(x=>x[1]===i&&Math.abs(x[3]-4.18)<.08))""")
        qa.log('PASS reversible disc/card, real printed surfaces, pause while cat follows, all six drive sounds, media and queue')

    def inserts(page):
        qa.movie(page,'blade')
        page.wait_for_function("libraryCheck.lookup('steam-1030300').review")
        first=page.evaluate("libraryCheck.lookup('steam-1030300').shots[0]")
        f=cabinet(page,qa.SILK)
        transfer(page,f,'leaf','.framed',tag='leaf-wall')
        qa.apartment(page)
        assert page.evaluate('libraryCheck.onWall()?.id')==first['id']
        qa.movie(page,'blade')
        for el,kind in [('.today','calendar'),('.camera-roll','frames'),('.tea','written')]:
            f=cabinet(page,qa.SILK,'leaf')
            f.locator('.bench-row button:last-child').click()
            transfer(page,f,'leaf',el,back=True)
            qa.ready(page,kind)
            assert (qa.SILK if kind=='written' else first['id']) in page.url
            qa.close(page)
        f=cabinet(page,qa.SILK,'leaf')
        transfer(page,f,'leaf','.line-stop')
        expect(page.locator('.ticket[open]')).to_have_attribute('data-station',qa.SILK)
        page.keyboard.press('Escape')
        qa.apartment(page)
        f=cabinet(page,qa.SILK,'leaf')
        transfer(page,f,'leaf','.screen-pull')
        projection_print(page,first['id'])
        page.locator('.screen-pull').click()
        qa.movie(page,'blade')
        qa.log('PASS the actual insert goes to its photo, date, review, ticket, projector and frame')

    def media_side(page):
        qa.movie(page,'blade')
        page.locator('.collection').click()
        page.locator('.search-spine input').fill(qa.SILK)
        page.locator('[data-side="'+qa.SILK+'-pv"]').click()
        page.locator('.case-preview').click()
        f=qa.open_box(page,qa.SILK)
        transfer(page,f,'disc','.console-slot')
        qa.apartment(page)
        qa.movie(page)
        assert any('/1030300/' in s for s in qa.track(page))
        assert page.evaluate("libraryCheck.presented().id==='steam-1030300' && !libraryCheck.discFilm(libraryCheck.presented()).src")
        f=cabinet(page,qa.BLADE,'media')
        transfer(page,f,'disc','.screen-pull')
        expect(page.locator('.vista[data-theater]')).to_have_count(1)
        qa.movie(page,'blade')
        page.locator('.screen-pull').click()
        qa.movie(page,'blade')
        assert not [s for s in page.requests if '/loft/sound/' in s]
        qa.log('PASS selected video-only PV, projection of a different recording and silent entry')

    def media_data(page):
        # A reloaded 3D view must borrow from the new document. On Save
        # Data, neither inspecting nor cancelling a handoff starts a stream.
        page.add_init_script("Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true})")
        page.goto(home+'?motion=on&play='+qa.BLADE+'&next=steam-3974650#media='+qa.SILK,wait_until='domcontentloaded')
        page.evaluate("async()=>{window.libraryCheck=await import('./loft/furniture.js?v=39')}")
        f=inspector(page,qa.SILK,'media')
        expect(page.locator('.waiting-cases')).to_have_attribute('data-top','steam-3974650')
        assert page.eval_on_selector('video','v=>v.paused&&!v.currentSrc')
        n=len(page.requests)
        stage=f.locator('.bench-stage')
        stage.evaluate("el=>el.ownerDocument.documentElement.dataset.previous='yes'")
        page.locator('.case-frame').evaluate("el=>el.contentWindow.location.reload()")
        expect(f.locator('html[data-previous]')).to_have_count(0)
        f=inspector(page,qa.SILK,'media')
        transfer(page,f,'disc','.console-slot',cancel='Escape')
        assert page.eval_on_selector('video','v=>v.paused&&!v.currentSrc')
        assert not any(s.endswith(('.mp4','.m3u8','.mp3')) for s in page.requests[n:])
        transfer(page,f,'disc','.console-slot')
        qa.ready(page,'tv')
        expect(page.locator('[data-cycle]')).to_have_text('单次放映')
        qa.movie(page,'silk')
        assert page.evaluate("libraryCheck.lineup.ids")==['steam-3974650']
        page.eval_on_selector('video','v=>v.currentTime=v.duration-.36')
        page.wait_for_function("document.querySelector('video').ended")
        qa.close(page)
        assert page.eval_on_selector('video','v=>v.paused')
        assert page.evaluate("libraryCheck.lineup.ids")==['steam-3974650']
        assert not any(s.endswith(('sword.mp4','blade.mp4','.mp3')) for s in page.requests[n:])
        qa.log('PASS refreshed case, no media while inspecting with Save Data, explicit disc play and single ending')

    def media_touch(page):
        for w,h in [(390,844),(568,320),(320,568)]:
            page.set_viewport_size(dict(width=w,height=h))
            qa.movie(page,'blade')
            pull_drive(page,'push',True)
            pull_drive(page,touch=True)
            f=inspector(page,qa.BLADE,'media')
            transfer(page,f,'disc','.console-slot',touch=True,cancel='pointercancel')
            f.get_by_role('button',name='看看盘底').tap()
            transfer(page,f,'disc','.console-slot',touch=True,tag='phone-silver-'+str(w),back=True)
            qa.apartment(page)
            qa.movie(page,'blade')
            f=cabinet(page,qa.SWITCH,'media')
            transfer(page,f,'card','.stack',touch=True,tag='phone-card-'+str(w))
            qa.apartment(page)
            qa.movie(page,'blade')
            f=cabinet(page,qa.SILK,'leaf')
            transfer(page,f,'leaf','.framed',touch=True,tag='phone-leaf-'+str(w))
            qa.apartment(page)
            first=page.evaluate("libraryCheck.lookup('steam-1030300').shots[0].id")
            assert page.evaluate("libraryCheck.onWall().id")==first
            qa.log('PASS native touch, eject/cancel/flip/re-grab, insert, queue and exact print',w,h)

    def media_paper(page):
        page.add_init_script("""const native=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:native.call(this,type,...args)}""")
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.libraryCheck=await import('./loft/furniture.js?v=39')}")
        page.wait_for_function("libraryCheck.lookup('steam-1030300')?.shots.length>0")
        expect(page.locator('html')).to_have_attribute('data-motion','off')
        f=cabinet(page,qa.SILK,'media')
        expect(f.locator('.bench')).to_have_attribute('data-mode','paper')
        transfer(page,f,'disc','.console-slot',cancel='navigate')
        qa.apartment(page)
        f=cabinet(page,qa.SILK,'media')
        transfer(page,f,'disc','.console-slot',cancel='Escape')
        transfer(page,f,'disc','.console-slot')
        qa.apartment(page)
        qa.movie(page,'silk')
        assert not page.locator('.in-hand,[data-passing]').count()
        f=cabinet(page,qa.SWITCH,'media')
        transfer(page,f,'card','.console-slot')
        qa.apartment(page)
        qa.movie(page)
        qa.log('PASS reduced motion, WebGL fallback paper lens, back during handoff, Escape, explicit replay')


    def mailed(page,key=None):
        qa.ready(page,'post')
        expect(page.locator('.mail-paper')).to_be_visible(timeout=22000)
        page.wait_for_function("!document.querySelector('.mail-paper').getAnimations().length && !document.querySelector('.loft-panel-body').getAnimations().length")
        value=page.locator('.post-office').get_attribute('data-picture')
        assert value and (not key or value==key),(key,value)
        assert page.url.split('#')[1].startswith('post='+value+'-ink-')
        assert not page.locator('.harbor-line:visible,[data-sorting],[data-dock],[data-lifting],[data-passing],[data-picking],.in-hand,.waiting').count()
        assert page.locator('.mail-paper>canvas').evaluate("c=>c.width===1800 && c.height===1260 && c.getContext('2d').getImageData(444,487,1,1).data[3]===255")
        return value

    def to_boat(page,source,touch=False,cancel=False,tag=None):
        x,y=center(page,source)
        if touch:
            session=page.context.new_cdp_session(page)
            def finger(e,x=0,y=0):
                points=[] if e in ('End','Cancel') else [dict(x=x,y=y,id=1)]
                session.send('Input.dispatchTouchEvent',dict(type='touch'+e,touchPoints=points))
            finger('Start',x,y)
            page.wait_for_timeout(390)
            finger('Move',x,y-34)
        else:
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x,y-30,steps=5)
        expect(page.locator('.mail-boat[data-dock][data-destination]')).to_be_visible()
        u,v=center(page,'.mail-boat')
        if touch:
            for i in range(1,12): finger('Move',x+(u-x)*i/11,(y-34)+(v-y+34)*i/11)
        else:page.mouse.move(u,v,steps=12)
        expect(page.locator('.mail-boat.waiting')).to_be_visible()
        if tag:qa.take_image(page,dest,tag)
        if touch:
            finger('Cancel' if cancel else 'End')
            session.detach()
        else:
            if cancel:page.keyboard.press('Escape')
            page.mouse.up()
        page.wait_for_function("!document.querySelector('[data-picking],[data-dock],[data-lifting],.waiting,.carried-edition')")

    def post(page):
        page.add_init_script(probe+"""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.mailURL=t}})""")
        page.goto(home+'?motion=on&bay=night&play='+qa.BLADE+'&wall='+qa.SILK+'&photo=steam-3567847603&next=steam-3974650&hold=1',wait_until='domcontentloaded')
        page.evaluate("async()=>{window.libraryCheck=await import('./loft/furniture.js?v=39')}")
        qa.movie(page,'blade')
        page.wait_for_function("libraryCheck.onWall()?.id==='steam-3567847603'")
        assert not any('harbor.mp3' in url or 'qrcode-2' in url for url in page.requests)
        page.locator('[data-headphones]').click()
        page.wait_for_function("mix.samples.some(v=>v>.002)")
        boat=page.locator('.mail-boat')
        expect(boat).to_be_visible()
        x,y=center(page,'.mail-boat')
        page.mouse.move(x,y)
        page.mouse.down()
        expect(page.locator('.harbor-line')).to_be_visible()
        expect(page.locator('.harbor-line')).to_have_attribute('data-shot','steam-3567847603')
        page.mouse.move(x+126,y-4,steps=9)
        picked=page.locator('.harbor-line').get_attribute('data-shot')
        assert picked!='steam-3567847603'
        qa.take_image(page,dest,'harbor-pick')
        page.keyboard.press('Escape')
        page.mouse.up()
        qa.apartment(page)
        assert not page.locator('[data-sorting]').count()
        boat.focus()
        page.keyboard.press('ArrowRight')
        picked=page.locator('.harbor-line').get_attribute('data-shot')
        page.keyboard.press('Enter')
        mailed(page,picked)
        page.locator('[data-change-ink]').click()
        stamp=page.locator('[data-postmark]')
        expect(stamp).to_have_attribute('aria-label',re.compile('雨港'))
        before=page.url
        x,y=center(page,'[data-postmark]')
        u,v=center(page,'.mail-paper')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(u-250,v-140,steps=15)
        page.keyboard.press('f')
        expect(page.locator('.post-office[data-back]')).to_have_count(0)
        page.keyboard.press('Escape')
        page.mouse.up()
        assert page.url==before and center(page,'[data-postmark]')==(x,y)
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(u-210,v-114,steps=12)
        expect(page.locator('[data-save-post]')).to_be_disabled()
        page.mouse.up()
        expect(page.locator('[data-save-post]')).to_be_enabled()
        assert page.url!=before
        stamp.focus()
        page.keyboard.press('ArrowDown')
        assert abs(center(page,'[data-postmark]')[0]-u+210)<1
        page.locator('[data-copy-post]').click()
        page.wait_for_function('window.mailURL?.endsWith(location.hash)')
        link=page.evaluate('mailURL')
        assert link==home+'#'+urlsplit(page.url).fragment
        assert '-ink-2-' in link and 'hold=' not in link and 'next=' not in link
        with page.expect_download() as download:
            page.locator('[data-save-post]').click()
        file=download.value.path()
        payload=Path(file).read_bytes()
        assert payload[:8]==b'\x89PNG\r\n\x1a\n' and int.from_bytes(payload[16:20],'big')==1800 and int.from_bytes(payload[20:24],'big')==1260
        qa.take_image(page,dest,'harbor-print')
        page.wait_for_function("""[[0,1.85],[1.95,.85],[2.9,.45],[3.45,.9]].every(pair=>mix.starts.some(a=>a[1]===pair[0]&&a[2]===pair[1]&&a[3]>4.2))""")
        qa.close(page)
        qa.movie(page,'blade')
        assert page.evaluate('libraryCheck.lineup.ids')==['steam-3974650']
        assert page.evaluate('libraryCheck.onWall().id')=='steam-3567847603'
        to_boat(page,'.framed',cancel=True)
        qa.apartment(page)
        to_boat(page,'.framed')
        mailed(page,'steam-3567847603')
        page.locator('[data-source-post]').click()
        qa.ready(page,'frames')
        expect(page.locator('[data-project-shot]')).to_have_attribute('data-project-shot','steam-3567847603')
        qa.close(page)
        qa.movie(page,'blade')
        to_boat(page,'.stereo',tag='harbor-lift')
        held=mailed(page)
        assert held.startswith(qa.BLADE+'-at-blade-'),held
        direction=1 if int(held.split('-')[-1])<959 else -1
        page.locator('[data-mail-step="'+str(direction)+'"]').click()
        second=held.rsplit('-',1)[0]+'-'+str(int(held.rsplit('-',1)[1])+direction)
        expect(page.locator('.post-office')).to_have_attribute('data-picture',second,timeout=18000)
        mailed(page,second)
        page.locator('[data-source-post]').click()
        qa.ready(page,'tv')
        qa.movie(page,'blade')
        qa.close(page)
        page.keyboard.press('m')
        assert mailed(page).startswith(qa.BLADE+'-at-blade-')
        qa.close(page)
        # Visiting a card on the same page should preserve today's light.
        # Check a fresh navigation too, with a different light from the sender.
        expect(page.locator('html')).to_have_attribute('data-light','off')
        page.locator('[data-lamp]').click()
        expect(page.locator('html')).to_have_attribute('data-light','on')
        page.goto(link,wait_until='domcontentloaded')
        mailed(page,picked)
        expect(page.locator('html')).to_have_attribute('data-light','on')
        expect(page.locator('html[data-rain]')).to_have_count(0)
        page.reload(wait_until='domcontentloaded')
        mailed(page,picked)
        expect(page.locator('html')).to_have_attribute('data-light','on')
        expect(page.locator('html[data-rain]')).to_have_count(0)
        assert urlsplit(link).fragment==urlsplit(page.url).fragment
        page.evaluate("async()=>{window.libraryCheck=await import('./loft/furniture.js?v=39')}")
        assert page.evaluate('libraryCheck.lineup.ids')==['steam-3974650']
        assert page.evaluate('libraryCheck.onWall().id')=='steam-3567847603'
        qa.log('PASS ferry cancellation, keyboard, 4 sounds, PNG, stamp drag + cancel, wall, TV frame, keyboard shot, verified queue and wall')

    def post_paths(page):
        qa.movie(page,'blade')
        page.wait_for_function("libraryCheck.lookup('steam-1030300').review")
        first=page.evaluate("libraryCheck.lookup('steam-1030300').shots[0].id")
        f=cabinet(page,qa.SILK,'leaf')
        transfer(page,f,'leaf','.mail-boat',cancel='Escape')
        transfer(page,f,'leaf','.mail-boat',tag='mail-leaf')
        mailed(page,first)
        page.locator('.loft-panel-backstep').click()
        inspector(page,qa.SILK,'leaf').locator('.bench-close').click()
        qa.apartment(page)
        photo='steam-3567847603'
        page.goto(home+'?motion=on&bay=night-rain&play='+qa.BLADE+'&ticket='+qa.SILK+'&face=note&snap='+photo,wait_until='domcontentloaded')
        expect(page.locator('.ticket[open] .coupon')).to_have_attribute('data-snap-id',photo,timeout=21000)
        page.wait_for_timeout(550)
        expect(page.locator('.mail-boat')).to_be_hidden()
        to_boat(page,'.coupon',tag='mail-ticket')
        mailed(page,photo)
        expect(page.locator('[data-postmark]')).to_have_attribute('aria-label',re.compile('雨港'))
        qa.close(page)
        qa.movie(page,'blade')
        page.evaluate("location.hash='frames=steam-3567847603'")
        qa.ready(page,'frames')
        page.wait_for_timeout(600)
        to_boat(page,'.print-card')
        mailed(page,photo)
        page.locator('.loft-panel-backstep').click()
        qa.ready(page,'frames')
        page.locator('.album-actions a[href^="#post="]').click()
        mailed(page,photo)
        qa.close(page)
        page.evaluate("location.hash='calendar=2025-09-13-steam-3567847603'")
        qa.ready(page,'calendar')
        page.wait_for_timeout(600)
        to_boat(page,'.daybook [data-keepsake]')
        mailed(page,photo)
        qa.close(page)
        qa.movie(page,'blade')
        page.keyboard.press('c')
        page.wait_for_function("document.querySelector('.panorama').style.getPropertyValue('--unrolled')==='1'")
        to_boat(page,'.screen-face',tag='mail-projection')
        assert mailed(page).startswith(qa.BLADE+'-at-blade-')
        qa.close(page)
        qa.movie(page,'blade')
        qa.log('PASS original insert, ticket back through rain, album print, calendar day and projected replay all yield their own cards')

    def post_return(page):
        qa.movie(page,'blade')
        page.wait_for_function("libraryCheck.lookup('steam-1030300')?.review")
        lamp=page.evaluate("localStorage.getItem('loft-light')")
        first='steam-3567847603'
        def mail(key,n=1):
            page.evaluate("h=>location.hash=h",'post='+key+'-ink-'+str(n)+'-1586-221')
            mailed(page,key)
        def drag(where,cancel=False,tag=None):
            x,y=center(page,'.mail-paper>canvas')
            page.mouse.move(x,y)
            page.mouse.down()
            expect(page.locator('.posted-sheet')).to_be_visible()
            u,v=where if isinstance(where,tuple) else center(page,where)
            page.mouse.move(u,v,steps=18)
            zone='[data-weather]' if isinstance(where,tuple) else where
            expect(page.locator(zone+'.waiting')).to_be_visible()
            if tag:qa.take_image(page,dest,tag)
            if cancel:page.keyboard.press('Escape')
            page.mouse.up()
            page.wait_for_function("!document.querySelector('.waiting,[data-passing],[data-picking],.posted-sheet')")
            if not cancel:qa.apartment(page)
        mail(first)
        page.locator('.mail-paper>canvas').click()
        expect(page.locator('.post-office[data-back]')).to_be_visible()
        expect(page.locator('[data-letter-date]')).to_have_attribute('href','#calendar=2025-09-13-'+first)
        expect(page.locator('[data-letter-article]')).to_have_attribute('href','#written='+qa.SILK)
        expect(page.locator('[data-letter-box]')).to_have_attribute('href','#box='+qa.SILK)
        qa.take_image(page,dest,'mail-back')
        page.locator('[data-letter-date]').click()
        qa.ready(page,'calendar')
        expect(page.locator('.day-picture')).to_have_attribute('data-snap-id',first)
        page.locator('.loft-panel-backstep').click()
        mailed(page,first)
        expect(page.locator('.post-office[data-back]')).to_be_visible()
        expect(page.locator('[data-letter-date]')).to_be_focused()
        page.keyboard.press('f')
        expect(page.locator('.post-office[data-back]')).to_have_count(0)
        mailed(page,first)
        drag('.framed',True)
        mailed(page,first)
        assert not page.evaluate('libraryCheck.pinned()')
        drag('.framed')
        assert page.evaluate('libraryCheck.onWall()?.id')==first
        qa.movie(page,'blade')
        mail('steam-3567356758')
        drag((835,209),tag='mail-night')
        expect(page.locator('html')).to_have_attribute('data-light','off')
        mail('steam-1030300-at-silk-280',2)
        page.locator('[data-flip-post]').click()
        page.locator('[data-return=cloud]').click()
        qa.apartment(page)
        expect(page.locator('html')).to_have_attribute('data-rain','')
        assert page.evaluate("localStorage.getItem('loft-light')")==lamp
        mail('steam-1030300-at-silk-280')
        drag('.stereo')
        assert qa.movie(page,'silk')[0]>=9
        assert page.evaluate('libraryCheck.onWall()?.id')==first
        mail('steam-4115450-at-blade-571')
        drag('.framed')
        assert page.evaluate('libraryCheck.wallStill()?.token')=='blade-571'
        qa.movie(page,'silk')
        to_boat(page,'.framed',cancel=True)
        qa.movie(page,'silk')
        to_boat(page,'.framed')
        mailed(page,'steam-4115450-at-blade-571')
        qa.close(page)
        qa.movie(page,'silk')
        pointer(page,'.framed','.stereo')
        assert 19<=qa.movie(page,'blade')[0]<22
        assert page.evaluate('libraryCheck.wallStill()?.token')=='blade-571'
        pointer(page,'.framed','.screen-pull')
        page.wait_for_selector('.panorama[data-beaming]')
        assert 19<=qa.movie(page,'blade')[0]<22
        assert not page.locator('.slide-gate[data-ready]').count()
        qa.log('PASS two sides, linked calendar, return, abort, hang print, apply two skies, seek from card, independent film and still')

    def post_wall(page):
        # Ensure a held print uses its own pixels even when the current
        # channel is hidden behind a slide from an unrelated game.
        touch=page.evaluate("navigator.maxTouchPoints>0")
        for channel in (qa.BLADE,qa.SILK):
            path='?motion=on&bay=night&play='+channel+'&wall='+qa.BLADE+'&still=blade-372&screen=down&slide=steam-3567847603'
            page.goto(home+path,wait_until='domcontentloaded')
            expect(page.locator('.slide-gate')).to_have_attribute('data-ready','steam-3567847603',timeout=24000)
            expect(page.locator('.framed')).to_have_attribute('data-still','ready',timeout=21000)
            page.wait_for_function("document.querySelector('.panorama').style.getPropertyValue('--unrolled')==='1'")
            to_boat(page,'.framed',touch=touch)
            mailed(page,'steam-4115450-at-blade-372')
            qa.close(page)
            expect(page.locator('.slide-gate')).to_have_attribute('data-ready','steam-3567847603')
            pointer(page,'.framed','.screen-face',touch=touch,hold=touch)
            assert 12.3<=qa.movie(page,'blade')[0]<15
            expect(page.locator('.vista[data-slide]')).to_have_count(0)
            expect(page.locator('.panorama[data-beaming]')).to_be_visible()
            expect(page.locator('.framed')).to_have_attribute('data-still','ready')
            qa.take_image(page,dest,'return-film-'+channel+('-phone' if touch else ''))
        qa.log('PASS wall still to postcard and exact projection, replacing slide over same and different films',touch)

    def post_wall_phone(page):
        post_wall(page)

    def post_touch(page):
        session=page.context.new_cdp_session(page)
        def finger(kind,x=0,y=0):
            points=[] if kind in ('End','Cancel') else [dict(x=x,y=y,id=1)]
            session.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=points))
        for w,h in [(390,844),(320,568),(568,320)]:
            page.set_viewport_size(dict(width=w,height=h))
            page.wait_for_timeout(560)
            qa.movie(page,'blade')
            expect(page.locator('.mail-boat')).to_be_visible(timeout=12500)
            x,y=center(page,'.mail-boat')
            finger('Start',x,y)
            expect(page.locator('.harbor-line')).to_be_visible()
            finger('Move',x+49,y)
            finger('Cancel')
            qa.apartment(page)
            page.wait_for_timeout(190)
            x,y=center(page,'.mail-boat')
            finger('Start',x,y)
            expect(page.locator('.harbor-line')).to_be_visible()
            dx=74 if x<w*.62 else -74
            for i in range(1,10):finger('Move',x+dx*i/9,y-7)
            # Chromium can deliver the last touchmove on the next paint.
            # Verify the exact detent against the held preview before release.
            page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
            picked=page.locator('.harbor-line [data-place="0"]').get_attribute('data-print')
            expect(page.locator('.harbor-line')).to_have_attribute('data-shot',picked)
            qa.take_image(page,dest,'mail-pick-'+str(w))
            finger('End')
            mailed(page,picked)
            assert page.evaluate('history.state.loftRoomsPanel.depth')==1
            x,y=center(page,'[data-postmark]')
            finger('Start',x,y)
            finger('End')
            expect(page.locator('[data-postmark]')).to_have_attribute('aria-label',re.compile('月夜'))
            x,y=center(page,'[data-postmark]')
            u,v=center(page,'.mail-paper')
            finger('Start',x,y)
            for i in range(1,11):finger('Move',x+(u-x)*i/10,y+(v-y)*i/10)
            finger('End')
            assert max(abs(a-b) for a,b in zip(center(page,'[data-postmark]'),(u,v)))<2
            qa.take_image(page,dest,'mail-seal-'+str(w))
            page.locator('[data-source-post]').tap()
            qa.ready(page,'frames')
            page.wait_for_timeout(600)
            to_boat(page,'.print-card',touch=True,tag='mail-dock-'+str(w))
            mailed(page,picked)
            face='.mail-paper>canvas'
            page.locator(face).tap()
            expect(page.locator('.post-office[data-back]')).to_be_visible()
            qa.take_image(page,dest,'mail-other-side-'+str(w))
            page.locator('[data-flip-post]').tap()
            mailed(page,picked)
            x,y=center(page,face)
            finger('Start',x+47,y)
            for i in range(1,8):finger('Move',x+47-13*i,y+2)
            finger('End')
            page.wait_for_function('k=>document.querySelector(".post-office")?.dataset.picture!==k',arg=picked)
            next_shot=mailed(page)
            assert next_shot!=picked
            for cancel in (True,False):
                x,y=center(page,face)
                finger('Start',x,y)
                expect(page.locator('.posted-sheet')).to_be_visible()
                u,v=center(page,'.framed')
                for i in range(1,13):finger('Move',x+(u-x)*i/12,y+(v-y)*i/12)
                expect(page.locator('.framed.waiting')).to_be_visible()
                finger('Cancel' if cancel else 'End')
                page.wait_for_function("!document.querySelector('.waiting,[data-passing],[data-picking],.posted-sheet')")
                if cancel:mailed(page,next_shot)
            qa.apartment(page)
            assert page.evaluate('libraryCheck.onWall()?.id')==next_shot
            qa.log('PASS true touch ferry, stamp, album handoff, turn, swipe, cancel and hang',w,h)
        session.detach()

    def post_data(page):
        page.add_init_script("""Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true}})
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied')}}})""")
        n=len(page.requests)
        frame=qa.BLADE+'-at-blade-372'
        page.goto(home+'?bay=night#post='+frame+'-ink-2-420-610',wait_until='domcontentloaded')
        expect(page.locator('[data-read-mail]')).to_have_text('读取定格')
        assert not any(s.endswith(('.mp4','.m3u8','.mp3')) or 'qrcode-2' in s for s in page.requests[n:])
        page.locator('[data-read-mail]').click()
        mailed(page,frame)
        assert any(u.endswith('/blade.mp4') for u in page.requests[n:])
        assert not page.locator('.mail-paper').evaluate('el=>el.getAnimations({subtree:true}).length')
        page.locator('[data-copy-post]').click()
        field=page.locator('.mail-tray input')
        expect(field).to_be_visible()
        assert field.input_value()==home+'#post='+frame+'-ink-2-420-610'
        assert field.evaluate('el=>el.selectionEnd===el.value.length&&el.selectionStart===0')
        page.locator('[data-change-ink]').click()
        expect(field).to_be_hidden()
        page.locator('[data-flip-post]').click()
        page.locator('[data-return=tv]').click()
        qa.ready(page,'tv')
        qa.movie(page,'blade')
        assert page.evaluate('document.querySelector("#tv-video").currentTime>=12')
        assert page.url.endswith('#tv='+frame)
        page.reload(wait_until='domcontentloaded')
        qa.ready(page,'tv')
        assert page.eval_on_selector('video','v=>v.paused&&!v.currentSrc')
        page.locator('[data-tv-play]').click()
        assert 12<=qa.movie(page,'blade')[0]<15
        qa.close(page)
        n=len(page.requests)
        for key in ['steam-1030300-at-blade-372','steam-1030300-ink-7-420-610','steam-10000000000000001']:
            page.evaluate("k=>location.hash='post='+k",key)
            qa.ready(page,'post')
            expect(page.locator('.recover,.mail-wait')).to_contain_text(re.compile('不完整|暂时找不到'),timeout=16000)
            expect(page.locator('.mail-paper:visible')).to_have_count(0)
            qa.close(page)
        assert not any(s.endswith(('.mp4','.m3u8','.mp3')) for s in page.requests[n:])
        expect(page.locator('.mail-boat')).to_be_visible()
        page.locator('.mail-boat').click()
        mailed(page)
        page.locator('[data-change-ink]').click()
        assert not page.locator('.mail-paper').evaluate('el=>el.getAnimations({subtree:true}).length')
        qa.log('PASS static ferry, deferred video fetch, bad photos, forged clip and stamp rejected, denied clipboard')

    from replay_checks import moves as test_moves, cancel as test_cancel, controller as test_pad, touch as test_touch

    def replay(page):
        test_moves(page,qa,probe,center,dest,mailed)

    def replay_cancel(page):
        test_cancel(page,qa,center)

    def replay_pad(page):
        test_pad(page,qa)

    def replay_touch(page):
        test_touch(page,qa,center,dest,mailed)

    from flipbook_checks import filmroll, controller as roll_pad, phone as roll_touch
    from flipbook_checks import wall as loop_wall, wall_pad, wall_touch, wall_drag

    def post_wall_loop(page):
        loop_wall(page,qa,home,mailed,pointer)

    def post_wall_drag(page):
        wall_drag(page,qa,home,mailed)

    def post_wall_pad(page):
        wall_pad(page,qa,home,mailed)

    def post_wall_touch(page):
        wall_touch(page,qa,home,mailed)


    def post_reel(page):
        filmroll(page,qa,home,mailed)

    def post_reel_pad(page):
        roll_pad(page,qa,home,mailed)

    def post_reel_touch(page):
        roll_touch(page,qa,home,mailed)

    from pass_checks import check as print_pass, check_pad as print_pass_pad

    def pass_ticket(page):
        print_pass(page,qa)

    def pass_touch(page):
        print_pass(page,qa,touch=True)

    def pass_pad(page):
        print_pass_pad(page,qa)

    from audio_checks import television, paws, interruptions, queue

    def tv_audio(page):
        television(page,qa,home,probe)

    def tv_advance(page):
        queue(page,qa,home,probe)

    def tv_retry(page):
        interruptions(page,qa,home,probe)

    def cursor_audio(page):
        paws(page,qa,home,probe)

    for action in [tv_audio,tv_advance,tv_retry,cursor_audio,post_wall_drag,pass_ticket,pass_touch,pass_pad,post_wall_loop,post_wall_pad,post_wall_touch,post_reel,post_reel_pad,post_reel_touch,replay,replay_cancel,replay_pad,replay_touch,post,post_paths,post_touch,post_data,post_return,post_wall,post_wall_phone,media,media_touch,media_side,inserts,media_paper,media_data,audio,move,touch,still,network,pad,sky,share,letter,print_frame,darkroom,sides,keys,direct,backup,pile,recovery,segments,save_data,calendar,day_phone,calendar_data,sofa,sofa_phone,turn_bay,turn_dark,project,spin,matinee,reel_touch,reel_modes,reel_pv,rack,rack_touch,rack_keys,rack_glide,rack_queue,rack_data,slides,slides_touch,slide_modes,slide_pad,slide_paths,slide_recovery,slide_wind,rail,rail_touch,rail_back,rail_data,rail_preview]:
        if only and only!=action.__name__:
            continue
        # Firefox suppresses mouse PointerEvents in touch-only emulation.
        hybrid = action==turn_bay and browser.browser_type.name=='chromium'
        # These paths exercise the visitor's saved mute, including an explicit
        # opt-in later. Default visits have separate, metered playback checks.
        muted = action in (sofa,audio,rail_back,media,media_side,post,replay,touch)
        p = new(hybrid or action in (pass_touch,post_wall_touch,post_reel_touch,replay_touch,post_touch,post_wall_phone,media_touch,touch,day_phone,sofa_phone,turn_dark,reel_touch,rack_touch,rack_glide,slides_touch,rail_touch), action in (post_data,media_paper,still,reel_modes,slide_modes), action==turn_bay, muted)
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
