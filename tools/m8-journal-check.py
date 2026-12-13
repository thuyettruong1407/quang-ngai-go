"""Smoke test a production preview on Edge using simulated GPS."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, permissions=['geolocation'],
                              geolocation={'latitude': 0, 'longitude': 0})
    page = ctx.new_page()
    page.goto(sys.argv[1] + '/toi', wait_until='domcontentloaded')
    button = page.get_by_role('button', name='Check-in GPS')
    entries = page.locator('.journal-entry')
    button.click()
    expect(page.get_by_text('Bạn đang cách các điểm', exact=False)).to_be_visible()
    expect(entries).to_have_count(0)
    page.locator('input[type=file]').set_input_files({'name': 'large.png', 'mimeType': 'image/png', 'buffer': bytes(8*1024**2+1)})
    expect(button).to_be_disabled()
    page.get_by_role('button', name='Bỏ ảnh').click()
    for i, (lat, lng) in enumerate([(15.38,109.117),(15.38,109.117),(15.149,108.829),(15.187,108.914),(14.675,109.055)]):
        ctx.set_geolocation({'latitude':lat,'longitude':lng})
        if i == 0:
            page.get_by_label('Ghi chú').fill('Một ngày bên biển')
            page.locator('input[type=file]').set_input_files(Path(__file__).resolve().parents[1]/'public/icons/icon-512.png')
        button.click()
        expect(entries).to_have_count(i+1)
        if i == 1: expect(page.locator('.journal-badges [data-open=true]')).to_have_count(3)
    page.reload(wait_until='domcontentloaded')
    expect(entries).to_have_count(5)
    expect(page.locator('.journal-pin')).to_have_count(5)
    expect(page.locator('.journal-badges [data-open=true]')).to_have_count(6)
    page.locator('.journal-photo').scroll_into_view_if_needed()
    page.wait_for_function('document.querySelector(".journal-photo")?.naturalWidth > 0')
    expect(page.get_by_text('Một ngày bên biển')).to_be_visible()
    page.evaluate('Object.defineProperty(navigator,"share",{value:undefined})')
    page.evaluate('() => { navigator.clipboard.writeText = async text => { window.copied = text } }')
    page.get_by_role('button', name='Chia sẻ kỷ niệm').first.click()
    assert 'Sa Huỳnh' in page.evaluate('window.copied')
    page.evaluate('() => { navigator.geolocation.getCurrentPosition = (_,fail) => fail({code:1}) }')
    button.click()
    expect(page.get_by_text('Quyền GPS bị từ chối',exact=False)).to_be_visible()
    expect(entries).to_have_count(5)
    page.evaluate("localStorage.setItem('qngo:journal:v1','{')")
    page.reload(wait_until='domcontentloaded')
    expect(entries).to_have_count(0)
    expect(page.get_by_role('heading', name='Thêm ra màn hình chính')).to_be_visible()
    browser.close()
    print('PASS: GPS, radius, oversized image, photo persistence, map, unique badges, sharing, corrupt storage, PWA UI')