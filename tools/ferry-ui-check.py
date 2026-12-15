"""Serve a production build locally; mock all external data. Pass dist path, optional --baseline."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect

class Handler(SimpleHTTPRequestHandler):
    def guess_type(self, path):
        if path.endswith('.mp3'): return 'audio/mpeg'
        if path.endswith(('.js','.mjs')): return 'text/javascript'
        return super().guess_type(path)
    def do_GET(self):
        if urlsplit(self.path).path == '/api/ferry-schedule':
            self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers()
            self.wfile.write(b'{"api":"network-not-app-shell"}'); return
        if not Path(urlsplit(self.path).path).suffix:
            self.path = '/index.html'
        try: super().do_GET()
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError): pass
    def log_message(self, *args): pass

def contrast(fg, bg):
    import re
    def luminance(value):
        rgb = [float(v)/255 for v in re.findall(r'[\d.]+',value)[:3]]
        channels = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb]
        return sum(v*w for v,w in zip(channels,[.2126,.7152,.0722]))
    a,b=sorted([luminance(fg),luminance(bg)])
    return (b+.05)/(a+.05)

site=Path(sys.argv[1]).resolve()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    browser=pw.chromium.launch(channel='chrome')
    context=browser.new_context(service_workers='block')
    context.add_init_script("localStorage.setItem('qngo:language:v1','en')")
    scenario={'kind':'http','code':503}
    def intercept(route):
        url=urlsplit(route.request.url)
        if url.hostname != '127.0.0.1': return route.abort()
        if url.path != '/api/ferry-schedule': return route.continue_()
        day=parse_qs(url.query)['day'][0]
        kind=scenario['kind']
        if kind=='http': return route.fulfill(status=scenario['code'],body='server failure')
        if kind=='html': return route.fulfill(content_type='text/html',body='<html>SPA shell</html>')
        if kind=='network': return route.abort()
        if kind=='timeout': return
        trip=dict(departureTime='10:00',arrivalTime='10:45',vesselName='Verified vessel',ticketPrice='180.000đ',status='Chưa công bố')
        trips=[] if kind=='empty' else [trip]
        data=dict(day=day,sourceType='live-port',sourceName='Test port',updatedAt=day+'T01:00:00Z',routes=[dict(direction='saky-lyson',state='verified',trips=trips,checkedAt=day+'T01:00:00Z')])
        if kind=='invalid': data['routes'][0]['trips']=None
        if kind=='stale': data['day']='2001-01-01'
        if kind=='unavailable': data['routes'][0].update(state='unavailable',trips=[])
        if kind=='standard': data.update(sourceType='standard',schedules=[])
        return route.fulfill(json=data)
    context.route('**/*',intercept)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base,wait_until='domcontentloaded')
    board=page.locator('.port-board');expect(board).to_be_visible()
    page.wait_for_timeout(800)
    title=board.locator('#ferry-title')
    fg=title.evaluate('e=>getComputedStyle(e).color')
    bg=board.locator('header').evaluate('e=>getComputedStyle(e).backgroundColor')
    ratio=contrast(fg,bg)
    print('Title contrast:',round(ratio,2),'colors:',fg,bg)
    if '--baseline' in sys.argv:
        print('Baseline tickets:',board.locator('.port-ticket').count(),'status:',board.get_by_role('status').inner_text())
        assert board.locator('.port-ticket').count()==0 and ratio<3
        print('REPRODUCED empty HTTP-error board and dark-on-dark title')
    else:
        assert ratio>=4.5,ratio
        expect(board.locator('.port-reference')).to_have_count(11)
        expect(board).to_contain_text('HTTP 503')
        expect(board).to_contain_text('Reference only')
        expect(board).not_to_contain_text('Updated at')
        retry=board.get_by_role('button',name='Retry',exact=True)
        for kind,code in [('http',404),('html',200),('invalid',200),('stale',200),('network',200)]:
            scenario.update(kind=kind,code=code);retry.click();expect(retry).to_be_enabled()
            expect(board.locator('.port-reference')).to_have_count(11)
            if kind=='http': expect(board).to_contain_text('HTTP 404')
            elif kind in ['invalid','stale']: expect(board).to_contain_text('invalid or outdated')
            elif kind=='html': expect(board).to_contain_text('not JSON')
            else: expect(board).to_contain_text('connection')
        scenario['kind']='live';retry.click();expect(board.locator('.port-reference')).to_have_count(0)
        expect(board.locator('.port-ticket')).to_have_count(1);expect(board).to_contain_text('Verified vessel')
        scenario['kind']='empty';page.reload(wait_until='domcontentloaded')
        expect(board).to_contain_text('No sailings announced');expect(board.locator('.port-ticket')).to_have_count(0)
        scenario['kind']='unavailable';page.reload(wait_until='domcontentloaded')
        expect(board).to_contain_text('unavailable');expect(board.locator('.port-ticket')).to_have_count(0)
        scenario['kind']='standard';page.reload(wait_until='domcontentloaded')
        expect(board.locator('.port-reference')).to_have_count(11)
        expect(board).to_contain_text('Reference only');expect(board).not_to_contain_text('Updated at')
        for w in [375,768,1440]:
            page.set_viewport_size({'width':w,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),w
        board.get_by_role('group').get_by_role('button').nth(4).click();expect(board.locator('.port-reference')).to_have_count(1)
        page.locator('.locale-switch [lang=vi]').click();expect(board).to_contain_text('chưa xác nhận với cảng')
        expect(board.locator('#ferry-title')).to_have_text('Lịch tàu cao tốc Lý Sơn hôm nay')
        # Virtual time triggers the request deadline without waiting 20 real seconds.
        page.clock.install();scenario['kind']='timeout';page.reload(wait_until='domcontentloaded');page.wait_for_timeout(200)
        page.clock.run_for(21000);expect(board).to_contain_text('service timed out')
        expect(board.locator('.port-reference')).to_have_count(11)
        assert not errors,errors
        print('PASS HTTP/HTML/invalid/stale/network/timeout fallback, retry recovery, verified empty, partial unavailable, standard, filters, VI/EN, responsive, contrast')
        # Real service worker: navigating to /api must hit the server, not SPA precache.
        pwa=browser.new_context()
        pwa.add_init_script("localStorage.setItem('qngo:language:v1','en')")
        pwa.route('**/*',lambda r:r.continue_() if urlsplit(r.request.url).hostname=='127.0.0.1' else r.abort())
        # Match existing PWA tests: avoid the local Windows media/download handler.
        pwa.route('**/guides/*.mp3*',lambda r:r.fulfill(path=site/'guides'/Path(urlsplit(r.request.url).path).name,content_type='audio/mpeg'))
        tab=pwa.new_page()
        tab.goto(base,wait_until='domcontentloaded')
        tab.wait_for_function('!!navigator.serviceWorker.controller', timeout=30000)
        tab.reload(wait_until='domcontentloaded')
        tab.wait_for_function('!!navigator.serviceWorker.controller')
        tab.goto(base+'/api/ferry-schedule',wait_until='domcontentloaded')
        expect(tab.locator('body')).to_contain_text('network-not-app-shell')
        print('PASS installed PWA does not rewrite API navigation to HTML')
        pwa.unroute_all(behavior='ignoreErrors')
    context.unroute_all(behavior='ignoreErrors')
    browser.close()
    server.shutdown()