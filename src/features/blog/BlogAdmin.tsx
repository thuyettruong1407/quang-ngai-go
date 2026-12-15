import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../lib/locale'
import { useSession } from '../../lib/session'
import { BlogContent } from './BlogContent'
import { localized, statusName, type Blog, type Status } from './model'
import { moderateBlog, useBlogs, useNote } from './store'

function Review({ post }: { post: Blog }) {
  const { lang } = useLocale(), vi = lang === 'vi', { profile } = useSession()
  const savedNote = useNote(post.id, profile?.uid ?? '')
  const [note, setNote] = useState<string>(), [open, show] = useState(false), [busy, work] = useState(false), [error, fail] = useState(false)
  async function act(status: Status | 'delete') {
    if (status === 'delete' && !confirm(vi ? 'Xóa vĩnh viễn bài viết này?' : 'Permanently delete this story?')) return
    work(true); fail(false)
    try { await moderateBlog(post.id, status, note ?? savedNote) }
    catch { fail(true) }
    finally { work(false) }
  }
  return <article className="blog-review">
    <small>{statusName(post.status,vi)} · {post.authorName}</small><h3>{localized(post.titleVi,post.titleEn,lang)}</h3>
    <button type="button" aria-expanded={open} onClick={() => show(!open)}>{vi ? 'Xem trước đầy đủ' : 'Preview full story'}</button>
    {open && <BlogContent draft={post} />}
    <fieldset disabled={busy}><label>{vi ? 'Ghi chú cho tác giả' : 'Note to author'}<textarea maxLength={500} value={note ?? savedNote} onChange={e => setNote(e.target.value)} /></label>
      <div className="blog-row">
        <button type="button" className="blog-primary" disabled={post.status === 'approved'} onClick={() => act('approved')}>{vi ? 'Phê duyệt' : 'Approve'}</button>
        <button type="button" disabled={!(note ?? savedNote).trim()} onClick={() => act('rejected')}>{vi ? 'Từ chối' : 'Reject'}</button>
        <button type="button" disabled={post.status !== 'approved'} onClick={() => act('pending')}>{vi ? 'Gỡ bài' : 'Unpublish'}</button>
        <button type="button" onClick={() => act('delete')}>{vi ? 'Xóa bài' : 'Delete'}</button>
      </div></fieldset>
    {error && <p role="alert">{vi ? 'Không cập nhật được. Kiểm tra kết nối, ghi chú và quyền quản trị.' : 'Update failed. Check connection, note and admin access.'}</p>}
  </article>
}
export function BlogAdmin() {
  const { lang } = useLocale(), vi = lang === 'vi', { profile } = useSession()
  const [filter, setFilter] = useState('pending'), [count, setCount] = useState(12)
  const { rows, loading, error, more } = useBlogs('admin', profile?.uid, filter, count)
  return <div className="blog-page blog-admin"><div className="blog-row"><label>{vi ? 'Trạng thái' : 'Status'}<select value={filter} onChange={e => { setFilter(e.target.value); setCount(12) }}>
    <option value="all">{vi ? 'Tất cả' : 'All'}</option>{(['pending','approved','rejected'] as const).map(s => <option key={s} value={s}>{statusName(s,vi)}</option>)}</select></label>
    <Link to="/blog/viet-bai">{vi ? 'Viết bài mới →' : 'Write a story →'}</Link></div>
    {(loading || error) && <p role="status">{vi ? 'Đang chờ kết nối máy chủ…' : 'Waiting for server connection…'}</p>}
    {!loading && !error && !rows.length && <p>{vi ? 'Không có bài ở trạng thái này.' : 'No stories in this status.'}</p>}
    {rows.map(p => <Review key={p.id} post={p} />)}
    {more && <button type="button" onClick={() => setCount(count + 12)}>{vi ? 'Tải thêm' : 'Load more'}</button>}
  </div>
}