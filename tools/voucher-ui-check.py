"""Run only inside disposable Firebase emulators; no production data."""
import json, os, subprocess, time, urllib.request
from pathlib import Path
from datetime import datetime, timezone, timedelta
from playwright.sync_api import sync_playwright, expect

assert os.getenv('FIRESTORE_EMULATOR_HOST') == '127.0.0.1:8080'
assert os.getenv('FIREBASE_AUTH_EMULATOR_HOST') == '127.0.0.1:9099'
root = Path(__file__).resolve().parents[1]
base = 'http://127.0.0.1:4192'
api = 'http://127.0.0.1:8080/v1/projects/demo-quangngai/databases/(default)/documents'
headers = {'Authorization': 'Bearer owner', 'Content-Type': 'application/json'}
env = dict(os.environ, VITE_FIREBASE_PROJECT_ID='demo-quangngai', VITE_FIREBASE_API_KEY='demo-only', VITE_FIREBASE_AUTH_DOMAIN='demo-quangngai.firebaseapp.com', VITE_FIREBASE_APP_ID='demo-app', VITE_FIREBASE_EMULATORS='true')
def patch(path, fields, masks=()):
    suffix = '?' + '&'.join('updateMask.fieldPaths=' + key for key in masks) if masks else ''
    with urllib.request.urlopen(urllib.request.Request(api + '/' + path + suffix, headers=headers, method='PATCH', data=json.dumps({'fields': fields}).encode())) as response:
        return json.load(response)
env.update(FIREBASE_PROJECT_ID='demo-quangngai', PAYMENT_LIVE_PROJECT='not-demo', PAYMENT_MODE='test', PAYMENT_ACCOUNT='000000', PAYMENT_BANK='TestBank', PAYMENT_HOLDER='Test', SEPAY_WEBHOOK_KEY='emulator-only-secret')
server = subprocess.Popen(['node', str(root/'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '4192', '--strictPort'], cwd=root, env=env, stdout=subprocess.DEVNULL)
try:
    for _ in range(60):
        try:
            urllib.request.urlopen(base, timeout=1).close()
            break
        except OSError:
            time.sleep(.25)
    prefix = 'ui-' + str(time.time_ns())
    for suffix, premium, expires in [('free', False, '2099-12-31'), ('premium', True, '2099-12-31'), ('expired', False, '2020-01-01')]:
        patch('vouchers/' + prefix + '-' + suffix, {'title': {'stringValue': prefix + '-' + suffix}, 'area': {'stringValue': 'Emulator only'}, 'premium': {'booleanValue': premium}, 'visible': {'booleanValue': True}, 'expires': {'stringValue': expires}, 'quantity': {'integerValue': '10'}})
        patch('voucherCodes/' + prefix + '-' + suffix, {'code': {'stringValue': 'emulator-secret-' + suffix}})
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge')
        context = browser.new_context(viewport={'width': 390, 'height': 844})
        context.add_init_script("localStorage.setItem('qngo:language:v1','vi')")
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/uu-dai', wait_until='domcontentloaded')
        page.locator('header').get_by_role('button', name='Đăng nhập', exact=True).click()
        dialog = page.locator('dialog[open]')
        dialog.get_by_role('button', name='Tạo tài khoản mới').click()
        email = prefix + '@example.test'
        dialog.get_by_label('Email').fill(email)
        dialog.locator('input[type=password]').fill('emulator-only-123')
        dialog.get_by_role('button', name='Đăng ký', exact=True).click()
        expect(dialog).to_have_count(0)
        free = page.locator('.offer-ticket').filter(has=page.get_by_role('heading', name=prefix + '-free', exact=True))
        premium = page.locator('.offer-ticket').filter(has=page.get_by_role('heading', name=prefix + '-premium', exact=True))
        expect(free).to_be_visible()
        expect(premium).to_have_count(0)
        expect(page.locator('.voucher-promo')).to_be_visible()
        expect(page.locator('.voucher-filters')).to_have_count(0)
        expired = page.locator('.offer-ticket').filter(has=page.get_by_role('heading', name=prefix + '-expired', exact=True))
        expect(expired.get_by_role('button', name='Hết hạn', exact=True)).to_be_disabled()
        free.get_by_role('button', name='Xem QR').click()
        expect(page.locator('dialog[open] code')).to_have_text('emulator-secret-free')
        page.keyboard.press('Escape')
        with urllib.request.urlopen(urllib.request.Request(api + '/users', headers=headers)) as response:
            users = json.load(response)['documents']
        uid = next(d['fields']['uid']['stringValue'] for d in users if d['fields'].get('email', {}).get('stringValue') == email)
        until = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        patch('users/' + uid, {'plan': {'stringValue': 'premium_year'}, 'premiumExpireAt': {'timestampValue': until}}, ['plan', 'premiumExpireAt'])
        expect(premium).to_be_visible()
        page.locator('.voucher-filters').get_by_role('button', name='Voucher Premium', exact=True).click()
        expect(free).to_have_count(0)
        premium.get_by_role('button', name='Xem QR').click()
        expect(page.locator('dialog[open] code')).to_have_text('emulator-secret-premium')
        patch('users/' + uid, {'plan': {'stringValue': 'free'}, 'premiumExpireAt': {'nullValue': None}}, ['plan', 'premiumExpireAt'])
        expect(page.locator('dialog[open]')).to_have_count(0)
        expect(premium).to_have_count(0)
        expect(free).to_be_visible()
        patch('users/' + uid + '/voucherUses/' + prefix + '-free', {'voucher': {'stringValue': prefix + '-free'}, 'uid': {'stringValue': uid}, 'createdAt': {'timestampValue': datetime.now(timezone.utc).isoformat()}})
        expect(free.get_by_role('button', name='Đã sử dụng', exact=True)).to_be_disabled()
        for width in [360, 390, 768, 1280]:
            page.set_viewport_size({'width': width, 'height': 844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        page.goto(base + '/uu-dai/mua-goi')
        buy = page.locator('.go-options button')
        expect(buy).to_have_count(2)
        for width in [320, 390, 768, 1440]:
            page.set_viewport_size({'width':width,'height':844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        page.set_viewport_size({'width':390,'height':844})
        buy.first.click()
        expect(page.locator('.go-pay')).to_contain_text('Đang chờ thanh toán')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        from urllib.parse import parse_qs, urlparse
        code = parse_qs(urlparse(page.url).query)['order'][0]
        event = dict(id=time.time_ns() // 1000, gateway='TestBank', accountNumber='000000', code=code, content=code, transferAmount=39000, transferType='in', transactionDate=(datetime.now(timezone.utc)+timedelta(hours=7)).strftime('%Y-%m-%d %H:%M:%S'))
        ack = page.request.post(base+'/api/payments?action=webhook', headers={'Authorization':'Apikey emulator-only-secret'}, data=event)
        assert ack.ok and ack.json() == {'success':True}
        expect(page.locator('.go-pay')).to_contain_text('Thanh toán thành công', timeout=12000)
        page.goto(base+'/uu-dai')
        expect(premium).to_be_visible()
        soon = (datetime.now(timezone.utc)+timedelta(seconds=3)).isoformat()
        patch('users/'+uid, {'premiumExpireAt':{'timestampValue':soon}}, ['premiumExpireAt'])
        expect(premium).to_have_count(0,timeout=6000)
        assert not errors, errors
        browser.close()
        print('PASS mobile Free/Premium shelf, filters, QR, expired disabled, live downgrade closes QR, no horizontal overflow or JS errors')
finally:
    server.terminate()
    server.wait(timeout=10)