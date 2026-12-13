"""Exercise the production preview with deterministic Open-Meteo fixtures."""
import sys
from datetime import datetime, timedelta
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import expect, sync_playwright

base = sys.argv[1]
start = datetime(2026, 10, 1)
fields = dict(temperature_2m=26, weather_code=2, wind_speed_10m=3, precipitation=0)
current = dict(fields, time='2026-10-01T12:15', interval=900, relative_humidity_2m=80)
hours = {key: [value] * 72 for key, value in dict(fields, precipitation_probability=10).items()}
hours['time'] = [(start + timedelta(hours=i)).isoformat(timespec='minutes') for i in range(72)]
hours['wind_speed_10m'][14] = 40
hours['precipitation'][13] = 10
calls = []
mode = 'ok'
def api(route):
    args = parse_qs(urlsplit(route.request.url).query)
    assert args['timezone'] == ['Asia/Ho_Chi_Minh'] and args['forecast_days'] == ['3']
    calls.append(args['latitude'][0])
    if mode == 'offline':
        route.abort(); return
    if mode == 'quota':
        route.fulfill(status=429, body=''); return
    route.fulfill(json={} if mode == 'invalid' else {'current': current, 'hourly': hours})

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 390, 'height': 844}, geolocation={'latitude': 15.55, 'longitude': 108.7}, permissions=['geolocation'])
    page.route('https://api.open-meteo.com/**', api)
    page.goto(base, wait_until='domcontentloaded')
    expect(page.locator('.weather-chip')).to_contain_text('26°')
    page.locator('.weather-chip').click()
    expect(page.locator('.wx-strip li')).to_have_count(24)
    assert len(calls) == 1
    expect(page.locator('.wx-alert')).to_contain_text('mưa lớn')
    expect(page.locator('.wx-alert')).to_contain_text('gió mạnh')
    page.get_by_role('button', name='Xem từng giờ').click()
    expect(page.locator('.wx-strip li')).to_have_count(72)
    hours['precipitation'][13] = hours['wind_speed_10m'][14] = 0
    hours['precipitation'][10] = hours['wind_speed_10m'][37] = 100
    for name, lat in [('Lý Sơn', '15.380'), ('Măng Đen', '14.585')]:
        page.get_by_role('button', name=name).click()
        expect(page.locator('.wx-now h2')).to_have_text(name)
        expect(page.locator('.wx-alert')).to_have_count(0)
        assert calls[-1] == lat
    mode = 'quota'
    page.get_by_role('button', name='Sa Huỳnh').click()
    expect(page.get_by_text('Open-Meteo đã giới hạn', exact=False)).to_be_visible()
    for mode, text in [('offline', 'Không kết nối'), ('invalid', 'không đúng định dạng'), ('ok', 'Sa Huỳnh')]:
        page.get_by_role('button', name='Thử lại').click()
        if mode == 'ok': expect(page.locator('.wx-now h2')).to_have_text(text)
        else: expect(page.get_by_text(text, exact=False)).to_be_visible()
    page.get_by_role('button', name='Vị trí hiện tại').click()
    expect(page.locator('.wx-now h2')).to_have_text('Vị trí hiện tại')
    assert calls[-1] == '15.550'
    page.evaluate('() => { navigator.geolocation.getCurrentPosition = (_,fail) => fail({code:1}) }')
    n = len(calls)
    page.get_by_role('button', name='Vị trí hiện tại').click()
    expect(page.get_by_text('Bạn đã từ chối GPS', exact=False)).to_be_visible()
    assert len(calls) == n
    browser.close()
    print('PASS: Home, areas, cache, 72 hours, 24h thresholds, API failures/retry, GPS')