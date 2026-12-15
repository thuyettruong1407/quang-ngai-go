"""Run against a production demo build (Firebase disabled). Pass its dist directory."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import sys
from playwright.sync_api import sync_playwright, expect


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not Path(urlsplit(self.path).path).suffix:
            self.path = '/index.html'
        super().do_GET()

    def log_message(self, *args):
        pass


site = Path(sys.argv[1]).resolve()
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(site))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(channel='chrome')
    context = browser.new_context()
    context.route('**/guides/*.mp3', lambda route: route.fulfill(path=site / 'guides' / Path(urlsplit(route.request.url).path).name, content_type='audio/mpeg'))
    page = context.new_page()
    url = f'http://127.0.0.1:{server.server_port}/ban-do'
    page.goto(url + '?che-do=offline')
    expect(page.get_by_text('Tính năng dành cho tài khoản Premium còn hạn.')).to_be_visible()
    page.wait_for_function('!!navigator.serviceWorker.controller')
    context.unroute_all()
    page.evaluate("localStorage.setItem('qngo:plan:v1',JSON.stringify({v:1,tier:'premium',until:Date.now()+60000}))")
    context.set_offline(True)
    page.goto(url)
    page.get_by_role('combobox').select_option('mang-den')
    expect(page.locator('main h2')).to_have_text('Măng Đen')
    page.evaluate("localStorage.removeItem('qngo:plan:v1')")
    page.reload()
    expect(page.get_by_text('Tính năng dành cho tài khoản Premium còn hạn.')).to_be_visible()
    expect(page.get_by_role('combobox')).to_have_count(0)
    browser.close()
    server.shutdown()
    print('PASS: offline reload, Premium map selection and Free access control')