"""Run inside Firebase demo auth/firestore emulators. Cloudinary and media are mocked."""
import json, os, subprocess, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
assert os.getenv('FIRESTORE_EMULATOR_HOST') == '127.0.0.1:8080'
assert os.getenv('FIREBASE_AUTH_EMULATOR_HOST') == '127.0.0.1:9099'
root=Path(__file__).resolve().parents[1];base='http://127.0.0.1:4188'
env=dict(os.environ,VITE_FIREBASE_PROJECT_ID='demo-quangngai',VITE_FIREBASE_API_KEY='demo-only',VITE_FIREBASE_AUTH_DOMAIN='demo-quangngai.firebaseapp.com',VITE_FIREBASE_APP_ID='demo-app',VITE_FIREBASE_EMULATORS='true',VITE_CLOUDINARY_CLOUD_NAME='demo',VITE_CLOUDINARY_UPLOAD_PRESET='demo')
api='http://127.0.0.1:8080/v1/projects/demo-quangngai/databases/(default)/documents';headers={'Authorization':'Bearer owner','Content-Type':'application/json'}
server=subprocess.Popen(['node',str(root/'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4188','--strictPort'],cwd=root,env=env)
try:
 with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
  clip=Path(tmp)/'clip.webm';subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','color=c=blue:s=320x180:d=2','-c:v','libvpx',str(clip)],check=True)
  for _ in range(90):
   try: urllib.request.urlopen(base,timeout=1).close();break
   except OSError: time.sleep(.2)
  browser=pw.chromium.launch(channel='chrome');errors=[]
  def context():
   c=browser.new_context(viewport={'width':1280,'height':900});c.add_init_script("localStorage.setItem('qngo:language:v1','en')")
   c.route('https://blog.test/photo.webp',lambda r:r.fulfill(path=root/'public/guides/my-khe-0.webp',content_type='image/webp'))
   c.route('https://blog.test/clip.webm',lambda r:r.fulfill(path=clip,content_type='video/webm'))
   c.route('https://www.youtube-nocookie.com/**',lambda r:r.fulfill(body='YouTube test embed'))
   c.route('https://api.cloudinary.com/v1_1/demo/image/upload',lambda r:r.fulfill(json={'secure_url':'https://blog.test/photo.webp'}))
   c.route('https://api.cloudinary.com/v1_1/demo/video/upload',lambda r:r.fulfill(json={'secure_url':'https://blog.test/clip.webm'}))
   p=c.new_page();p.set_default_timeout(15000);p.on('pageerror',lambda e:errors.append(str(e)));return c,p
  writer,page=context();public,reader=context();admin,panel=context()
  def register(p,name):
   p.goto(base+'/blog/viet-bai',wait_until='domcontentloaded');p.locator('header').get_by_role('button',name='Sign in',exact=True).click()
   dialog=p.locator('dialog[open]');dialog.get_by_role('button',name='Create a new account').click()
   email=f'{name}-{time.time_ns()}@example.test';dialog.get_by_label('Email').fill(email);dialog.locator('input[type=password]').fill('emulator-only-123');dialog.get_by_role('button',name='Sign up',exact=True).click();expect(dialog).to_have_count(0)
   expect(p.locator('.blog-editor')).to_be_visible();return email
  register(page,'writer');editor=page.locator('.blog-editor')
  editor.get_by_label('Public author name').fill('Travel author')
  editor.get_by_label('Title (VI)').fill('Chuyện biển xanh');editor.get_by_label('Title (EN)').fill('A blue coast story')
  editor.get_by_label('Summary (VI)').fill('Một hành trình');editor.get_by_label('Summary (EN)').fill('A journey to the coast')
  block=page.locator('.blog-block-editor').first
  block.get_by_label('Content (VI)').fill('Nội dung tiếng Việt');block.get_by_label('Content (EN)').fill('First paragraph')
  block.get_by_role('combobox',name='Font').select_option('serif');block.get_by_role('combobox',name='Size').select_option('large');block.get_by_label('Bold',exact=True).check()
  def add(kind):
   editor.get_by_label('New block type').select_option(kind);editor.get_by_role('button',name='Add block').click();return page.locator('.blog-block-editor').last
  b=add('quote');b.get_by_label('Content (EN)').fill('A memorable coast');b.get_by_role('combobox',name='Font').select_option('mono');b.get_by_role('combobox',name='Size').select_option('xlarge');b.get_by_label('Italic',exact=True).check()
  b=add('image');b.locator('input[type=file]').set_input_files(root/'public/guides/my-khe-0.webp');expect(b.locator('input[type=url]')).to_have_value('https://blog.test/photo.webp');b.get_by_label('Caption (EN)').fill('A coastal view')
  b=add('video');b.locator('input[type=file]').set_input_files(clip);expect(b.locator('input[type=url]')).to_have_value('https://blog.test/clip.webm')
  b=add('video');b.locator('input[type=url]').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
  page.wait_for_timeout(500);page.reload(wait_until='domcontentloaded');expect(editor.get_by_label('Title (EN)')).to_have_value('A blue coast story')
  editor.get_by_role('button',name='Preview article').click();preview=page.locator('.blog-preview')
  expect(preview.locator('video')).to_have_attribute('preload','metadata');expect(preview.locator('iframe')).to_have_attribute('src','https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
  assert preview.get_by_text('First paragraph',exact=True).evaluate("e=>getComputedStyle(e).fontSize === '20px' && getComputedStyle(e).fontFamily.includes('Georgia')")
  assert preview.locator('blockquote').evaluate("e=>getComputedStyle(e).fontStyle === 'italic' && getComputedStyle(e).fontFamily.includes('Consolas')")
  editor.get_by_role('button',name='Submit for approval').click();expect(page.get_by_role('heading',name='Awaiting approval')).to_be_visible()
  page.locator('a[href="/blog/bai-cua-toi"]').click();card=page.locator('.blog-card');expect(card).to_have_count(1);post_url=card.locator('a').get_attribute('href')
  reader.goto(base+'/blog',wait_until='domcontentloaded');expect(reader.locator('.blog-empty')).to_be_visible();expect(reader.locator('.blog-card')).to_have_count(0)
  reader.goto(base+post_url,wait_until='domcontentloaded');expect(reader.get_by_role('alert')).to_be_visible();expect(reader.locator('.blog-prose')).to_have_count(0)
  email=register(panel,'admin')
  users=json.load(urllib.request.urlopen(urllib.request.Request(api+'/users',headers=headers)))['documents'];uid=next(d['fields']['uid']['stringValue'] for d in users if d['fields']['email']['stringValue']==email)
  urllib.request.urlopen(urllib.request.Request(api+'/users/'+uid+'?updateMask.fieldPaths=role',data=json.dumps({'fields':{'role':{'stringValue':'admin'}}}).encode(),headers=headers,method='PATCH')).close()
  panel.goto(base+'/admin',wait_until='domcontentloaded');panel.get_by_role('button',name='9. Travel blog moderation',exact=True).click();review=panel.locator('.blog-review');expect(review).to_have_count(1)
  review.get_by_role('button',name='Preview full story').click();expect(review.locator('video')).to_have_count(1);expect(review.locator('iframe')).to_have_count(1)
  reader.goto(base+'/blog',wait_until='domcontentloaded');review.get_by_role('button',name='Approve',exact=True).click();expect(reader.locator('.blog-card')).to_have_count(1)
  reader.locator('.blog-card a').click();expect(reader.locator('.blog-prose')).to_be_visible();expect(reader.locator('video')).to_have_attribute('controls','');expect(reader.locator('.blog-prose img')).to_be_visible()
  reader.locator('.locale-switch [lang=vi]').click();expect(reader.locator('.blog-prose h1')).to_have_text('Chuyện biển xanh');expect(reader.locator('.blog-prose')).to_contain_text('Nội dung tiếng Việt')
  for w in [375,768,1440]:
   reader.set_viewport_size({'width':w,'height':900});assert reader.evaluate('document.documentElement.scrollWidth <= innerWidth'),w
  panel.locator('.blog-admin').get_by_role('combobox',name='Status').select_option('approved');expect(review).to_have_count(1)
  review.get_by_label('Note to author').fill('Add verified sources');review.get_by_role('button',name='Reject',exact=True).click();expect(reader.locator('.blog-prose')).to_have_count(0);expect(page.locator('.blog-review-note')).to_contain_text('Add verified sources')
  panel.locator('.blog-admin').get_by_role('combobox',name='Status').select_option('rejected');panel.on('dialog',lambda d:d.accept());review.get_by_role('button',name='Delete',exact=True).click();expect(page.locator('.blog-card')).to_have_count(0)
  assert not errors,errors
  print('PASS draft restore, fonts/sizes, mocked media uploads, video/YouTube, preview, pending privacy, admin approval/rejection/delete, live public rendering, private note, VI/EN, mobile')
  browser.close()
finally: server.terminate();server.wait(timeout=10)