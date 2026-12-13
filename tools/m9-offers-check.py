"""Exercise the production preview with Edge/Playwright; decode SVG screenshots with OpenCV."""
from datetime import datetime
import sys
import cv2
import numpy as np
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Ho_Chi_Minh')
    page = ctx.new_page()
    page.clock.set_fixed_time(datetime.fromisoformat('2026-12-31T12:00:00+07:00'))
    page.goto(base + '/toi', wait_until='domcontentloaded')
    page.get_by_role('link', name='Ưu đãi & Premium', exact=False).click()
    expect(page.get_by_role('table')).to_be_visible()
    qr = page.get_by_role('button', name='Xem QR')
    expect(qr).to_have_count(2)
    expect(page.get_by_role('button', name='Dành cho Premium').first).to_be_disabled()
    qr.first.click()
    raw = page.locator('dialog svg').screenshot()
    decoded, _, _ = cv2.QRCodeDetector().detectAndDecode(cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_GRAYSCALE))
    assert decoded == 'QNGO-DON-10'
    page.keyboard.press('Escape')
    expect(page.get_by_role('dialog')).to_have_count(0)
    checkout = ctx.new_page()
    checkout.goto(base + '/uu-dai/mua-goi', wait_until='domcontentloaded')
    checkout.get_by_role('button', name='Kích hoạt Premium (demo)').click()
    checkout.get_by_role('button', name='Đóng').click()
    expect(qr).to_have_count(2)
    def switch(name):
        checkout.get_by_role('button', name=name).click()
        checkout.get_by_role('button', name='Xác nhận đổi gói').click()
    switch('Kích hoạt Premium (demo)')
    page.reload(wait_until='domcontentloaded')
    expect(qr).to_have_count(5)
    qr.last.click()
    expect(page.locator('dialog code')).to_have_text('QNGO-XE-01')
    switch('Quay về miễn phí')
    expect(page.get_by_role('dialog')).to_have_count(0)
    expect(qr).to_have_count(2)
    checkout.evaluate("() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') } }")
    switch('Kích hoạt Premium (demo)')
    expect(checkout.get_by_role('status')).to_contain_text('Không lưu được')
    expect(checkout.get_by_role('heading', name='Gói hiện tại: Miễn phí')).to_be_visible()
    page.evaluate("localStorage.setItem('qngo:plan:v1','{')")
    page.reload(wait_until='domcontentloaded')
    expect(qr).to_have_count(2)
    page.clock.set_fixed_time(datetime.fromisoformat('2027-01-01T00:00:00+07:00'))
    page.reload(wait_until='domcontentloaded')
    expect(page.get_by_role('button', name='Hết hạn mẫu')).to_have_count(2)
    expect(qr).to_have_count(0)
    browser.close()
    print('PASS: scan QR, tiers, expiry, checkout/cancel, reload, cross-tab downgrade, malformed/blocked storage')