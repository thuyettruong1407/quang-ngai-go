"""Run after npm run build. Uses local Chrome; external services not required."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if '.' not in self.path: self.path = '/index.html'
        super().do_GET()
    def log_message(self, *args): pass

root = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(root/'dist'))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width':390,'height':844}, service_workers='block')
    origin = f'http://127.0.0.1:{server.server_port}'
    page.route('https://**/*', lambda route: route.abort())
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(origin+'/ban-do')
    expect(page.locator('#units option')).to_have_count(96)
    for alias in ['thi tran mang den', 'tp kon tum', 'huyen ly son']:
        page.get_by_label('Địa danh').fill(alias)
        expect(page.locator('.atlas-row')).to_have_count(1)
    page.goto(origin+'/lich-trinh')
    expect(page.locator('.trip-day')).to_have_count(5)
    page.goto(origin+'/toi/recap')
    expect(page.get_by_text('Mở Recap với Premium',exact=False)).to_be_visible()
    page.goto(origin+'/uu-dai/mua-goi')
    page.get_by_role('button',name='Kích hoạt Premium (demo)').click()
    page.get_by_label('Thời hạn').select_option('7')
    page.get_by_role('button',name='Xác nhận đổi gói').click()
    page.goto(origin+'/lich-trinh?ngay=5')
    page.get_by_label('Đã chi (đồng)').fill('35000')
    page.get_by_role('button',name='Lưu thay đổi').click()
    page.reload()
    expect(page.get_by_label('Đã chi (đồng)')).to_have_value('35000')
    assert not errors, errors
    browser.close(); server.shutdown()
    print('PASS: 96 units, 3 legacy searches, free route, Premium access and saved expenses on mobile')