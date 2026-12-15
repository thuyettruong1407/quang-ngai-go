"""Run on a demo build with envDir:false and VITE_MAPBOX_ACCESS_TOKEN=pk.test.
All service requests are mocked or blocked, including Mapbox tiles.
"""
from functools import partial
from datetime import datetime, timedelta, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect
import sys


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not Path(urlsplit(self.path).path).suffix:
            self.path = '/index.html'
        try:
            super().do_GET()
        except (ConnectionAbortedError, ConnectionResetError):
            pass  # Chrome may cancel media requests during navigation.

    def log_message(self, *args):
        pass


def intercept(route):
    url = urlsplit(route.request.url)
    if url.hostname == 'api.open-meteo.com':
        params = parse_qs(url.query)
        start = datetime.now(timezone(timedelta(hours=7))).replace(hour=0,minute=0)
        if 'daily' in params:
            daily = {k:[v]*7 for k,v in zip(params['daily'][0].split(','),[0,30,20,5,10])}
            daily['time'] = [(start+timedelta(days=i)).strftime('%Y-%m-%d') for i in range(7)]
            return route.fulfill(json=dict(daily=daily))
        hours = [(start+timedelta(hours=i)).strftime('%Y-%m-%dT%H:%M') for i in range(72)]
        now = dict(temperature_2m=25,weather_code=0,precipitation=0,wind_speed_10m=12)
        hourly = {k:[v]*72 for k,v in now.items()}
        hourly.update(time=hours,precipitation_probability=[10]*72)
        return route.fulfill(json=dict(current=dict(now,time=hours[0],interval=900,relative_humidity_2m=72),hourly=hourly))
    if url.path == '/api/planner':
        return route.fulfill(status=503,json={'error':'Offline fixture'})
    if url.hostname and url.hostname.endswith('.mapbox.com'):
        if '/styles/v1/' in url.path:
            return route.fulfill(json={'version':8, 'sources':{}, 'layers':[]})
        if '.json' in url.path:
            return route.fulfill(json={'tilejson':'3.0.0','tiles':['https://api.mapbox.com/test/{z}/{x}/{y}'],'minzoom':0,'maxzoom':14})
        return route.fulfill(status=204)
    if url.hostname != '127.0.0.1':
        return route.abort()
    if url.path == '/api/ferry-schedule':
        day = parse_qs(url.query)['day'][0]
        trip = dict(departureTime='10:00', arrivalTime='10:45', vesselName='Test', ticketPrice='180.000đ', status='Chưa công bố')
        return route.fulfill(json=dict(day=day, routes=[dict(direction='saky-lyson', trips=[trip], state='verified')], sourceType='live-port',sourceName='Test'))
    return route.continue_()


def fits():
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url
    overflow = page.locator('main, .navbar, .bottom-nav').evaluate_all('''roots => roots.flatMap(root=>[...root.querySelectorAll('*')].filter(el=>{
        if (el.closest('dialog:not([open]),[hidden],.mapboxgl-map,svg')) return false;
        const r=el.getBoundingClientRect(); if (!r.width || (r.left>=-1 && r.right<=innerWidth+1)) return false;
        for(let p=el.parentElement;p && p!==root;p=p.parentElement) if(['auto','scroll'].includes(getComputedStyle(p).overflowX)) return false;
        return true
    }).map(el=>el.tagName+'.'+el.className)).slice(0,5)''')
    assert not overflow, (page.url, page.viewport_size, overflow)


site = Path(sys.argv[1]).resolve()
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(site))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(channel='chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    base = f'http://127.0.0.1:{server.server_port}'
    context = browser.new_context(service_workers='block', reduced_motion='reduce')
    context.route('**/*', intercept)
    page = context.new_page()
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script('window.speechSynthesis.speak = u => { window.testVoice=u.lang }')
    page.set_viewport_size(dict(width=375,height=812))
    page.goto(base)
    page.locator('.language-dialog button[lang=en]').click()
    expect(page.locator('html')).to_have_attribute('lang','en')
    expect(page.locator('.demo-note')).to_be_visible()
    page.reload()
    expect(page.locator('.language-dialog')).not_to_be_visible()
    expect(page.locator('.postcard')).to_contain_text('Welcome')
    expect(page.locator('.port-board + .home-footer')).to_be_visible()
    expect(page.locator('.port-ticket')).to_contain_text('180.000')
    page.locator('.port-board [role=group] button').nth(2).click()
    expect(page.locator('.port-ticket')).to_have_count(0)
    page.locator('#home-search').fill('beach')
    expect(page.locator('.place-card').first).to_be_visible()
    page.locator('.locale-switch button[lang=vi]').click()
    expect(page.locator('#home-search')).to_have_value('beach')
    page.locator('#home-search').fill('zzzzzzz')
    page.locator('.home-empty button').click()
    page.locator('.locale-switch button[lang=en]').click()
    page.locator('.ad-section summary').click()
    page.locator('[name=titleEn]').fill('Sample advert')
    page.locator('[name=href]').fill('javascript:alert(1)')
    page.locator('.ad-section [type=submit]').click()
    expect(page.locator('.ad-section [role=status]')).to_contain_text('HTTPS')
    page.locator('[name=href]').fill('https://example.org/')
    page.locator('.ad-section [type=submit]').click()
    page.reload()
    expect(page.locator('.ad-section > .promotion')).to_contain_text('Sample advert')
    page.locator('.ad-section summary').click()
    page.get_by_label('Show ad').uncheck()
    page.locator('.ad-section [type=submit]').click()
    expect(page.locator('.promotion')).to_have_count(0)
    page.get_by_text('Restore defaults').click()
    expect(page.locator('.ad-section > .promotion')).to_contain_text('Mỹ Khê')
    page.goto(base+'/diem-den/ly-son')
    expect(page.locator('.scripts')).to_contain_text('Tò Vò Arch')
    page.get_by_text('Both',exact=True).click()
    expect(page.locator('.scripts > section')).to_have_count(2)
    expect(page.locator('.guide-player')).to_have_count(0)
    page.evaluate("localStorage.setItem('qngo:plan:v1',JSON.stringify({v:1,tier:'premium',until:Date.now()+180000}))")
    page.reload()
    page.locator('.guide-player button').click()
    assert page.evaluate('window.testVoice') == 'en-US'
    page.locator('.locale-switch [lang=vi]').click()
    expect(page.locator('audio')).to_have_attribute('lang','vi-VN')
    page.goto(base+'/diem-den/mang-den')
    page.locator('.guide-player button').click()
    assert page.evaluate('window.testVoice') == 'vi-VN'
    page.goto(base)
    expect(page.locator('.promotion')).to_have_count(0)
    page.goto(base+'/lich-trinh')
    page.locator('.locale-switch button[lang=en]').click()
    page.locator('.season-guide form button.button-primary').click()
    expect(page.locator('.season-result')).to_contain_text('Weather & travel tips')
    expect(page.locator('.trip-day').first).to_be_visible()
    page.locator('.season-result button.button-primary').click()
    expect(page.locator('.trip-editor').first).to_be_visible()
    page.goto(base+'/ban-do?che-do=offline')
    page.locator('main select').first.select_option('mang-den')
    expect(page.locator('main h2')).to_have_text('Măng Đen')
    page.evaluate("localStorage.removeItem('qngo:plan:v1')")
    page.goto(base+'/diem-den')
    page.locator('.guide-filters button').nth(3).click()
    expect(page.locator('.guide-list a')).to_have_count(1)
    page.locator('.guide-list a').click()
    expect(page.locator('.guide h1')).to_contain_text('Lý Sơn')
    page.goto(base+'/an-gi')
    page.locator('.food-filter').first.locator('button').nth(1).click()
    expect(page.locator('.food-grid article').first).to_be_visible()
    page.locator('.nav-toolbar > button').click()
    expect(page.locator('.nav-toolbar dialog')).to_be_visible()
    page.keyboard.press('Escape')
    for width in [375,768,1024,1440]:
        page.set_viewport_size(dict(width=width,height=860))
        for path in ['', '/diem-den', '/diem-den/ly-son','/an-gi','/an-gi/don-co-luy','/lich-trinh','/ban-do','/thoi-tiet','/toi','/uu-dai','/admin']:
            page.goto(base+path)
            page.locator('.route-view > *').first.wait_for()
            if path == '/ban-do':
                pin = page.locator('.atlas-pin').first
                expect(pin).to_be_attached(timeout=15000)
                pin.press('Enter')
                expect(page.locator('.atlas-preview')).to_be_visible()
                for i in [1,2,0]:
                    mode = page.locator('.atlas-modes button').nth(i)
                    mode.click()
                    expect(mode).to_have_attribute('aria-pressed','true')
                    expect(page.locator('.atlas-preview')).to_be_visible()
                page.locator('.atlas-close').click()
                page.locator('.atlas-search input').fill('beach')
                expect(pin).to_be_attached()
                page.locator('.atlas-search input').fill('no-match-999')
                expect(page.locator('.atlas-pin')).to_have_count(0)
                page.locator('.atlas-chips button').nth(3).click()
            if path == '/admin':
                page.locator('main h1').first.wait_for()
            if path == '/thoi-tiet':
                expect(page.locator('.wx-temp')).to_contain_text('25°C')
            for lang in ['vi','en']:
                page.locator('.locale-switch [lang='+lang+']').click()
                fits()
            if width == 375:
                print(path, page.locator('.route-view').inner_text()[:180].replace('\n',' '))
        print('PASS',width)
    assert not errors, errors
    browser.close()
    server.shutdown()