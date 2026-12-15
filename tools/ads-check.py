"""Run within firebase emulators:exec --project demo-quangngai --only auth,firestore."""
import json, os, subprocess, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

assert os.getenv('FIRESTORE_EMULATOR_HOST') == '127.0.0.1:8080'
assert os.getenv('FIREBASE_AUTH_EMULATOR_HOST') == '127.0.0.1:9099'
root = Path(__file__).resolve().parents[1]
base = 'http://127.0.0.1:4186'
env = dict(os.environ, VITE_FIREBASE_PROJECT_ID='demo-quangngai', VITE_FIREBASE_API_KEY='demo-only',
           VITE_FIREBASE_AUTH_DOMAIN='demo-quangngai.firebaseapp.com', VITE_FIREBASE_APP_ID='demo-app',
           VITE_FIREBASE_EMULATORS='true', VITE_CLOUDINARY_CLOUD_NAME='demo', VITE_CLOUDINARY_UPLOAD_PRESET='demo')
api = 'http://127.0.0.1:8080/v1/projects/demo-quangngai/databases/(default)/documents'
headers = {'Authorization': 'Bearer owner', 'Content-Type': 'application/json'}
server = subprocess.Popen(['node', str(root/'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '4186', '--strictPort'], env=env, cwd=root)
try:
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
        clip = Path(folder)/'clip.webm'
        subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','color=c=green:s=320x180:d=2','-c:v','libvpx',str(clip)], check=True)
        for _ in range(80):
            if server.poll() is not None: raise RuntimeError('Vite stopped')
            try:
                urllib.request.urlopen(base, timeout=1).close()
                break
            except OSError: time.sleep(.2)
        browser = pw.chromium.launch(channel='chrome')
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
        ctx.add_init_script("localStorage.setItem('qngo:language:v1','vi')")
        ctx.route('https://ads.test/photo.webp', lambda r: r.fulfill(path=root/'public/guides/my-khe-0.webp',content_type='image/webp'))
        ctx.route('https://ads.test/clip.webm', lambda r: r.fulfill(path=clip,content_type='video/webm'))
        ctx.route('https://ads.test/visit', lambda r: r.fulfill(body='test destination',content_type='text/plain'))
        ctx.route('https://api.cloudinary.com/v1_1/demo/video/upload', lambda r: r.fulfill(json={'secure_url':'https://ads.test/clip.webm'}))
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(12000)
        def button(name): return page.get_by_role('button', name=name, exact=True)
        def save():
            page.locator('.ads-save').click()
            expect(page.get_by_text('Đã lưu trên Firestore.')).to_be_visible(timeout=10000)
        page.goto(base+'/admin',wait_until='domcontentloaded')
        expect(page.get_by_role('heading',name='Không có quyền quản trị')).to_be_visible(timeout=15000)
        page.locator('header').get_by_role('button',name='Đăng nhập').first.click()
        dialog=page.locator('dialog[open]')
        dialog.get_by_text('Tạo tài khoản mới').click()
        email=f'playlist-{time.time_ns()}@example.test'
        dialog.get_by_label('Email').fill(email)
        dialog.get_by_label('Mật khẩu').fill('test-account-123')
        dialog.get_by_role('button',name='Đăng ký').click()
        expect(dialog).to_have_count(0,timeout=10000)
        users=json.load(urllib.request.urlopen(urllib.request.Request(api+'/users',headers=headers)))['documents']
        uid=next(d['fields']['uid']['stringValue'] for d in users if d['fields']['email']['stringValue']==email)
        urllib.request.urlopen(urllib.request.Request(api+'/users/'+uid+'?updateMask.fieldPaths=role',data=json.dumps({'fields':{'role':{'stringValue':'admin'}}}).encode(),headers=headers,method='PATCH')).close()
        button('8. Quản lý Quảng cáo').click()
        page.get_by_label('Bật quảng cáo').check()
        page.get_by_label('Lặp lại').uncheck()
        page.get_by_role('combobox', name='Vị trí').select_option('inline')
        button('Thêm quảng cáo').click()
        page.get_by_label('URL ảnh').fill('https://ads.test/photo.webp')
        page.get_by_label('Link đích').fill('https://ads.test/visit')
        page.get_by_label('Tiêu đề (VI)').fill('Biển Mỹ Khê')
        page.get_by_label('Tiêu đề (EN)').fill('My Khe Beach')
        button('Thêm quảng cáo').click()
        page.get_by_label('Loại nội dung').select_option('video')
        page.get_by_label('Thời gian (giây)').fill('10')
        page.locator('.ads-fields input[type=file]').set_input_files(clip)
        expect(page.get_by_label('Video URL')).to_have_value('https://ads.test/clip.webm')
        button('Lên').last.click()
        button('Xuống').first.click()
        button('Chạy thử Playlist').click()
        page.mouse.move(1,1)
        ad = page.locator('.ad-player')
        expect(ad.locator('img')).to_be_visible()
        expect(ad.locator('a')).to_have_attribute('target','_blank')
        assert not json.load(urllib.request.urlopen(urllib.request.Request(api+'/settings',headers=headers))).get('documents')
        save()
        raw=json.load(urllib.request.urlopen(urllib.request.Request(api+'/settings/ads_config',headers=headers)))['fields']
        assert [int(item['mapValue']['fields']['durationSeconds']['integerValue']) for item in raw['items']['arrayValue']['values']] == [5,10]
        print('PASS preview before save, mocked Cloudinary video, admin Firestore write and order')
        public = browser.new_context(viewport={'width':390,'height':844})
        public.add_init_script("localStorage.setItem('qngo:language:v1','en')")
        public.route('https://ads.test/photo.webp',lambda r:r.fulfill(path=root/'public/guides/my-khe-0.webp',content_type='image/webp'))
        public.route('https://ads.test/clip.webm',lambda r:r.fulfill(path=clip,content_type='video/webm'))
        public.route('https://ads.test/visit',lambda r:r.fulfill(body='ok'))
        home=public.new_page()
        home.on('pageerror',lambda e: errors.append(str(e)))
        home.goto(base,wait_until='domcontentloaded')
        player=home.locator('.ad-player')
        expect(player.get_by_text('My Khe Beach')).to_be_visible(timeout=10000)
        start=time.monotonic()
        player.hover()
        home.wait_for_timeout(1200)
        with home.expect_popup() as popup: player.locator('strong').click()
        assert popup.value.url=='https://ads.test/visit'
        popup.value.close()
        home.bring_to_front()
        home.mouse.move(1,1)
        expect(player.locator('video')).to_be_visible(timeout=7500)
        transition=time.monotonic()
        assert 5.9 < transition-start < 8,transition-start
        assert player.locator('video').evaluate('v=>v.muted && v.playsInline && v.loop')
        expect(player).to_have_count(0,timeout=13000)
        assert 10 <= time.monotonic()-transition < 12
        print('PASS anonymous Firestore read, EN mobile, link popup, hover, 5s image, 10s video, auto-hide')
        page.bring_to_front()
        page.get_by_role('combobox', name='Vị trí').select_option('both')
        page.get_by_label('Lặp lại').check()
        page.get_by_label('Chạy hết thời lượng video').check()
        save()
        home.bring_to_front()
        home.wait_for_timeout(500)
        expect(player).to_have_count(0)
        home.set_viewport_size({'width':1440,'height':900})
        expect(player).to_have_count(2)
        left, right=player.first.bounding_box(),player.last.bounding_box()
        main=home.locator('.postcard').bounding_box()
        assert left['x']+left['width'] <= main['x'] and right['x'] >= main['x']+main['width']
        player.first.get_by_label('Next ad').click()
        home.mouse.move(1,1)
        expect(player.locator('video')).to_have_count(2)
        home.wait_for_function("document.querySelector('.ad-player video')?.currentTime > 0.1",timeout=3000)
        assert not player.first.locator('video').evaluate('v=>v.loop')
        expect(player.locator('img')).to_have_count(2,timeout=4500)
        player.first.get_by_label('Close',exact=True).click()
        expect(player).to_have_count(0)
        assert home.evaluate("JSON.parse(localStorage.getItem('qngo:ads:v1:demo-quangngai')).placement") == 'both'
        ctx.set_offline(True)
        page.get_by_label('Bật quảng cáo').uncheck()
        page.locator('.ads-save').click()
        expect(page.get_by_text('Chưa có xác nhận từ Firestore.',exact=False)).to_be_visible(timeout=9000)
        page.wait_for_function("JSON.parse(localStorage.getItem('qngo:ads:v1:demo-quangngai')).enabled === false")
        ctx.set_offline(False)
        home.wait_for_function("JSON.parse(localStorage.getItem('qngo:ads:v1:demo-quangngai')).enabled === false",timeout=15000)
        print('PASS offline local copy and queued Firestore write after reconnect')
        assert not errors,errors
        print('PASS live update, mobile hiding, safe desktop margins, manual next, video ended, loop, close')
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=10)