"""Exercise the homepage, the real journal embed and TV in an isolated browser.
Usage: python scripts/check-loft.py https://llugaes.github.io/
Pass --tune-all to request each of the video-only Steam playlists as well.
"""
import argparse
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

BLADE = 'steam-4115450'
SILK = 'steam-1030300'
SORA = 'steam-4225980'
BOOK = 'steam-3259780'
SWITCH = 'switch-0100ff500e34a000'
DIALOG = '.loft-rooms-panel'
ROOM = '.panorama'
FILM = '#tv-video'


def log(*args):
    print(*args, flush=True)


def ready(page, kind):
    expect(page.locator(DIALOG + '[open]')).to_have_attribute('data-inside', kind, timeout=14000)


def apartment(page):
    expect(page.locator('dialog[open]')).to_have_count(0)
    assert page.evaluate('location.hash==="" && !scrollY && !document.body.scrollTop && document.documentElement.scrollHeight===innerHeight && document.body.scrollHeight===innerHeight')
    assert page.locator('body > main > .wrap:visible, body > .foot:visible').count() == 0
    page.wait_for_function("!document.querySelector('.panorama').getAnimations().length")


def movie(page, key=None):
    page.wait_for_function("""name=>{
      const v=document.querySelector('#tv-video')
      return v && v.readyState>=2 && v.videoWidth && v.currentTime>0 && !v.paused && v.muted && v.playsInline &&
        (!name || v.currentSrc.endsWith(name+'.mp4'))
    }""",arg=key,timeout=22000)
    old = page.eval_on_selector(FILM, 'v=>[v.currentTime,v.getVideoPlaybackQuality().totalVideoFrames]')
    if old[1] == 0 and page.context.browser.browser_type.name == 'webkit' and key:
        # Windows WebKit returns zero for both frame counters. For readable
        # recordings compare actual decoded pixels over time instead.
        page.wait_for_function("""async old=>{
          const v=document.querySelector('#tv-video'), c=document.createElement('canvas')
          c.width=64; c.height=36
          const ctx=c.getContext('2d',{willReadFrequently:true})
          const pixels=()=>{ctx.drawImage(v,0,0,64,36);return ctx.getImageData(0,0,64,36).data}
          const a=pixels()
          await new Promise(r=>setTimeout(r,155))
          return v.currentTime>old[0] && pixels().some((n,i)=>Math.abs(n-a[i])>10)
        }""",arg=old,timeout=7000)
        return old
    page.wait_for_function("""old=>{
      const v=document.querySelector('#tv-video')
      return v.currentTime>old[0] && v.getVideoPlaybackQuality().totalVideoFrames>old[1]
    }""",arg=old,timeout=7000)
    return old


def coupled(page, game):
    expect(page.locator(ROOM)).to_have_attribute('data-showing',game)
    expect(page.locator('.floor-case')).to_have_attribute('href','#box='+game)
    if game != SORA:
        expect(page.locator('.framed img')).to_have_attribute('src',re.compile('/'+game+r'\.webp$'))
        assert game in page.locator('.rug-model').get_attribute('style')


def open_box(page, game):
    ready(page,'box')
    iframe = page.locator('.case-frame')
    expect(iframe).to_have_attribute('src', './game-journal/?embed=loft#game='+game+'&inspect=open')
    expect(page.locator(DIALOG)).to_have_attribute('data-arrival','ready', timeout=19500)
    frame = page.frame_locator('.case-frame')
    expect(frame.locator('.bench')).to_have_attribute('data-holding','open')
    expect(frame.locator('.bench-stage')).to_have_attribute('data-settled','true',timeout=10000)
    assert frame.locator('.mast').count() == 0
    return frame


def close(page):
    page.locator('.loft-panel-close').click()
    apartment(page)


def take_image(page, dest, name):
    if not dest:
        return
    page.wait_for_timeout(660)
    page.screenshot(path=dest / (name + '.png'))


def visit(browser, home, width, height, reduced='no-preference', touch=False, suffix='?motion=on&play='+BLADE, muted=False):
    p = browser.new_page(viewport=dict(width=width,height=height),locale='zh-CN',has_touch=touch,reduced_motion=reduced)
    if muted:
        p.add_init_script("""if (window===top && localStorage.getItem('loft-sound')===null) localStorage.setItem('loft-sound','off')""")
    p.set_default_timeout(13000)
    p.errors = []
    p.requests = []
    p.on('pageerror',lambda error:p.errors.append(str(error)))
    p.on('request',lambda req:p.requests.append(req.url))
    p.on('response',lambda r:p.errors.append(str(r.status)+' '+r.url) if r.status>=400 and urlsplit(r.url).hostname == urlsplit(home).hostname else None)
    p.goto(home+suffix,wait_until='domcontentloaded',timeout=48000)
    p.wait_for_selector('html[data-apartment] .lounger[data-pose]',timeout=25000)
    p.evaluate('document.fonts.ready')
    return p


def track(page):
    assert not page.errors,page.errors
    tracks = [urlsplit(url).path for url in page.requests if '.m3u8' in url]
    assert all(re.search(r'_\d+_video\.m3u8$',path) for path in tracks),tracks
    return tracks


def room(page,dest=None):
    apartment(page)
    coupled(page,BLADE)
    assert 'play=' not in page.url and 'motion=' not in page.url
    movie(page,'blade')
    page.wait_for_function("""()=>document.querySelector('#reflection rect').style.fill.startsWith('rgb')""")
    page.wait_for_function("""()=>document.querySelector('.screen-light').style.color.startsWith('rgb')""")
    page.wait_for_function("""()=>document.querySelector('.lounger').dataset.pose==='burst'""")
    take_image(page,dest,'room-blade')
    page.mouse.wheel(0,670)
    apartment(page)
    page.locator('[data-pet]').click()
    page.locator('.lounger[data-pose=purr]').wait_for()
    page.locator('[data-pad]').click()
    page.locator('.lounger[data-pose=burst]').wait_for()
    page.locator('[data-lamp]').click()
    page.wait_for_function("!!document.querySelector('.night').style.maskImage")
    page.locator('[data-switch-light]').click()
    page.wait_for_function("!document.querySelector('.night').style.maskImage && getComputedStyle(document.querySelector('.night')).opacity==='0'")
    page.locator('[data-switch-light]').click()
    page.wait_for_function("!document.querySelector('.night').style.maskImage && getComputedStyle(document.querySelector('.night')).opacity==='1'")
    take_image(page,dest,'room-night')
    log('PASS room, linked recording, paws, glasses and reversible daylight')
    page.locator('.stereo').hover()
    page.locator('[data-channel-step="1"]').click()
    movie(page,'silk')
    coupled(page,SILK)
    page.locator('.stereo').hover()
    page.mouse.wheel(0,-112)
    movie(page,'blade')
    coupled(page,BLADE)
    page.locator('.stereo').click()
    ready(page,'tv')
    assert page.locator('#tv-video').count()==1
    movie(page,'blade')
    page.locator('[data-tv-play]').click()
    page.wait_for_function("document.querySelector('#tv-video').paused")
    paused=page.eval_on_selector(FILM, 'el=>el.currentTime')
    page.locator('.show-links [href="#poster"]').click()
    ready(page,'poster')
    page.locator('.loft-panel-backstep').click()
    ready(page,'tv')
    page.wait_for_timeout(450)
    assert page.eval_on_selector(FILM, 'el=>el.paused') and abs(page.eval_on_selector(FILM,'el=>el.currentTime')-paused)<.15
    page.locator('[data-cycle]').click()
    expect(page.locator('[data-cycle]')).to_have_text('单片循环')
    page.locator('[data-tv-play]').click()
    for index,key in enumerate(['blade','silk','sora','sword','duel'],1):
        page.locator('[data-film="'+str(index)+'"]').click()
        movie(page,key)
        assert page.locator('.reel-slot button[aria-pressed=true]').count()==1
        assert '我的实录' in page.locator('.credits small').inner_text()
    page.locator('[data-film="1"]').click()
    movie(page,'blade')
    page.locator('[data-tv-time]').fill('16.5')
    page.wait_for_function("document.querySelector('#tv-video').currentTime>=16.5")
    take_image(page,dest,'screening')
    page.keyboard.press('Escape')
    apartment(page)
    assert movie(page,'blade')[0]>=16.5
    log('PASS dial, wheel, five personal recordings, pause, seek and return to same playhead')
    page.locator('.painted-rack a[href="#shelf='+BLADE+'"]').click()
    ready(page,'shelf')
    expect(page.locator('.locator')).to_have_text(re.compile(r'\b[4-9]\d\d 盒'))
    expect(page.locator('.pull-out h3')).to_have_text('影之刃零')
    assert '59 小时' in page.locator('.book-name small').inner_text()
    take_image(page,dest,'cabinet')
    page.locator('.search-spine input').fill('丝之歌')
    page.locator('.case-preview').press('Enter')
    f=open_box(page,SILK)
    f.locator('.bench-stage').press('Escape')
    ready(page,'shelf')
    expect(page.locator('.case-preview')).to_be_focused()
    expect(page.locator('.search-spine input')).to_have_value('丝之歌')
    expect(page.locator('.pull-out h3')).to_contain_text('丝之歌')
    page.locator('.search-spine input').fill('影之刃零')
    expect(page.locator('.pull-out h3')).to_have_text('影之刃零')
    page.locator('.case-preview').click()
    f=open_box(page,BLADE)
    take_image(page,dest,'case')
    f.get_by_role('button',name='合上盒子').click()
    expect(f.locator('.bench')).to_have_attribute('data-holding','box')
    f.get_by_role('button',name='打开盒子').click()
    expect(f.locator('.bench')).to_have_attribute('data-holding','open')
    f.get_by_role('button',name='取出光盘').click()
    expect(f.locator('.bench')).to_have_attribute('data-holding','media')
    f.get_by_role('button',name='看看盘底').click()
    f.get_by_role('button',name='放进主机').click()
    apartment(page)
    movie(page,'blade')
    page.locator('.floor-case').click()
    f=open_box(page,BLADE)
    f.locator('.bench-stage').press('Escape')
    apartment(page)
    page.locator('.floor-case').drag_to(page.locator('[data-pad]'))
    f=open_box(page,BLADE)
    f.get_by_role('button',name='放回游戏柜').click()
    apartment(page)
    log('PASS actual spine, 3D lid, disc, insert, floor case and controller drop')
    page.locator('.console-slot').click()
    ready(page,'shelf')
    expect(page.locator('.search-spine input')).to_have_value('影之刃零')
    page.locator('.search-spine input').fill('')
    page.locator('[data-filter=films]').click()
    count=page.locator('.locator').inner_text()
    count_films = page.evaluate("async () => (await import('./loft/programs.js?v=15')).byId.size")
    assert count_films >= 457 and str(count_films)+' 盒' in count,count
    page.locator('[data-filter=""]').click()
    page.locator('.search-spine input').fill('!没有这个游戏!')
    expect(page.locator('.empty-shelf')).to_be_visible()
    page.locator('[data-reset]').click()
    page.locator('.shelf-tools select').select_option('Nintendo')
    page.locator('.search-spine input').fill(SWITCH)
    page.locator('.case-preview').click()
    f=open_box(page,SWITCH)
    f.get_by_role('button',name='取出卡带').click()
    expect(f.locator('.bench')).to_have_attribute('data-holding','media')
    f.get_by_role('button',name='放进主机').click()
    apartment(page)
    coupled(page,SWITCH)
    movie(page)
    assert page.eval_on_selector(FILM,'v=>v.currentSrc').endswith('/switch/aubqa/assets/video/top/movie01.mp4')
    page.locator('.stereo').click()
    ready(page,'tv')
    expect(page.locator('.credits small')).to_contain_text('原 Switch 版')
    close(page)
    page.locator('.collection').click()
    ready(page,'shelf')
    page.locator('.search-spine input').fill('switch-0100770008dd8000')
    page.locator('[data-take="switch-0100770008dd8000"]').click()
    apartment(page)
    coupled(page,'switch-0100770008dd8000')
    page.locator('[data-program=album]').wait_for()
    page.locator('.stereo').click()
    ready(page,'tv')
    assert page.locator('.still-program').evaluate('i=>i.decode().then(()=>i.naturalWidth>0)')
    page.locator('[data-film="2"]').click()
    movie(page,'silk')
    page.locator('.show-links a[href^="#box"]').click()
    f=open_box(page,SILK)
    f.get_by_role('button',name='抽出夹页').click()
    f.get_by_role('link',name='看这张截图').click()
    ready(page,'frames')
    expect(page.locator('.print-face img')).to_have_attribute('alt',re.compile('丝之歌'))
    page.locator('.print-card').click()
    page.locator('.print-card.reverse').wait_for()
    take_image(page,dest,'reverse')
    page.locator('.print-card').click()
    take_image(page,dest,'print')
    photo=page.locator('.print-face img').get_attribute('src')
    page.locator('[data-photo-id]').click()
    apartment(page)
    expect(page.locator('.framed.landscape-print img')).to_have_attribute('src',photo)
    take_image(page,dest,'on-wall')
    page.locator('.framed').click()
    ready(page,'poster')
    expect(page.locator('.portrait-wall img')).to_have_attribute('src',photo)
    page.get_by_role('button',name='换回封面').click()
    apartment(page)
    coupled(page,SILK)
    page.locator('.framed').click()
    ready(page,'poster')
    page.get_by_role('button',name='跟随电视').click()
    apartment(page)
    coupled(page,SILK)
    log('PASS Switch filter, cartridge, still artwork, booklet, photo reverse, hanging and restoring print')
    page.locator('.tea').click()
    ready(page,'written')
    page.locator('.contents input').fill('最终幻想：共鸣')
    page.locator('.contents nav button').first.click()
    expect(page.locator('.handwritten h3')).to_have_text(re.compile('共鸣'))
    assert page.locator('.handwritten .plate img').count()==10
    assert not page.locator('.spoiler[open]').count()
    take_image(page,dest,'journal')
    page.locator('.spoiler summary').click()
    page.locator('.spoiler[open]').wait_for()
    assert page.locator('.handwritten .plate img').evaluate_all("imgs=>Promise.all(imgs.map(i=>i.decode())).then(()=>imgs.every(i=>i.naturalWidth>0))")
    top=page.locator('.handwritten').evaluate('el=>el.scrollTop')
    assert top>1000,top
    page.locator('.leaf footer a[href^="#box"]').click()
    f=open_box(page,BOOK)
    f.get_by_role('button',name='放回游戏柜').click()
    ready(page,'written')
    assert page.locator('.spoiler[open]').count()==1
    newtop=page.locator('.handwritten').evaluate('el=>el.scrollTop')
    assert abs(top-newtop)<6,(top,newtop)
    close(page)
    page.locator('.line-stop').click()
    page.locator('.ticket[open]').wait_for()
    stop=page.locator('.ticket h2').inner_text()
    page.locator('.ticket footer button').click()
    assert page.locator('.ticket h2').inner_text()!=stop
    title=page.locator('.ticket h2').inner_text()
    page.locator('.ticket footer a').click()
    ready(page,'written')
    expect(page.locator('.handwritten h3')).to_have_text(title)
    close(page)
    log('PASS ten review images, spoiler initially closed, back to reading position and train ticket')
    page.locator('.stack').click()
    ready(page,'playing')
    for href in page.locator('.now-game:not([href*="#game="])').evaluate_all('nodes=>nodes.map(n=>n.href)'):
        assert re.fullmatch(r'https://store\.steampowered\.com/app/\d+/', href) or href=='https://github.com/Llugaes/Llugaes/blob/main/docs/ACTIVITY.md', href
    recent=page.locator('.now-game[href*="#game="]').first
    game=recent.get_attribute('data-key')
    recent.click()
    f=open_box(page,game)
    f.get_by_role('button',name='放回游戏柜').click()
    ready(page,'playing')
    close(page)
    page.locator('.today').click()
    ready(page,'calendar')
    page.locator('#calendar button').click()
    expect(page.locator('dialog #copied')).to_have_text(re.compile('已复制|已选中'))
    page.locator('.desk-pad a[href="#about"]').click()
    ready(page,'about')
    assert page.locator('#calendar').count()==1 and page.locator('.calendar-day').count()==0
    page.locator('button[data-copy="蛋白的游戏快乐屋"]').click()
    expect(page.locator('dialog #copied')).to_have_text(re.compile('蛋白的游戏快乐屋|已选中'))
    close(page)
    page.reload(wait_until='domcontentloaded')
    movie(page,'silk')
    coupled(page,SILK)
    log('PASS recent activity, calendar and WeChat copy actions, remembered selection',len(track(page)),'video playlists')


def all_channels(page):
    page.locator('.stereo').click()
    ready(page,'tv')
    buttons = page.locator('.reel-slot button')
    assert buttons.count()==21
    for i in range(21):
        button = buttons.nth(i)
        button.click()
        expect(button).to_have_attribute('aria-pressed','true')
        head = movie(page)
        width, height = page.eval_on_selector(FILM,'v=>[v.videoWidth,v.videoHeight]')
        assert width>0 and height>0
        show = page.evaluate("""async i => (await import('./loft/programs.js?v=15')).featured[i]""",i)
        src = show.get('hlsURL')
        if src:
            assert src in page.requests, (i,src,track(page))
        else:
            src = show['src'][1:]
            assert page.eval_on_selector(FILM,'v=>v.currentSrc').endswith(src)
        log('PLAY', i+1,button.get_attribute('aria-label'),width,height,round(head[0],2),src)
        if i==6:
            assert page.url.endswith('#tv='+SILK+'-pv'),page.url
            page.locator('.show-links a[href="#poster"]').click()
            ready(page,'poster')
            page.locator('.loft-panel-backstep').click()
            ready(page,'tv')
            expect(page.locator('[data-film="6"]')).to_have_attribute('aria-pressed','true')
            movie(page)
    assert len(set(track(page)))==16, track(page)
    page.locator('[data-film="1"]').click()
    movie(page,'blade')
    if page.locator('[data-cycle]').get_attribute('aria-pressed')!='true':
        page.locator('[data-cycle]').click()
    page.eval_on_selector(FILM, 'el=>el.currentTime=el.duration-.4')
    movie(page,'silk')
    coupled(page,SILK)
    log('PASS only video playlists requested, all titles and automatic advance')


def phone(page,dest=None):
    apartment(page)
    movie(page,'blade')
    page.locator('.collection').tap()
    ready(page,'shelf')
    expect(page.locator('.locator')).to_contain_text(re.compile('[4-9][0-9]{2} 盒'))
    page.locator('.search-spine input').fill('丝之歌')
    expect(page.locator('[data-take="'+SILK+'"]')).to_be_visible()
    page.locator('.pull-out [data-take]').tap()
    apartment(page)
    movie(page,'silk')
    page.locator('.stereo').tap()
    ready(page,'tv')
    page.locator('[data-film="1"]').tap()
    movie(page,'blade')
    take_image(page,dest,'phone-tv')
    close(page)
    page.locator('.tea').tap()
    ready(page,'written')
    page.locator('.jump-to-list').tap()
    page.locator('.contents input').fill('Zz无匹配游历zZ')
    expect(page.locator('.contents [role=status]')).to_be_visible()
    page.locator('.back-to-page').tap()
    expect(page.locator('.handwritten h3')).to_be_visible()
    page.locator('.jump-to-list').tap()
    page.locator('.contents input').fill('最终幻想：共鸣')
    page.locator('.contents nav button').first.tap()
    expect(page.locator('.handwritten h3')).to_contain_text('共鸣')
    assert not page.locator('.spoiler[open]').count()
    close(page)
    page.locator('.floor-case').tap()
    f=open_box(page,BLADE)
    f.get_by_role('button',name='取出光盘').tap()
    f.get_by_role('button',name='放进主机').tap()
    apartment(page)
    track(page)
    log('PASS touch from room, second title, TV, book and 3D disc',page.viewport_size)


def go(browser,home,dest=None,tune=False):
    for width,height,action in [(1440,900,room),(390,844,phone),(320,568,phone)]:
        page=visit(browser,home,width,height,touch=action==phone)
        try:
            action(page,dest)
        except Exception:
            log('FAILED',page.url,page.errors,page.evaluate("document.querySelector('.loft-rooms-panel')?.dataset.inside"))
            take_image(page,dest,'failed')
            raise
        finally:
            page.close()
    if tune:
        page=visit(browser,home,1440,900)
        try:
            all_channels(page)
        finally:
            page.close()


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('base')
    cli.add_argument('--tune-all',action='store_true')
    cli.add_argument('--interact',action='store_true',help='Also test drag, touch, ambient audio and CDN fallback')
    cli.add_argument('--evidence',type=Path)
    cfg=cli.parse_args()
    if cfg.evidence:cfg.evidence.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        try:
            base=cfg.base.rstrip('/')+'/'
            go(browser,base,cfg.evidence,cfg.tune_all)
            if cfg.interact:
                import sys
                from loft_interactions import exercise
                exercise(sys.modules[__name__],browser,base,cfg.evidence)
        finally:browser.close()
