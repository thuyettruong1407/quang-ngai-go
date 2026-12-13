"""Smoke test against a running preview (requires Python Playwright and Edge)."""
import sys
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 390, 'height': 844},
                            geolocation={'latitude': 15.38, 'longitude': 109.117},
                            permissions=['geolocation'])
    page.goto(sys.argv[1] + '/ban-do', wait_until='domcontentloaded')
    pins = page.locator('.atlas-pin')
    expect(pins).to_have_count(4)
    for kind, count in [('Thiên nhiên', 2), ('Văn hóa', 1), ('Biển đảo', 0), ('Biển đảo', 1)]:
        page.get_by_role('button', name=kind, exact=True).click()
        expect(pins).to_have_count(count)
    expect(page.locator('.atlas-detail')).to_contain_text('mốc trung tâm')
    gps = page.get_by_role('button', name='Vị trí của tôi')
    gps.click()
    expect(page.locator('.atlas-user')).to_have_count(1)
    expect(page.locator('.atlas-detail strong')).to_have_text('0 km')
    url = page.locator('.atlas-directions').get_attribute('href')
    query = parse_qs(urlsplit(url).query)
    assert query['destination'] == query['origin'] == ['15.38,109.117']
    page.evaluate('() => { navigator.geolocation.getCurrentPosition = (_, fail) => fail({code:1}) }')
    gps.click()
    expect(page.get_by_text('Quyền vị trí bị từ chối', exact=False)).to_be_visible()
    browser.close()
    print('PASS: filters, reference distance, GPS marker/distance, directions, denied GPS')