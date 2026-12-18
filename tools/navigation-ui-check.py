"""Chrome Desktop smoke test with controlled sensor, styles and Directions responses."""
import sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':390,'height':844},permissions=['geolocation'],
                            geolocation={'latitude':15.12,'longitude':108.804,'accuracy':125},service_workers='block')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text.split('https://')[0][:160]) if m.type=='error' and not m.text.startswith('Failed to load resource') else None)
    page.route('https://*.mapbox.com/**',lambda r:r.fulfill(json={'version':8,'sources':{},'layers':[]}) if '/styles/v1/' in r.request.url else r.fulfill(status=204))
    def route(r):
        data=r.request.post_data_json
        a,b=data['origin'],data['destination']
        steps=[{'maneuver':{'type':kind,'instruction':kind,'location':loc},'distance':n,'duration':n/2} for loc,kind,n in [(a,'depart',320),(b,'arrive',0)]]
        r.fulfill(json={'geometry':{'type':'LineString','coordinates':[a,b]},'distance':320,'duration':160,'legs':[{'steps':steps}]})
    page.route('**/api/navigation/route',route)
    page.goto(sys.argv[1]+'/ban-do',wait_until='domcontentloaded')
    page.locator('.language-dialog button[lang=vi]').click(timeout=10000)
    pin=page.locator('.atlas-pin').first
    expect(pin).to_be_attached(timeout=20000)
    canvas=page.locator('.mapboxgl-canvas').element_handle()
    page.set_default_timeout(6000)
    expect(page.locator('.tile-status')).to_have_count(0)
    pin.press('Enter')
    page.locator('button.atlas-directions').click()
    expect(page.locator('.journey-signal')).to_contain_text('125m')
    expect(page.get_by_role('button',name='Bắt đầu',exact=True)).to_be_enabled()
    page.get_by_role('button',name='Đi bộ',exact=True).click()
    page.get_by_role('button',name='Bắt đầu',exact=True).click()
    expect(page.locator('.journey-head')).to_contain_text('arrive')
    expect(page.locator('.journey-signal')).to_contain_text('Đang hiệu chỉnh')
    expect(page.locator('.journey-position')).to_have_count(1)
    page.context.set_geolocation({'latitude':15.12,'longitude':108.804,'accuracy':800})
    expect(page.locator('.journey-signal')).to_contain_text('Xem trước')
    page.locator('.mapboxgl-canvas').click(position={'x':95,'y':160})
    expect(page.locator('.journey-sheet')).to_contain_text('320 m')
    expect(page.get_by_role('button',name='Bắt đầu',exact=True)).to_have_count(0)
    page.context.set_geolocation({'latitude':15.12,'longitude':108.804,'accuracy':150})
    expect(page.locator('.journey-head')).to_contain_text('arrive')
    for w,h in [(390,844),(844,390),(1280,800)]:
        page.set_viewport_size({'width':w,'height':h})
        assert page.locator('.on-trip').evaluate('(el)=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight+1')
        assert page.locator('.atlas-canvas').bounding_box()['height']>180
    page.context.set_offline(True)
    expect(page.locator('.journey-sheet')).to_contain_text('Mất mạng')
    page.context.set_offline(False)
    page.mouse.move(300,310)
    page.mouse.down()
    page.mouse.move(480,400,steps=10)
    page.mouse.up()
    recenter=page.get_by_role('button',name='Về vị trí của tôi')
    recenter.click()
    expect(recenter).to_have_count(0)
    page.once('dialog',lambda dialog:dialog.accept())
    page.get_by_role('button',name='Kết thúc').click()
    expect(page.locator('.journey-position')).to_have_count(0)
    assert canvas.evaluate('(el)=>el.isConnected')
    expect(page.locator('.mapboxgl-ctrl-geolocate')).to_have_count(1)
    page.get_by_label('Tìm địa điểm',exact=True).fill('no_such_place_999')
    expect(pin).to_have_count(0)
    page.get_by_label('Tìm địa điểm',exact=True).fill('')
    expect(pin).to_be_attached()
    assert not errors,errors
    browser.close()
    print('PASS: Chrome navigation, layout, offline, stop, same canvas, controls and search')