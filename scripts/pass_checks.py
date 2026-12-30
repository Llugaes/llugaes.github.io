"""From the title or a physical button to a printable screening pass."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import expect

PASS = '.bay-pass[open]'
STAMP = '[data-stamp-pass]'


def ready(p,side='front'):
    expect(p.locator(PASS)).to_have_attribute('data-side',side,timeout=20000)
    p.wait_for_function("document.querySelector('.bay-pass').getAnimations({subtree:true}).length===0")


def check(p,qa,touch=False):
    qa.movie(p,'blade')
    assert not any('/pass-print.js' in u for u in p.requests)
    if not touch:
        p.keyboard.down('v')
        p.wait_for_selector('.vista[data-grip]')
        p.keyboard.press('i')
        expect(p.locator(PASS)).to_have_count(0)
        p.keyboard.press('Escape')
        p.keyboard.up('v')
        p.wait_for_selector('.vista[data-grip]',state='detached')
    action = 'tap' if touch else 'click'
    entry = p.locator('[data-explore]')
    address = p.url
    getattr(entry,action)()
    getattr(p.locator('[data-pass]'),action)()
    ready(p)
    expect(p.locator('.room-map')).to_be_hidden()
    expect(p.locator('.pass-list')).to_contain_text('影之刃零')
    assert p.url==address
    p.evaluate("""()=>{window.passPixels=()=>{
        const panel=document.querySelector('.pass-print canvas')
        const ctx=panel.getContext('2d')
        const pixels=(x,y,w,h)=>ctx.getImageData(x,y,w,h).data.join()
        return [pixels(535,167,80,70),pixels(740,1200,80,70)]
    };window.beforeStamp=passPixels()}""")
    stamp=p.locator(STAMP)
    if touch:
        r=stamp.bounding_box()
        p.touchscreen.tap(r['x']+r['width']*.8,r['y']+r['height']*.3)
    else:
        save=p.locator('[data-save-pass]')
        save.press('ArrowLeft')
        expect(save).to_be_focused()
        assert p.evaluate("passPixels()[0]===beforeStamp[0]")
        stamp.press('ArrowRight')
        stamp.press('Enter')
    p.wait_for_function("passPixels()[0]!==beforeStamp[0]")
    assert p.evaluate("passPixels()[1]===beforeStamp[1]")
    getattr(p.locator('[data-zoom-pass]'),action)()
    ready(p,'back')
    expect(p.locator('.pass-reverse canvas')).to_be_visible()
    if not touch:
        with TemporaryDirectory() as tmp:
            with p.expect_download() as event:
                p.locator('[data-save-pass]').click()
            file=Path(tmp)/'printed.png'
            event.value.save_as(file)
            raw=file.read_bytes()
            assert raw[:8]==b'\x89PNG\r\n\x1a\n'
            assert [int.from_bytes(raw[i:i+4],'big') for i in (16,20)]==[1200,1560]
        p.keyboard.press('Escape')
    else:
        p.locator('[data-close-pass]').tap()
    expect(p.locator(PASS)).to_have_count(0)
    expect(entry).to_be_focused()
    qa.apartment(p)
    qa.movie(p,'blade')
    assert p.url==address
    qa.log('PASS printed ticket, moving paw, untouched QR, reverse and return',touch)


def check_pad(p,qa):
    qa.movie(p,'blade')
    p.evaluate("""()=>{
        const pad=window.passPad={index:0,connected:true,mapping:'standard',axes:[0,0],
            buttons:Array.from({length:16},()=>({pressed:false})),reads:0}
        Object.defineProperty(navigator,'getGamepads',{value:()=>{pad.reads++;return [pad]}})
        window.dispatchEvent(new Event('gamepadconnected'))
    }""")
    def press(key):
        for down in (True,False):
            n=p.evaluate("([i,v])=>{passPad.buttons[i].pressed=v;return passPad.reads}",[key,down])
            p.wait_for_function("n=>passPad.reads>n",arg=n)
    press(9)
    expect(p.locator('.stereo')).to_have_attribute('data-pointed','')
    expect(p.locator('.controller-hint')).to_contain_text('放映票')
    press(10)
    ready(p)
    expect(p.locator('[data-pass-note]')).to_contain_text('Y 盖章')
    press(0)
    ready(p,'back')
    expect(p.locator('[data-pass-note]')).to_contain_text('A 翻回')
    press(5)
    press(11)
    press(8)
    assert not p.locator('[data-shelf-out], .loft-rooms-panel[open]').count()
    assert p.evaluate("document.querySelector('#tv-video').playbackRate===1")
    press(0)
    ready(p)
    press(15)
    expect(p.locator(STAMP)).to_be_focused()
    press(3)
    p.evaluate("()=>{passPad.buttons[1].pressed=passPad.buttons[15].pressed=true}")
    expect(p.locator(PASS)).to_have_count(0)
    p.wait_for_timeout(610)
    expect(p.locator('.stereo')).to_have_attribute('data-pointed','')
    p.evaluate("()=>{passPad.buttons[1].pressed=passPad.buttons[15].pressed=false}")
    press(10)
    ready(p)
    p.keyboard.press('Tab')
    expect(p.locator('[data-pass-note]')).to_contain_text('点画面盖爪印')
    p.keyboard.press('Escape')
    expect(p.locator(PASS)).to_have_count(0)
    qa.apartment(p)
    qa.movie(p,'blade')
    qa.log('PASS L3, open, A to turn, Y to stamp, B to return, no change behind the pass')
