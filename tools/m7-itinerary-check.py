"""Check /lich-trinh against a running preview with Python Playwright and Edge."""
import sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    page.goto(sys.argv[1] + '/lich-trinh', wait_until='domcontentloaded')
    page.get_by_text('2 ngày', exact=True).click()
    page.get_by_text('Biển & đảo', exact=True).first.click()
    page.get_by_role('button', name='Gợi ý lịch trình').click()
    expect(page.locator('.trip-picker button')).to_have_count(2)
    page.get_by_role('button', name='Một đêm trên đảo').click()
    page.reload()
    expect(page.locator('.trip h2')).to_have_text('Một đêm trên đảo')
    expect(page.locator('.trip-day')).to_have_count(2)
    expect(page.locator('.trip-total')).to_contain_text('1.120.000')
    assert page.locator('.trip-book a[target="_blank"]').count() == 3
    page.locator('.trip-day a[href="/diem-den/ly-son"]').first.click()
    expect(page.locator('main h1')).to_have_text('Đảo Lý Sơn')
    page.go_back()
    page.get_by_text('Tiết kiệm', exact=True).click()
    page.get_by_role('button', name='Gợi ý lịch trình').click()
    expect(page.get_by_role('status')).to_contain_text('gợi ý gần nhất')
    expect(page.get_by_text('Cao hơn mức ngân sách bạn chọn.')).to_be_visible()
    page.goto(sys.argv[1] + '/lich-trinh?ngay=2&so-thich=thien-nhien&gia=2')
    expect(page.get_by_text('Mẫu này chưa trùng sở thích bạn chọn.')).to_be_visible()
    page.goto(sys.argv[1] + '/lich-trinh?ngay=3&gia=1&so-thich=am-thuc')
    expect(page.locator('.trip-day')).to_have_count(3)
    expect(page.locator('.trip h2')).to_have_text('Ba ngày dọc đất liền')
    page.goto(sys.argv[1] + '/lich-trinh?ngay=4&gia=x&mau=unknown')
    expect(page.locator('.trip-day')).to_have_count(1)
    browser.close()
    print('PASS: form, ranking, fallback, reload, stops, costs, demo links, invalid URL')