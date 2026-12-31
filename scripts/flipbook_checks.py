"""Actual postcard, filmstrip, input isolation and download checks."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import expect

FILM = '.post-office[data-reel="ready"]'
OPEN = '[data-motion-post]'
TRACK = '.post-track'
SAVE = '[data-save-post]'
START = 'steam-4115450-at-blade-407'
KEY = '#post='+START+'-ink-1-256-237'


def start(page,home,mailed):
    page.evaluate("h=>location.hash=h",KEY)
    mailed(page,START)
    expect(page.locator(OPEN)).to_be_visible()
    assert not any('gif-worker' in u or '/gifenc-' in u for u in page.requests)


def developed(p):
    p.wait_for_selector(FILM,timeout=28000)
    expect(p.locator('.post-screen')).to_be_visible()


def filmroll(p,qa,home,mailed):
    qa.movie(p,'blade')
    start(p,home,mailed)
    clock=p.eval_on_selector('video','v=>[v.currentSrc,v.currentTime,v.paused]')
    p.keyboard.press('g')
    developed(p)
    p.wait_for_function("""()=>{
        const c=document.querySelector('.post-screen canvas')
        return c.width>0 && c.toDataURL().length>12000
    }""")
    p.locator(TRACK).press('Home')
    expect(p.locator(TRACK)).to_have_attribute('aria-valuetext','第 395 帧')
    expect(p.locator('[data-spin]')).to_have_text('播放')
    p.keyboard.press('End')
    p.keyboard.press('ArrowLeft')
    expect(p.locator(TRACK)).to_have_attribute('aria-valuetext','第 418 帧')
    assert p.url.endswith(KEY)
    assert p.eval_on_selector('video','v=>[v.currentSrc,v.currentTime,v.paused]')==clock
    assert not any('gif-worker' in u or '/gifenc-' in u for u in p.requests)
    p.keyboard.press('Enter')
    expect(p.locator('.post-office')).to_have_attribute('data-picture',qa.BLADE+'-at-blade-418')
    mailed(p,qa.BLADE+'-at-blade-418')
    assert p.url.endswith(KEY.replace('407','418'))
    expect(p.locator('.post-screen')).to_be_hidden()
    p.locator(OPEN).click()
    developed(p)
    p.locator('[data-change-ink]').click()
    assert p.url.endswith(KEY.replace('407','418').replace('ink-1','ink-2'))
    with TemporaryDirectory() as tmp:
        with p.expect_download(timeout=42000) as download:p.locator(SAVE).click()
        name=Path(tmp)/'post.gif'
        download.value.save_as(name)
        assert name.stat().st_size>100000
        with name.open('rb') as f:
            assert f.read(10)==b'GIF89a\x84\x03v\x02'
            f.seek(-1,2)
            assert f.read()==b';'
        assert download.value.suggested_filename.endswith('.gif')
    p.keyboard.press('Escape')
    expect(p.locator('.post-screen')).to_be_hidden()
    expect(p.locator(SAVE)).to_have_text('保存图片')
    expect(p.locator(OPEN)).to_be_focused()
    p.keyboard.press('g')
    p.keyboard.press('f')
    expect(p.locator('.post-office[data-back]')).to_be_visible()
    p.wait_for_timeout(600)
    assert not p.locator('.post-office[data-reel]').count()
    p.keyboard.press('g')
    assert not p.locator('.post-office[data-reel]').count()
    p.keyboard.press('f')
    p.keyboard.press('g')
    p.locator('.loft-panel-close').click()
    qa.apartment(p)
    qa.movie(p,'blade')
    assert p.locator("video").count()==1
    p.evaluate("location.hash='#post=steam-3567847603'")
    mailed(p,'steam-3567847603')
    expect(p.locator(OPEN)).to_be_hidden()
    p.keyboard.press('g')
    assert not p.locator('.post-reel').count()
    qa.log('PASS GIF download, pin 418, stamp, unchanged TV, focus, turn/exit mid-decode and ordinary photo')


def phone(p,qa,home,mailed):
    start(p,home,mailed)
    for w,h in [(390,844),(568,320),(320,568)]:
        p.set_viewport_size({'width':w,'height':h})
        p.locator(OPEN).tap()
        developed(p)
        p.locator('[data-spin]').tap()
        expect(p.locator('[data-spin]')).to_have_text('播放')
        track=p.locator(TRACK)
        track.tap(position={'x':3,'y':15})
        expect(track).to_have_attribute('aria-valuetext','第 395 帧')
        el=p.locator('.post-screen')
        rect=el.bounding_box()
        x,y=rect['x']+.2*rect['width'],rect['y']+rect['height']*.45
        c=p.context.new_cdp_session(p)
        try:
            for i in range(13):
                finger=dict(x=x+i*rect['width']*.05,y=y,id=7)
                c.send('Input.dispatchTouchEvent',dict(type='touchMove' if i else 'touchStart',touchPoints=[finger]))
            c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        finally:c.detach()
        expect(track).to_have_attribute('aria-valuetext','第 419 帧')
        assert p.url.endswith(KEY)
        p.locator(OPEN).tap()
        expect(p.locator(TRACK)).to_be_hidden()
        qa.log('PASS native strip tap, card scrub, retract and original address',w,h)


def gamepad(p):
    p.evaluate("""()=>{
      const pad=window.mailPad={index:0,connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false})),reads:0}
      Object.defineProperty(navigator,'getGamepads',{value:()=>{pad.reads++;return [pad]}})
      window.dispatchEvent(new Event('gamepadconnected'))
    }""")
    def press(index):
        for b in [True,False]:
            n=p.evaluate("([i,b])=>{mailPad.buttons[i].pressed=b;return mailPad.reads}",[index,b])
            p.wait_for_function("n=>mailPad.reads>n",arg=n)
    press(9)
    return press


def controller(p,qa,home,mailed):
    start(p,home,mailed)
    press=gamepad(p)
    press(11)
    developed(p)
    press(0)
    expect(p.locator('[data-spin]')).to_have_text('播放')
    pos=lambda:int(p.locator(TRACK).get_attribute('aria-valuenow'))
    i=pos()
    press(14 if i>1 else 15)
    assert pos()==(i-1 if i>1 else i+1)
    assert p.url.endswith(KEY)
    press(5 if pos()<13 else 4)
    if pos()==13:press(4)
    n=pos()+394
    press(3)
    expect(p.locator('.post-office')).to_have_attribute('data-picture',qa.BLADE+'-at-blade-'+str(n))
    mailed(p,qa.BLADE+'-at-blade-'+str(n))
    press(11)
    developed(p)
    press(1)
    expect(p.locator(OPEN)).to_be_visible()
    expect(p.locator(TRACK)).to_be_hidden()
    press(0)
    assert '-ink-2-' in p.url
    press(1)
    qa.apartment(p)
    qa.log('PASS R3 on postcard, A pause, direction, shoulders, Y save a frame, B and A back to stamp')


def wall_still(p, selector='.framed[data-still=ready] img'):
    expect(p.locator('.framed canvas,.framed video,.framed[data-reel],.portrait-wall video,.portrait-wall canvas,[data-wall-motion],[data-hang-reel],.wall-lens,.wall-detail')).to_have_count(0)
    p.wait_for_selector(selector,timeout=27000)
    frames=p.evaluate("""async s=>{
        const c=document.querySelector(s), dst=document.createElement('canvas')
        await c.decode()
        if (!c.complete || c.naturalWidth < 800 || !c.src.startsWith('data:image/jpeg')) return 0
        dst.width=48;dst.height=27
        const ctx=dst.getContext('2d',{willReadFrequently:true})
        const seen=new Set()
        for(let i=0;i<14;i++){
            ctx.drawImage(c,0,0,48,27)
            seen.add(ctx.getImageData(0,0,48,27).data.join(','))
            await new Promise(r=>setTimeout(r,75))
        }
        return c.isConnected ? seen.size : 0
    }""",selector)
    assert frames==1,frames


def wall(p,qa,home,mailed,pointer):
    qa.movie(p,'blade')
    p.locator('.stereo').press('ArrowRight')
    qa.movie(p,'silk')
    start(p,home,mailed)
    expect(p.locator('[data-hang-frame]')).to_be_hidden()
    p.keyboard.press('g')
    developed(p)
    expect(p.locator('[data-hang-frame]')).to_be_visible()
    expect(p.locator('[data-source-post]')).to_be_hidden()
    p.locator(TRACK).press('End')
    expect(p.locator(TRACK)).to_have_attribute('aria-valuetext','第 419 帧')
    chosen=p.eval_on_selector('.post-screen canvas',"c=>c.toDataURL('image/jpeg',.94)")
    cut=len(p.requests)
    p.keyboard.press('p')
    qa.apartment(p)
    t0=qa.movie(p,'silk')
    wall_still(p)
    assert qa.movie(p,'silk')[0]>t0[0]
    assert p.locator('video').count()==1
    assert not any('gif-worker' in s or 'blade.mp4' in s for s in p.requests[cut:])
    link=p.evaluate('libraryCheck.roomLink()')
    assert 'play='+qa.SILK in link and 'wall='+qa.BLADE+'&still=blade-419' in link and 'loop=' not in link
    assert p.locator('.framed img').get_attribute('src')==chosen
    # A shared room from the title is different from the postcard address.
    p.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
        value:{writeText:async text=>window.roomCopy=text}})""")
    p.locator('[data-explore]').click()
    expect(p.locator('.room-map')).to_contain_text('拖回电视从这帧放')
    p.locator('[data-link]').click()
    expect(p.locator('[data-link]')).to_have_text('客厅链接已复制')
    assert p.evaluate('roomCopy')==link
    p.locator('[data-fold]').click()
    # The small print and its tip must leave the lettering readable.
    for w,h in [(390,844),(560,569),(844,390),(1366,768),(1440,900)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.mouse.move(w*.51,h*.72)
        p.wait_for_timeout(250)
        p.locator('.framed').hover()
        p.wait_for_selector('.room-sign.show')
        p.wait_for_timeout(470)
        assert p.evaluate("""()=>{
            const areas=['.framed','.room-sign'].map(s=>document.querySelector(s).getBoundingClientRect())
            const touches=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
                Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
            if (touches(...areas)) return false
            for (const el of document.querySelectorAll('.welcome h1>span,.welcome p')){
                const range=new Range()
                range.selectNodeContents(el)
                if ([...range.getClientRects()].some(r=>areas.some(a=>touches(a,r)))) return false
            }
            return true
        }"""),(w,h)
    p.locator('.framed').click()
    qa.ready(p,'poster')
    wall_still(p,'.portrait-wall > a img')
    assert p.locator('.portrait-wall > a img').get_attribute('src')==chosen
    p.locator('.portrait-wall > a').press('ArrowLeft')
    expect(p.locator('.wall-lens,[data-wall-motion]')).to_have_count(0)
    assert p.evaluate('libraryCheck.roomLink()')==link
    qa.close(p)
    before=len(p.requests)
    p.locator('[data-pause-scene]').click()
    wall_still(p)
    p.locator('[data-pause-scene]').click()
    wall_still(p)
    assert not any(s.endswith('/blade.mp4') for s in p.requests[before:])
    # Recover an old opt-in from a v37 tab, and then from an old invitation.
    p.evaluate("""()=>{const k='loft-now-showing-v1'
        const v=JSON.parse(sessionStorage[k])
        if (v.still!=='blade-419') throw Error('wrong saved frame')
        sessionStorage[k]=JSON.stringify({...v,wallLoop:true})}""")
    p.reload(wait_until='domcontentloaded')
    wall_still(p)
    qa.movie(p,'silk')
    assert p.evaluate("!JSON.parse(sessionStorage['loft-now-showing-v1']).wallLoop")
    expect(p.locator('.framed img')).to_have_attribute('alt','影之刃零 实录定格 00:13.97')
    p.goto(link.replace('blade-419','blade-407')+'&loop=1', wait_until='domcontentloaded')
    wall_still(p)
    qa.movie(p,'silk')
    assert 'loop=' not in p.url
    expect(p.locator('.framed img')).to_have_attribute('alt','影之刃零 实录定格 00:13.57')
    pointer(p,'.framed','.stereo')
    v=qa.movie(p,'blade')[0]
    assert 13.55<=v<15.8,v
    wall_still(p)
    p.locator('.framed').click()
    p.locator('[data-follow]').click()
    qa.apartment(p)
    expect(p.locator('.wall-reel,.wall-detail,.framed[data-reel],.framed[data-still]')).to_have_count(0)
    qa.log('PASS exact static 419, independent TV, enlarged, old tab and ticket, drag to play 407',v)


def wall_drag(p,qa,home,mailed):
    qa.movie(p,'blade')
    p.locator('.stereo').press('ArrowRight')
    qa.movie(p,'silk')
    start(p,home,mailed)
    p.locator(OPEN).click()
    developed(p)
    expect(p.locator('[data-spin]')).to_have_text('暂停')
    p.wait_for_function("document.querySelector('.post-track').getAttribute('aria-valuenow')!=='13'")
    # The lower border of the actual card is a handle even while the GIF
    # preview is playing. Keep it in the air for longer than a full cycle.
    r=p.locator('.mail-paper>canvas').bounding_box()
    p.mouse.move(r['x']+.5*r['width'],r['y']+.91*r['height'])
    p.mouse.down()
    expect(p.locator('.posted-sheet')).to_be_visible()
    expect(p.locator('[data-spin]')).to_have_text('播放')
    frame=int(p.locator(TRACK).get_attribute('aria-valuenow'))+394
    chosen=p.eval_on_selector('.post-screen canvas',"c=>c.toDataURL('image/jpeg',.94)")
    r=p.locator('.framed').bounding_box()
    p.mouse.move(r['x']+.5*r['width'],r['y']+.5*r['height'],steps=17)
    expect(p.locator('.framed.waiting')).to_be_visible()
    p.wait_for_timeout(1700)
    assert int(p.locator(TRACK).get_attribute('aria-valuenow'))+394==frame
    p.mouse.up()
    qa.apartment(p)
    wall_still(p)
    assert p.locator('.framed img').get_attribute('src')==chosen
    link=p.evaluate('libraryCheck.roomLink()')
    assert 'still=blade-'+str(frame) in link and 'loop=' not in link and 'play='+qa.SILK in link
    qa.movie(p,'silk')
    p.locator('.framed').click()
    qa.ready(p,'poster')
    wall_still(p,'.portrait-wall > a img')
    assert p.locator('.portrait-wall > a img').get_attribute('src')==chosen
    qa.log('PASS drag from playing postcard, same pixels at lift, drop and in enlarged print',frame)


def wall_pad(p,qa,home,mailed):
    start(p,home,mailed)
    press=gamepad(p)
    press(11)
    developed(p)
    press(0)
    expect(p.locator('[data-spin]')).to_have_text('播放')
    expected=int(p.locator(TRACK).get_attribute('aria-valuenow'))+394
    press(12)
    qa.apartment(p)
    wall_still(p)
    link=p.evaluate('libraryCheck.roomLink()')
    assert 'still=blade-'+str(expected) in link and 'loop=' not in link
    p.evaluate("location.hash='#poster'")
    qa.ready(p,'poster')
    wall_still(p,'.portrait-wall > a img')
    press(14)
    press(6)
    wall_still(p,'.portrait-wall > a img')
    assert p.evaluate('libraryCheck.roomLink()')==link
    press(1)
    qa.apartment(p)
    wall_still(p)
    qa.log('PASS gamepad hangs the selected still, left and LT cannot animate the picture',expected)


def wall_touch(p,qa,home,mailed):
    for w,h in [(390,844),(320,568),(568,320)]:
        p.set_viewport_size({'width':w,'height':h})
        start(p,home,mailed)
        p.locator(OPEN).tap()
        developed(p)
        p.locator('[data-spin]').tap()
        r=p.locator(TRACK).bounding_box()
        p.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)
        expect(p.locator(TRACK)).to_have_attribute('aria-valuetext','第 407 帧')
        p.locator('[data-hang-frame]').tap()
        qa.apartment(p)
        wall_still(p)
        p.locator('.framed').tap()
        qa.ready(p,'poster')
        wall_still(p,'.portrait-wall > a img')
        r=p.locator('.portrait-wall > a img').bounding_box()
        c=p.context.new_cdp_session(p)
        try:
            for i in range(14):
                finger=dict(x=r['x']+r['width']*(.16+.055*i),y=r['y']+.45*r['height'],id=3)
                c.send('Input.dispatchTouchEvent',dict(type='touchMove' if i else 'touchStart',touchPoints=[finger]))
            expect(p.locator('.wall-lens')).to_have_count(0)
            c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        finally:c.detach()
        wall_still(p,'.portrait-wall > a img')
        link=p.evaluate('libraryCheck.roomLink()')
        assert p.url.endswith('#poster') and 'blade-407' in link and 'loop=' not in link
        p.locator('.portrait-wall > a').tap()
        qa.ready(p,'tv')
        assert p.url.endswith('#tv='+START)
        assert 13.55<=qa.movie(p,'blade')[0]<15.8
        qa.close(p)
        wall_still(p)
        qa.log('PASS touch hang, static during swipe, tap original frame to play only on TV',w,h)
