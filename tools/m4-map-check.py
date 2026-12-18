"""Run against a preview without a token, or a dev server with a dummy public token."""
import sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, service_workers='block')
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    def fixture(route):
        url = route.request.url
        if '/styles/v1/' in url:
            route.fulfill(json={'version': 8, 'sources': {}, 'layers': []})
        elif '.json' in url:
            route.fulfill(json={'tilejson':'3.0.0', 'tiles':['https://api.mapbox.com/test/{z}/{x}/{y}'], 'minzoom': 0, 'maxzoom': 14})
        else:
            route.fulfill(status=204)
    page.route('https://*.mapbox.com/**', fixture)
    page.goto(sys.argv[1] + '/ban-do', wait_until='domcontentloaded')
    page.locator('.language-dialog button[lang=vi]').click(timeout=10000)
    if len(sys.argv) == 2:
        expect(page.get_by_text('Chưa cấu hình token công khai Mapbox.', exact=False)).to_be_visible()
        expect(page.locator('.mapboxgl-canvas')).to_have_count(0)
    else:
        pin = page.locator('.atlas-pin').first
        expect(pin).to_be_attached(timeout=20000)
        expect(page.locator('.atlas-preview')).to_have_count(0)
        expect(page.locator('.tile-status')).to_have_count(0)
        pin.press('Enter')
        card = page.locator('.atlas-preview')
        expect(card.locator('button.atlas-directions')).to_be_enabled()
        title = card.locator('h2').inner_text()
        for name in ['3D', 'Giao thông', '2D']:
            page.get_by_role('button', name=name, exact=True).click()
            expect(page.locator('.tile-status.loading')).to_have_count(0)
            expect(card).to_be_visible()
            expect(card.locator('button.atlas-directions')).to_be_enabled()
            expect(card.locator('h2')).to_have_text(title)
            expect(pin).to_be_attached()
        page.get_by_label('Đóng xem trước').click()
        page.get_by_label('Tìm địa điểm', exact=True).fill('no_such_place_999')
        expect(pin).to_have_count(0)
        page.set_viewport_size({'width': 1280, 'height': 800})
        page.route('**/styles/v1/**', lambda route: route.fulfill(status=403, json={'message':'Forbidden'}))
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_text('Mapbox từ chối xác thực.', exact=False)).to_be_visible(timeout=15000)
    assert not errors, errors
    browser.close()
    print('PASS: ' + ('missing token' if len(sys.argv) == 2 else 'mocked mode switches, selection, filters and auth error'))