"""Offline + two-release smoke test on a disposable copy of dist. Requires Chrome and Playwright."""
import hashlib
import shutil
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not Path(urlsplit(self.path).path).suffix:
            self.path = '/index.html'
        try:
            super().do_GET()
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass  # Browser cancelled a speculative request.

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass

with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    site = Path(temp) / 'dist'
    shutil.copytree(root / 'dist', site)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(site)))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}'
    browser = pw.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    ctx = browser.new_context()
    # Serve exact build bytes during installation; local media download tools
    # may intercept HTTP MP3 downloads. Remove this route BEFORE going offline.
    ctx.route('**/guides/*.mp3', lambda r: r.fulfill(path=site/'guides'/Path(urlsplit(r.request.url).path).name, content_type='audio/mpeg'))
    page = ctx.new_page()
    page.goto(url + '/toi', wait_until='domcontentloaded')
    expect(page.get_by_text('Gói ngoại tuyến đã sẵn sàng.')).to_be_visible(timeout=20000)
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    ctx.unroute('**/guides/*.mp3')
    ctx.set_offline(True)
    for slug in ['ly-son', 'my-khe', 'thien-an', 'sa-huynh']:
        page.goto(url + '/diem-den/' + slug, wait_until='domcontentloaded')
        page.wait_for_function('document.querySelector("figure img")?.naturalWidth > 0')
        status, length = page.evaluate('''async slug => {
            const r = await fetch('/guides/'+slug+'.mp3',{headers:{Range:'bytes=100-199'}});
            return [r.status,(await r.arrayBuffer()).byteLength] }''', slug)
        assert (status, length) == (206, 100), (slug, status, length)
        page.locator('audio').evaluate('a => a.play()')
        page.locator('audio').evaluate('a => { a.currentTime = 4 }')
        page.wait_for_function('document.querySelector("audio").currentTime > 4.1')
    ctx.set_offline(False)
    # Change the HTML title and its precache revision in the disposable release.
    html = site / 'index.html'
    prev = html.read_bytes()
    new = prev.replace(b'</title>', b' B</title>')
    html.write_bytes(new)
    sw = site / 'sw.js'
    script = sw.read_bytes()
    rev = hashlib.md5(prev).hexdigest().encode()
    assert rev in script
    sw.write_bytes(script.replace(rev, hashlib.md5(new).hexdigest().encode()))
    page.evaluate('async () => (await navigator.serviceWorker.ready).update()')
    button = page.get_by_role('button', name='Tải lại bản mới')
    expect(button).to_be_visible()
    assert not page.title().endswith(' B')
    button.click()
    expect(page.get_by_text('Hãy tạm dừng thuyết minh', exact=False)).to_be_visible()
    page.locator('audio').evaluate('a => a.pause()')
    button.click()
    page.wait_for_function('document.title.endsWith(" B")')
    ctx.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    assert page.title().endswith(' B')
    browser.close()
    server.shutdown(); server.server_close()
    print('PASS: offline deep links, images, range/seek/play for four MP3s, explicit A/B update and offline reload')