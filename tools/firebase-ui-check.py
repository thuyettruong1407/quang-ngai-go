"""Disposable Firebase demo project only. Run inside firebase emulators:exec."""
import json, os, subprocess, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

assert os.environ.get('FIRESTORE_EMULATOR_HOST') == '127.0.0.1:8080'
root = Path(__file__).resolve().parents[1]
base = 'http://127.0.0.1:4179'
env = dict(os.environ,VITE_FIREBASE_PROJECT_ID='demo-quangngai',VITE_FIREBASE_API_KEY='demo-only',VITE_FIREBASE_AUTH_DOMAIN='demo-quangngai.firebaseapp.com',VITE_FIREBASE_APP_ID='demo-app',VITE_FIREBASE_STORAGE_BUCKET='demo-quangngai.appspot.com',VITE_FIREBASE_EMULATORS='true')
server = subprocess.Popen(['node',str(root/'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4179','--strictPort'],env=env,cwd=root)
try:
    for i in range(100):
        try:
            urllib.request.urlopen(base,timeout=1).close();break
        except OSError: time.sleep(.2)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome');context=browser.new_context(viewport={'width':390,'height':844});page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base+'/admin',wait_until='domcontentloaded');expect(page.get_by_role('heading',name='Không có quyền quản trị')).to_be_visible()
        page.locator('header').get_by_role('button',name='Đăng nhập').click();dialog=page.locator('dialog[open]');dialog.get_by_text('Tạo tài khoản mới').click();email=f'mobile-{time.time_ns()}@example.test';dialog.get_by_label('Email').fill(email);dialog.get_by_label('Mật khẩu').fill('test-account-123');dialog.get_by_role('button',name='Đăng ký').click();expect(dialog).to_have_count(0)
        api='http://127.0.0.1:8080/v1/projects/demo-quangngai/databases/(default)/documents';headers={'Authorization':'Bearer owner','Content-Type':'application/json'}
        docs=json.load(urllib.request.urlopen(urllib.request.Request(api+'/users',headers=headers)))['documents'];uid=next(d['fields']['uid']['stringValue'] for d in docs if d['fields']['email']['stringValue']==email)
        urllib.request.urlopen(urllib.request.Request(api+'/users/'+uid+'?updateMask.fieldPaths=role',data=json.dumps({'fields':{'role':{'stringValue':'admin'}}}).encode(),headers=headers,method='PATCH')).close()
        expect(page.get_by_role('heading',name='Tổng quan',exact=True)).to_be_visible();page.get_by_role('button',name='Nhập dữ liệu mẫu',exact=False).click();expect(page.get_by_text('Đã nhập những bản ghi còn thiếu.')).to_be_visible(timeout=30000)
        page.goto(base+'/an-gi/don-co-luy',wait_until='domcontentloaded');page.get_by_label('Nhận xét').fill('Don nóng, bánh tráng giòn.');page.get_by_role('button',name='Lưu đánh giá').click();expect(page.get_by_text('5.0 ★ · 1 đánh giá')).to_be_visible();page.get_by_role('button',name='Sửa đánh giá').click();page.get_by_label('Điểm sao').select_option('4');page.get_by_role('button',name='Lưu đánh giá').click();expect(page.get_by_text('4.0 ★ · 1 đánh giá')).to_be_visible();assert not errors,errors
        # Change visibility in a second tab. Public map must update without reload.
        panel=page.context.new_page();panel.goto(base+'/admin',wait_until='domcontentloaded');panel.get_by_role('button',name='3. Quán & đối tác').click()
        page.goto(base+'/ban-do',wait_until='domcontentloaded');page.get_by_label('Địa danh').fill('Don Cô Lũy');expect(page.locator('.atlas-row')).to_have_count(1)
        panel.locator('.admin-row').filter(has_text='Don Cô Lũy').get_by_role('button',name='Sửa').click();panel.get_by_label('Công khai').uncheck();panel.get_by_role('button',name='Lưu thay đổi').click();expect(page.locator('.atlas-row')).to_have_count(0)
        browser.close();print('PASS Firebase mobile registration, role guard, live admin seed, review create/edit, admin visibility reflected on map')
finally:
    server.terminate();server.wait(timeout=10)