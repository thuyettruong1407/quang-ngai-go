"""Run against a Vite preview URL with Python Playwright and Edge."""
import sys
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    base = sys.argv[1]
    page.goto(base)
    expect(page.locator('.eatery-card')).to_have_count(3)
    page.locator('.eatery-card a').first.click()
    expect(page.get_by_role('heading', name='Don Cô Lũy')).to_be_visible()
    page.get_by_role('link', name='Tất cả quán ăn', exact=False).click()
    expect(page.locator('.food-grid article')).to_have_count(6)
    page.get_by_role('button', name='Cao hơn').click()
    page.get_by_role('button', name='Đặc sản địa phương', exact=True).click()
    expect(page.get_by_role('status')).to_contain_text('Không có quán')
    page.get_by_role('button', name='Xóa bộ lọc').click()
    page.get_by_role('button', name='Hải sản').click()
    expect(page.locator('.food-grid article')).to_have_count(1)
    page.locator('.food-grid a').click()
    expect(page.get_by_text('Chưa có giá')).to_be_visible()
    for raw in ['{', '{"v":1,"byEatery":{"hai-san-ly-son":[{"stars":9}]}}']:
        page.evaluate("s => localStorage.setItem('qngo:reviews:v1', s)", raw)
        page.reload()
        expect(page.get_by_text('Chưa có nhận xét trên máy này.')).to_be_visible()
    for index, note in [(4, 'Mực ngon!'), (2, '   ')]:
        page.locator('.food-stars label').nth(index).click()
        page.get_by_label('Nhận xét (không bắt buộc)').fill(note)
        page.get_by_role('button', name='Lưu đánh giá').click()
    page.reload()
    expect(page.locator('.food-reviews li')).to_have_count(2)
    expect(page.get_by_text('Mực ngon!')).to_be_visible()
    expect(page.get_by_text('4/5 ★ · 2 đánh giá trên thiết bị này.')).to_be_visible()
    page.get_by_role('button', name='Báo thông tin sai').click()
    page.get_by_label('Thông tin cần sửa').fill('Kiểm tra giá mực')
    page.get_by_role('button', name='Lưu báo cáo').click()
    page.reload()
    expect(page.get_by_role('button', name='Báo thông tin sai')).to_be_disabled()
    assert page.evaluate("JSON.parse(localStorage.getItem('qngo:reports:v1'))[0].note") == 'Kiểm tra giá mực'
    page.evaluate("() => { Storage.prototype.setItem = () => { throw new Error('quota') } }")
    page.locator('.food-stars label').first.click()
    page.get_by_role('button', name='Lưu đánh giá').click()
    expect(page.get_by_text('Không lưu được trên máy này.', exact=False)).to_be_visible()
    page.goto(base + '/an-gi/unknown')
    expect(page.get_by_text('404')).to_be_visible()
    browser.close()
    print('PASS: Home links, filters, menu, ratings, reload, reports, storage failures, 404')