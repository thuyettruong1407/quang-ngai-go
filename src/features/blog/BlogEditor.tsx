import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Eye, Plus, Send, Trash2 } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import { db } from '../../lib/firebase'
import { useSession } from '../../lib/session'
import { upload } from '../../lib/cloud'
import { Account } from '../auth/account'
import { alignments, colors, emptyDraft, fonts, kinds, makeBlock, maxBlocks, regions, regionName, sizes, validDraft, widths, type Block, type Draft } from './model'
import { BlogContent } from './BlogContent'
import { submitBlog } from './store'

type Saved = { id: string; draft: Draft }
function readDraft(key: string, author: string): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (raw && /^[\w-]{1,128}$/.test(raw.id) && validDraft(raw.draft, false)) return raw
  } catch { /* Storage unavailable or corrupt: start an empty in-memory draft. */ }
  return { id: crypto.randomUUID(), draft: emptyDraft(author) }
}

export default function BlogEditor() {
  const { lang } = useLocale(), { profile, loading } = useSession()
  if (loading) return <p className="container">{lang === 'vi' ? 'Đang tải…' : 'Loading…'}</p>
  if (!db || !profile || profile.locked) return <section className="container blog-page"><h1>{lang === 'vi' ? 'Đăng nhập để viết bài' : 'Sign in to write'}</h1>
    <Account /><Link to="/blog">← Blog</Link></section>
  return <Editor key={profile.uid} uid={profile.uid} name={profile.displayName} email={profile.email} />
}
function Editor({ uid, name, email }: { uid: string; name: string; email: string }) {
  const { lang } = useLocale(), vi = lang === 'vi'
  const key = `qngo:blog-draft:v1:${db?.app.options.projectId}:${uid}`
  const [saved, set] = useState(() => readDraft(key, name))
  const { draft, id } = saved
  const [message, status] = useState(''), [busy, work] = useState(false), [preview, show] = useState(false), [sent, done] = useState(false)
  const [kind, setKind] = useState<Block['type']>('text')
  const [durable, stored] = useState(true)
  const lock = useRef(false)
  const labels = vi ? ['Đoạn chữ', 'Tiêu đề', 'Trích dẫn', 'Danh sách', 'Hình ảnh', 'Video'] : ['Text', 'Heading', 'Quote', 'Bullet list', 'Image', 'Video']
  useEffect(() => {
    if (sent) return
    const timer = setTimeout(() => {
      try { localStorage.setItem(key, JSON.stringify(saved)); stored(true) }
      catch { stored(false) }
    }, 300)
    return () => clearTimeout(timer)
  }, [saved, key, sent])
  useEffect(() => {
    const prevent = (e: BeforeUnloadEvent) => { if (!sent) e.preventDefault() }
    window.addEventListener('beforeunload', prevent)
    return () => window.removeEventListener('beforeunload', prevent)
  }, [sent])
  function change(patch: Partial<Draft>) { set(s => ({ ...s, draft: { ...s.draft, ...patch } })); show(false); status('') }
  function block(index: number, patch: Partial<Block>) { change({ contentBlocks: draft.contentBlocks.map((b, i) => i === index ? { ...b, ...patch } : b) }) }
  function move(index: number, by: number) {
    const list = draft.contentBlocks.slice(); list.splice(index + by, 0, ...list.splice(index, 1)); change({ contentBlocks: list })
  }
  async function submit() {
    if (lock.current) return
    if (!validDraft(draft)) { status(vi ? 'Nhập tên, tiêu đề, tóm tắt và nội dung. Media phải dùng URL HTTPS hợp lệ.' : 'Enter author, title, summary and content. Use valid HTTPS media URLs.'); return }
    lock.current = true; work(true); status('')
    try {
      await submitBlog(id, draft, uid, email)
      done(true)
      try { localStorage.removeItem(key) } catch { /* Submitted successfully; storage may be blocked. */ }
    } catch { status(vi ? 'Chưa gửi được. Bản nháp vẫn còn; kiểm tra mạng và thử lại.' : 'Not submitted. Your draft is kept; check your connection and retry.') }
    finally { lock.current = false; work(false) }
  }
  if (sent) return <section className="container blog-page"><div className="blog-hero"><h1>{vi ? 'Đang chờ Admin duyệt' : 'Awaiting approval'}</h1>
    <p>{vi ? 'Bài chưa công khai. Bạn có thể theo dõi trạng thái và ghi chú tại Bài của tôi.' : 'Your post is not public yet. Track its status and review notes in My posts.'}</p>
    <Link to="/blog/bai-cua-toi">{vi ? 'Bài của tôi →' : 'My posts →'}</Link></div></section>
  return <section className="container blog-page blog-editor">
    <Link to="/blog">← {vi ? 'Blog Du lịch' : 'Travel blog'}</Link>
    <header className="editor-intro">
    <h1>{vi ? 'Kể một câu chuyện Quảng Ngãi' : 'Tell a Quảng Ngãi story'}</h1>
    <p>{vi ? 'Mỗi khối có định dạng riêng. Có thể viết VI, EN hoặc cả hai; ngôn ngữ còn trống sẽ dùng nội dung đã nhập.' : 'Style each block separately. Write in VI, EN or both; missing translations use the available text.'}</p>
    <small role="status">{durable ? (vi ? 'Bản nháp tự lưu trên thiết bị này.' : 'Draft autosaves on this device.') : (vi ? 'Không lưu được trên thiết bị. Giữ trang mở để tránh mất bản nháp.' : 'Device storage unavailable. Keep this page open to preserve your draft.')}</small>
    </header>
    <fieldset disabled={busy}>
      <div className="blog-fields"><label>{vi ? 'Tên tác giả công khai' : 'Public author name'}<input maxLength={100} value={draft.authorName} onChange={e => change({ authorName: e.target.value })} /></label>
        <label>{vi ? 'Khu vực / chủ đề' : 'Region / topic'}<select value={draft.region} onChange={e => change({ region: e.target.value as Draft['region'] })}>{regions.map(r => <option key={r} value={r}>{regionName(r, vi)}</option>)}</select></label></div>
      <div className="blog-fields">{(['Vi','En'] as const).map(code => <div className="blog-language" key={code}>
        <label>{vi ? 'Tiêu đề' : 'Title'} ({code.toUpperCase()})<input maxLength={140} value={draft[`title${code}`]} onChange={e => change({ [`title${code}`]: e.target.value })} /></label>
        <label>{vi ? 'Tóm tắt' : 'Summary'} ({code.toUpperCase()})<textarea maxLength={400} rows={3} value={draft[`summary${code}`]} onChange={e => change({ [`summary${code}`]: e.target.value })} /></label>
      </div>)}</div>
      {draft.contentBlocks.map((b, index) => <section className="blog-block-editor" key={b.id}>
        <div className="blog-row"><h2>{index + 1}. {labels[kinds.indexOf(b.type)]}</h2><div className="blog-row">
          <button type="button" aria-label={vi ? 'Lên' : 'Move up'} disabled={!index} onClick={() => move(index, -1)}><ArrowUp /></button>
          <button type="button" aria-label={vi ? 'Xuống' : 'Move down'} disabled={index === draft.contentBlocks.length - 1} onClick={() => move(index, 1)}><ArrowDown /></button>
          <button type="button" aria-label={vi ? 'Xóa khối' : 'Delete block'} onClick={() => { if (confirm(vi ? 'Xóa khối này?' : 'Delete this block?')) change({ contentBlocks: draft.contentBlocks.filter((_, i) => i !== index) }) }}><Trash2 /></button>
        </div></div>
        {b.type === 'image' || b.type === 'video' ? <>
          <div className="blog-fields"><label>URL (HTTPS{b.type === 'video' ? ' / YouTube' : ''})<input type="url" maxLength={2048} value={b.url} onChange={e => block(index, { url: e.target.value.trim() })} /></label>
            <label>{vi ? 'Tải lên Cloudinary' : 'Upload to Cloudinary'} · {b.type === 'video' ? 'MP4/WebM ≤ 50 MB' : 'JPEG/PNG/WebP ≤ 5 MB'}
              <input type="file" accept={b.type === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'} onChange={async e => {
                const file = e.target.files?.[0]; e.target.value = ''; if (!file) return
                work(true); status(vi ? 'Đang tải lên…' : 'Uploading…')
                try { block(index, { url: await upload(file, `blogs/${uid}`, b.type === 'video' ? 'video' : false) }) }
                catch { status(vi ? 'Tải lên thất bại. Kiểm tra tệp, mạng và cấu hình Cloudinary.' : 'Upload failed. Check file, connection and Cloudinary configuration.') }
                finally { work(false) }
              }} /></label></div>
          <label>{vi ? 'Kích thước media' : 'Media width'}<select value={b.width} onChange={e => block(index, { width: e.target.value as Block['width'] })}>{widths.map((w,i) => <option value={w} key={w}>{(vi ? ['Gọn', 'Rộng', 'Toàn khung'] : ['Compact', 'Wide', 'Full'])[i]}</option>)}</select></label>
          <div className="blog-fields">{(['Vi','En'] as const).map(code => <label key={code}>{vi ? 'Chú thích' : 'Caption'} ({code.toUpperCase()})<input maxLength={240} value={b[`caption${code}`]} onChange={e => block(index, { [`caption${code}`]: e.target.value })} /></label>)}</div>
        </> : <>
          <div className="blog-format">
            <label>Font<select value={b.font} onChange={e => block(index, { font: e.target.value as Block['font'] })}>{Object.keys(fonts).map(f => <option key={f}>{f}</option>)}</select></label>
            <label>{vi ? 'Cỡ chữ' : 'Size'}<select value={b.size} onChange={e => block(index, { size: e.target.value as Block['size'] })}>{Object.keys(sizes).map((s,i) => <option key={s} value={s}>{(vi ? ['Nhỏ · 14','Thường · 16','Lớn · 20','Rất lớn · 26'] : ['Small · 14','Normal · 16','Large · 20','XL · 26'])[i]}</option>)}</select></label>
            <label>{vi ? 'Căn lề' : 'Alignment'}<select value={b.align} onChange={e => block(index, { align: e.target.value as Block['align'] })}>{alignments.map((a,i) => <option key={a} value={a}>{(vi ? ['Trái','Giữa','Phải','Đều'] : ['Left','Center','Right','Justify'])[i]}</option>)}</select></label>
            <label>{vi ? 'Màu chữ' : 'Text color'}<select value={b.color} onChange={e => block(index, { color: e.target.value as Block['color'] })}>{Object.keys(colors).map((c,i) => <option key={c} value={c}>{(vi ? ['Xanh lá','Than đậm','Xanh biển'] : ['Leaf','Ink','Sea'])[i]}</option>)}</select></label>
            {(['bold','italic','underline'] as const).map((f,i) => <label className="blog-check" key={f}><input type="checkbox" checked={b[f]} onChange={e => block(index, { [f]: e.target.checked })} />{(vi ? ['Đậm','Nghiêng','Gạch chân'] : ['Bold','Italic','Underline'])[i]}</label>)}
          </div>
          <div className="blog-fields">{(['Vi','En'] as const).map(code => <label key={code}>{vi ? 'Nội dung' : 'Content'} ({code.toUpperCase()})<textarea rows={5} maxLength={5000} value={b[`text${code}`]} onChange={e => block(index, { [`text${code}`]: e.target.value })} /></label>)}</div>
          {b.type === 'bullet' && <small>{vi ? 'Mỗi dòng là một mục danh sách.' : 'One list item per line.'}</small>}
        </>}
      </section>)}
      <div className="blog-row"><select aria-label={vi ? 'Loại khối mới' : 'New block type'} value={kind} onChange={e => setKind(e.target.value as Block['type'])}>{kinds.map((k,i) => <option key={k} value={k}>{labels[i]}</option>)}</select>
        <button type="button" disabled={draft.contentBlocks.length >= maxBlocks} onClick={() => change({ contentBlocks: [...draft.contentBlocks, makeBlock(kind)] })}><Plus />{vi ? 'Thêm khối' : 'Add block'} · {draft.contentBlocks.length}/{maxBlocks}</button></div>
      <div className="blog-row"><button type="button" onClick={() => show(!preview)}><Eye />{vi ? 'Xem trước bài viết' : 'Preview article'}</button>
        <button type="button" className="blog-primary" onClick={submit}><Send />{vi ? 'Gửi bài chờ duyệt' : 'Submit for approval'}</button></div>
    </fieldset>
    <p role="status">{busy && !message ? (vi ? 'Đang gửi…' : 'Submitting…') : message}</p>
    {preview && <section className="blog-preview"><BlogContent draft={draft} /></section>}
  </section>
}