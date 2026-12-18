"""Local-only browser checks; no production Firebase or Cloudinary calls."""
import os, subprocess, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
base = 'http://127.0.0.1:4196'
env = dict(os.environ, VITE_FIREBASE_API_KEY='', VITE_FIREBASE_PROJECT_ID='', VITE_FIREBASE_AUTH_DOMAIN='', VITE_FIREBASE_APP_ID='')
html = '''<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div>
<script type="module">
import RefreshRuntime from '/@react-refresh'; RefreshRuntime.injectIntoGlobalHook(window);
window.$RefreshReg$=()=>{}; window.$RefreshSig$=()=>(type)=>type; window.__vite_plugin_react_preamble_installed__=true;
const {default:React}=await import('/node_modules/.vite/deps/react.js');
const {default:ReactDOM}=await import('/node_modules/.vite/deps/react-dom_client.js');
const {DestinationSlideshow}=await import('/src/features/destinations/slideshow.tsx');
const {SlideshowEditor}=await import('/src/features/admin/slideshow-editor.tsx');
const {validateSlideshow}=await import('/src/lib/slideshow.ts');
await import('/src/index.css'); await import('/src/styles/cloud.css'); await import('/src/features/destinations/guide.css');
const h=React.createElement;
function App(){
 const [images,setImages]=React.useState([0,1,2].map((i)=>({url:'/guides/ly-son-'+i+'.webp',caption:'Image '+i,durationSec:[2,4,3][i]})));
 const [enabled,toggle]=React.useState(true),[busy,setBusy]=React.useState(false),[saved,save]=React.useState('');
 window.setTestImages=setImages;
 return h('main',{},h('section',{className:'guide container'},h(DestinationSlideshow,{place:{id:'test',name:'Test',slideshowImages:images,slideshowEnabled:enabled}})),
 h('section',{className:'cloud-form container'},h('form',{onSubmit:e=>{e.preventDefault();save(JSON.stringify(validateSlideshow(images)));}},
 h(SlideshowEditor,{images,enabled,busy,setBusy,change:setImages,toggle}),h('button',{type:'submit',disabled:busy},'Save test'))),h('output',{},saved));
}ReactDOM.createRoot(document.getElementById('root')).render(h(App));
</script></body></html>'''

server = subprocess.Popen(['node',str(root/'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4196','--strictPort'],env=env,cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for _ in range(100):
        try: urllib.request.urlopen(base,timeout=1).close(); break
        except OSError: time.sleep(.2)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        context = browser.new_context(service_workers='block')
        context.add_init_script("localStorage.setItem('qngo:language:v1','vi')")
        context.route('**/*',lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        context.route('**/__slideshow_test',lambda r:r.fulfill(content_type='text/html',body=html))
        # Stub only uploads, never send files to a real service.
        context.route('**/src/lib/cloud.ts',lambda r:r.fulfill(content_type='text/javascript',body="export async function upload(file){ if(file.name==='bad.png') throw Error('Test upload failure'); return '/guides/ly-son-0.webp'; }"))
        page=context.new_page(); errors=[];page.on('pageerror',lambda e:(errors.append(str(e)),print('Browser error:',e)))
        page.on('console',lambda message:print('Console:',message.text) if message.type=='error' else None)
        page.goto(base+'/__slideshow_test'); gallery=page.locator('.destination-slideshow'); image=gallery.locator('img')
        expect(image).to_have_attribute('alt','Image 0')
        expect(image).to_have_attribute('alt','Image 1',timeout=3500)
        page.wait_for_timeout(2200);expect(image).to_have_attribute('alt','Image 1')
        expect(image).to_have_attribute('alt','Image 2',timeout=3000)
        gallery.get_by_role('button',name='Tạm dừng ảnh').click();page.wait_for_timeout(3400);expect(image).to_have_attribute('alt','Image 2')
        gallery.get_by_role('button',name='Ảnh sau',exact=True).click();expect(image).to_have_attribute('alt','Image 0')
        gallery.get_by_role('button',name='Tự chạy ảnh').click();expect(image).to_have_attribute('alt','Image 1',timeout=3500)
        page.get_by_label('Tự động chuyển ảnh',exact=True).uncheck()
        page.get_by_label('Thời lượng ảnh 1 (giây)').fill('8')
        page.get_by_role('button',name='Đưa ảnh 1 xuống').click()
        expect(page.get_by_label('Thời lượng ảnh 2 (giây)')).to_have_value('8')
        page.get_by_role('button',name='Save test').click();expect(page.locator('output')).to_contain_text('"durationSec":8')
        page.get_by_label('Thời lượng ảnh 1 (giây)').fill('1')
        assert not page.get_by_label('Thời lượng ảnh 1 (giây)').evaluate('e=>e.checkValidity()')
        page.get_by_label('Thời lượng ảnh 1 (giây)').fill('4')
        page.get_by_label('Tải nhiều ảnh',exact=True).set_input_files([
            {'name':'one.png','mimeType':'image/png','buffer':b'test'}, {'name':'two.png','mimeType':'image/png','buffer':b'test'}])
        expect(page.locator('.slideshow-editor-item')).to_have_count(5)
        page.get_by_label('Tải nhiều ảnh',exact=True).set_input_files({'name':'bad.png','mimeType':'image/png','buffer':b'test'})
        expect(page.locator('.slideshow-editor > [role=status]')).to_contain_text('Test upload failure')
        expect(page.get_by_role('button',name='Save test')).to_be_enabled()
        for width in [1440,1024,768,390,320]:
            page.set_viewport_size({'width':width,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        page.screenshot(path=str(Path(os.environ.get('TEMP','.'))/'qngo-slideshow-mobile.png'),full_page=True)
        page.emulate_media(reduced_motion='reduce');page.reload();expect(image).to_have_attribute('alt','Image 0');page.wait_for_timeout(2500);expect(image).to_have_attribute('alt','Image 0')
        gallery.get_by_role('button',name='Tự chạy ảnh').click();expect(image).to_have_attribute('alt','Image 1',timeout=3500)
        page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_timeout(4500);expect(image).to_have_attribute('alt','Image 1')
        page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))")
        expect(image).to_have_attribute('alt','Image 2',timeout=5000)
        page.evaluate("window.setTestImages([{url:'/missing.webp',caption:'bad',durationSec:2},{url:'/guides/ly-son-0.webp',caption:'good',durationSec:2}])")
        expect(image).to_have_attribute('alt','good');expect(gallery.get_by_role('button')).to_have_count(0)
        page.evaluate('window.setTestImages([])');expect(gallery).to_contain_text('Chưa có ảnh')
        assert not errors,errors
        # Exercise the actual destination route with bundled fallback data, no Firebase.
        context.unroute('**/src/lib/cloud.ts')
        page.emulate_media(reduced_motion='no-preference')
        page.goto(base+'/diem-den/ly-son',wait_until='domcontentloaded')
        expect(gallery.locator('img')).to_have_attribute('src','/guides/ly-son-0.webp')
        expect(gallery.locator('img')).to_have_attribute('src','/guides/ly-son-1.webp',timeout=6500)
        for width in [1440,1024,768,390]:
            page.set_viewport_size({'width':width,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        page.screenshot(path=str(Path(os.environ.get('TEMP','.'))/'qngo-slideshow-page.png'),full_page=True)
        assert not errors,errors
        browser.close()
        print('PASS browser: individual durations, looping, pause/resume, manual controls, editor reorder/validation, multiple uploads/failure, reduced motion, broken/empty images, responsive widths 320–1440.')
finally:
    server.terminate();server.wait(timeout=10)