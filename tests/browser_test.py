import pathlib
from playwright.sync_api import sync_playwright
url = (pathlib.Path(__file__).resolve().parent.parent / 'demo' / 'index.html').as_uri()
with sync_playwright() as pw:
    b = pw.chromium.launch()
    page = b.new_page(viewport={'width': 1000, 'height': 700})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + '?fx=off')
    for name in ['snow', 'rain', 'confetti', 'balloons', 'fireworks', 'leaves', 'fireflies', 'embers', 'bubbles', 'meteors']:
        page.click('#' + name)
        page.wait_for_timeout(2500)
        page.wait_for_function('overlay.stats().particles > 0')
        s = page.evaluate('overlay.stats()')
        painted = page.evaluate("(()=>{const c=document.querySelector('canvas');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4==3&&v>0)})()")
        assert s['rAF'] and s['particles'] > 0 and painted, (name, s, painted)
        page.click('#probe'); page.fill('input', name)
        page.screenshot(path=f'/tmp/{name}.png')
        print('ok', name, s['particles'])
    assert page.inner_text('#count') == '10'
    page.click('#off'); assert page.evaluate('overlay.stats().rAF') is False
    page.evaluate('overlay.destroy()'); assert page.locator('canvas').count() == 0
    r = b.new_page(reduced_motion='reduce'); r.goto(url + '?fx=snow')
    assert r.locator('canvas').count() == 0
    c = b.new_context(timezone_id='Asia/Colombo'); q = c.new_page(); q.on('pageerror', lambda e: errors.append(str(e)))
    q.clock.install(time='2026-12-31T12:29:00Z'); q.goto(url)
    assert q.evaluate('overlay.stats().active') is None
    q.clock.run_for(130000)
    assert q.evaluate('overlay.stats().active') == 'fireworks'
    q.evaluate('overlay.optOut()'); q.reload()
    assert q.evaluate('overlay.stats().active') is None
    for w, h in [(360, 740), (844, 390), (768, 1024), (1920, 1080)]:
        v = b.new_page(viewport={'width': w, 'height': h}); v.on('pageerror', lambda e: errors.append(str(e)))
        v.goto(url + '?fx=balloons'); v.wait_for_timeout(800)
        assert v.evaluate("document.querySelector('canvas').width") == w
        assert v.evaluate('document.documentElement.scrollWidth') <= w
        v.screenshot(path=f'/tmp/size_{w}.png'); v.set_viewport_size({'width': h, 'height': w}); v.wait_for_timeout(400)
        assert v.evaluate("document.querySelector('canvas').width") == h
        print('ok size', w, h)
    def fresh(**kw):
        g = b.new_context(**kw).new_page(); g.on('pageerror', lambda e: errors.append(str(e))); return g
    head = pathlib.Path('/tmp/head.html')
    src = (pathlib.Path(__file__).resolve().parent.parent / 'src' / 'overlay.js').as_uri()
    head.write_text(f'<html><head><script src="{src}"></script><script>var o=createCelebrationOverlay({{schedule:[{{effect:"snow",from:"01-01",to:"12-31"}}]}});o.start()</script></head><body></body></html>')
    g = fresh(); g.goto(head.as_uri()); g.wait_for_function('o.stats().rAF'); print('ok head load')
    g = fresh(); g.goto(url + '?fx=off')
    g.evaluate("window.d=createCelebrationOverlay({duration:1000}); d.set('snow')")
    g.wait_for_function('!d.stats().rAF && d.stats().particles===0', timeout=8000); print('ok duration')
    g = fresh(); g.goto(url + '?fx=snow')
    g.emulate_media(reduced_motion='reduce'); g.wait_for_function('!overlay.stats().rAF')
    g.emulate_media(reduced_motion='no-preference'); g.wait_for_function('overlay.stats().rAF'); print('ok motion change')
    g.evaluate("(function slow(){const e=performance.now()+40;while(performance.now()<e);requestAnimationFrame(slow)})()")
    g.wait_for_function('overlay.stats().quality < 1', timeout=8000); print('ok adaptive')
    g = fresh(); g.goto(url)
    g.click('text=Turn off effects'); assert g.evaluate('overlay.stats().active') is None
    g.reload(); g.click('text=Turn on effects'); assert g.inner_text('[data-overlay=toggle]') == 'Turn off effects'; print('ok toggle')
    assert not errors, errors
    print('ALL BROWSER TESTS PASSED')
    b.close()
