"""Smoke test against a running preview (requires Python Playwright and Edge)."""
import sys
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 390, 'height': 844},
                            geolocation={'latitude': 15.38, 'longitude': 109.117},
                            permissions=['geolocation'])
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    carto = '**/*.basemaps.cartocdn.com/**'
    osm = '**/tile.openstreetmap.org/**'
    page.route(carto, lambda route: route.abort())
    page.route(osm, lambda route: route.fulfill(content_type='image/svg+xml', body='<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'))
    page.goto(sys.argv[1] + '/ban-do', wait_until='domcontentloaded')
    rows = page.locator('.atlas-row')
    expect(rows.first).to_be_visible(timeout=15000)
    expect(page.locator('.tile-status.fallback')).to_be_visible()
    expect(page.locator('.atlas-pin')).to_have_count(rows.count())
    search = page.get_by_label('Tìm địa điểm', exact=True)
    search.fill('no_such_place_999')
    expect(rows).to_have_count(0)
    search.fill('')
    expect(rows.first).to_be_visible()
    page.evaluate('() => { navigator.geolocation.getCurrentPosition = (_, fail) => fail({code:1}) }')
    page.get_by_role('button', name='Gần tôi · 10 km').click()
    expect(page.get_by_text('Quyền vị trí bị từ chối', exact=False)).to_be_visible()
    expect(rows.first).to_be_visible()
    page.evaluate('() => { delete navigator.geolocation.getCurrentPosition }')
    rows.first.click()
    expect(page.locator('.atlas-preview')).to_be_visible()
    expect(page.locator('.atlas-detail')).to_contain_text('mốc trung tâm')
    destination = parse_qs(urlsplit(page.locator('.atlas-preview a.atlas-directions').get_attribute('href')).query)['destination']
    page.wait_for_timeout(950)
    page.locator('.atlas-close').click()
    page.locator('.atlas-pin').first.click()
    expect(page.locator('.atlas-preview')).to_be_visible()
    gps = page.get_by_role('button', name='Vị trí của tôi')
    gps.click()
    expect(page.locator('.atlas-user')).to_have_count(1)
    expect(page.locator('.atlas-detail')).to_contain_text('vị trí của bạn')
    url = page.locator('.atlas-detail .atlas-directions').get_attribute('href')
    query = parse_qs(urlsplit(url).query)
    assert query['destination'] == destination and query['origin'] == ['15.38,109.117']
    page.context.set_offline(True)
    retry = page.get_by_role('button', name='Thử tải lại bản đồ')
    expect(retry).to_be_visible()
    retry.click()
    page.context.set_offline(False)
    expect(page.locator('.tile-status.fallback')).to_be_visible()
    page.set_viewport_size({'width': 1280, 'height': 900})
    page.get_by_label('Đổi giao diện bản đồ').select_option('dark')
    expect(page.locator('.atlas-stage')).to_have_attribute('data-style', 'dark')
    expect(page.locator('.tile-status.fallback')).to_be_visible()
    assert not errors, errors[:2]
    browser.close()
    print('PASS: fallback, filters, list, pin, GPS, directions, denial, offline, retry, resize, dark')