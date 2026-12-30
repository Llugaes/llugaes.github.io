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


def wall_motion(p, selector='.framed[data-reel=playing] canvas.wall-reel'):
    p.wait_for_selector(selector,timeout=27000)
    frames=p.evaluate("""async s=>{
        const c=document.querySelector(s), dst=document.createElement('canvas')
        dst.width=16;dst.height=9
        const ctx=dst.getContext('2d',{willReadFrequently:true})
        const seen=new Set()
        for(let i=0;i<14;i++){
            ctx.drawImage(c,0,0,16,9)
            seen.add(ctx.getImageData(0,0,16,9).data.join(','))
            await new Promise(r=>setTimeout(r,75))
        }
        return c.isConnected ? seen.size : 0
    }""",selector)
    assert frames>=4,frames


def wall(p,qa,home,mailed,pointer):
    qa.movie(p,'blade')
    p.locator('.stereo').press('ArrowRight')
    qa.movie(p,'silk')
    start(p,home,mailed)
    expect(p.locator('[data-hang-reel]')).to_be_hidden()
    p.keyboard.press('g')
    developed(p)
    expect(p.locator('[data-hang-reel]')).to_be_visible()
    expect(p.locator('[data-source-post]')).to_be_hidden()
    cut=len(p.requests)
    p.keyboard.press('p')
    qa.apartment(p)
    t0=qa.movie(p,'silk')
    wall_motion(p)
    assert qa.movie(p,'silk')[0]>t0[0]
    assert p.locator('video').count()==1
    assert not any('gif-worker' in s or 'blade.mp4' in s for s in p.requests[cut:])
    link=p.evaluate('libraryCheck.roomLink()')
    assert 'play='+qa.SILK in link and 'wall='+qa.BLADE+'&still=blade-407&loop=1' in link
    # A shared room from the title is different from the postcard address.
    p.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,
        value:{writeText:async text=>window.roomCopy=text}})""")
    p.locator('[data-explore]').click()
    expect(p.locator('.room-map')).to_contain_text('放大后按住拨动图')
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
    wall_motion(p,'.wall-detail')
    picture=p.locator('.portrait-wall > a')
    picture.press('ArrowLeft')
    expect(p.locator('[data-inspect] .wall-lens')).to_be_visible()
    p.keyboard.press('Escape')
    qa.ready(p,'poster')
    assert p.evaluate('libraryCheck.roomLink()')==link
    toggle=p.locator('[data-wall-motion]')
    toggle.press('Enter')
    expect(toggle).to_be_focused()
    expect(toggle).to_have_text('让画动起来')
    expect(p.locator('.wall-reel,.wall-detail')).to_have_count(0)
    assert 'loop=' not in p.evaluate('libraryCheck.roomLink()')
    toggle.press('Enter')
    wall_motion(p,'.wall-detail')
    expect(toggle).to_be_focused()
    qa.close(p)
    before=len(p.requests)
    p.locator('[data-pause-scene]').click()
    expect(p.locator('.framed')).to_have_attribute('data-reel','paused')
    expect(p.locator('.wall-reel')).to_have_count(0)
    p.locator('[data-pause-scene]').click()
    wall_motion(p)
    assert not any(s.endswith('/blade.mp4') for s in p.requests[before:])
    p.reload(wait_until='domcontentloaded')
    wall_motion(p)
    qa.movie(p,'silk')
    pointer(p,'.framed','.stereo')
    v=qa.movie(p,'blade')[0]
    assert 13.55<=v<15.8,v
    wall_motion(p)
    p.locator('.framed').click()
    p.locator('[data-follow]').click()
    qa.apartment(p)
    expect(p.locator('.wall-reel,.wall-detail,.framed[data-reel]')).to_have_count(0)
    qa.log('PASS G/P hang, independent TV, enlargement, key scrub, frame lock, pause, reload and drag from 407',v)


def wall_pad(p,qa,home,mailed):
    start(p,home,mailed)
    press=gamepad(p)
    press(11)
    developed(p)
    press(12)
    qa.apartment(p)
    wall_motion(p)
    p.evaluate("location.hash='#poster'")
    qa.ready(p,'poster')
    p.wait_for_selector('.wall-detail')
    press(14)
    expect(p.locator('.portrait-wall [data-inspect]')).to_be_visible()
    press(6)
    expect(p.locator('[data-wall-motion]')).to_have_text('让画动起来')
    expect(p.locator('.wall-detail,.wall-lens')).to_have_count(0)
    press(6)
    wall_motion(p,'.wall-detail')
    press(1)
    qa.apartment(p)
    wall_motion(p)
    qa.log('PASS R3, up to hang, left to scrub, LT still/loop, B keeps the moving picture')


def wall_touch(p,qa,home,mailed):
    for w,h in [(390,844),(320,568),(568,320)]:
        p.set_viewport_size({'width':w,'height':h})
        start(p,home,mailed)
        p.locator(OPEN).tap()
        developed(p)
        p.locator('[data-hang-reel]').tap()
        qa.apartment(p)
        wall_motion(p)
        p.locator('.framed').tap()
        qa.ready(p,'poster')
        wall_motion(p,'.wall-detail')
        r=p.locator('.wall-detail').bounding_box()
        c=p.context.new_cdp_session(p)
        try:
            for i in range(14):
                finger=dict(x=r['x']+r['width']*(.16+.055*i),y=r['y']+.45*r['height'],id=3)
                c.send('Input.dispatchTouchEvent',dict(type='touchMove' if i else 'touchStart',touchPoints=[finger]))
            expect(p.locator('[data-inspect] .wall-lens')).to_have_text('第 419 帧')
            c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        finally:c.detach()
        wall_motion(p,'.wall-detail')
        assert p.url.endswith('#poster') and 'blade-407&loop=1' in p.evaluate('libraryCheck.roomLink()')
        p.locator('.portrait-wall > a').tap()
        qa.ready(p,'tv')
        assert p.url.endswith('#tv='+START)
        assert 13.55<=qa.movie(p,'blade')[0]<15.8
        qa.close(p)
        wall_motion(p)
        qa.log('PASS touch hang, hold, scrub, release and tap original frame',w,h)
