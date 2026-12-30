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


def controller(p,qa,home,mailed):
    start(p,home,mailed)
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
