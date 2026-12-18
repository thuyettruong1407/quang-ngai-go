import { useState } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'
import { BookOpen, Film, PenLine, Share2 } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import { useSession } from '../../lib/session'
import { normalizeVietnamese } from '../../lib/search'
import { Account } from '../auth/account'
import { BlogContent } from './BlogContent'
import BlogEditor from './BlogEditor'
import { https, localized, regionName, regions, statusName, type Blog } from './model'
import { useBlog, useBlogs, useNote } from './store'

function ReviewNote({ post }: { post: Blog }) {
  const { profile } = useSession(), { lang } = useLocale()
  const allowed = !!profile && (profile.uid === post.authorUid || profile.role === 'admin')
  const note = useNote(post.id, allowed ? profile.uid : '')
  return allowed ? <aside className="blog-review-note"><b>{statusName(post.status, lang === 'vi')}</b>{note && <p>{note}</p>}</aside> : null
}

export function BlogList({ mine = false }: { mine?: boolean }) {
  const { lang } = useLocale(), vi = lang === 'vi', { profile, loading: sessionLoading } = useSession()
  const [count, more] = useState(12), [search, setSearch] = useState(''), [region, setRegion] = useState('')
  const { rows, error, loading, more: hasMore } = useBlogs(mine ? 'mine' : 'public', mine ? profile?.uid : '', 'all', count)
  const query = normalizeVietnamese(search)
  const visible = rows.filter(p => (!region || p.region === region) && normalizeVietnamese([p.titleVi,p.titleEn,p.summaryVi,p.summaryEn,p.authorName].join(' ')).includes(query))
  if (mine && !profile) return <section className="container blog-page"><h1>{vi ? 'Bài của tôi' : 'My posts'}</h1>{sessionLoading ? <p>{vi ? 'Đang tải…' : 'Loading…'}</p> : <Account />}<Link to="/blog">← Blog</Link></section>
  return <section className="container blog-page">
    <header className="blog-hero"><div><span className="blog-eyebrow">QUẢNG NGÃI GO · {vi ? 'CHUYỆN ĐƯỜNG XA' : 'TRAVEL STORIES'}</span>
      <h1>{mine ? (vi ? 'Bài của tôi' : 'My posts') : (vi ? 'Blog Du lịch' : 'Travel blog')}</h1>
      <p>{vi ? 'Một miền đất, nhiều câu chuyện. Đọc, cảm nhận và chia sẻ hành trình của bạn.' : 'One destination, many stories. Read, discover and share your journey.'}</p></div>
      <div className="blog-row"><Link className="blog-primary" to="/blog/viet-bai"><PenLine />{vi ? 'Viết bài Blog' : 'Write a story'}</Link>
        <Link to={mine ? '/blog' : '/blog/bai-cua-toi'}>{mine ? (vi ? 'Tất cả bài viết' : 'All stories') : (vi ? 'Bài của tôi' : 'My posts')}</Link></div>
    </header>
    <div className="blog-browser"><div className="blog-fields blog-filters"><label>{vi ? 'Tìm bài viết' : 'Search stories'}<input type="search" name="story" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label>{vi ? 'Khu vực / chủ đề' : 'Region / topic'}<select value={region} onChange={e => setRegion(e.target.value)}><option value="">{vi ? 'Tất cả' : 'All'}</option>{regions.map(r => <option key={r} value={r}>{regionName(r, vi)}</option>)}</select></label></div>
    <div className="blog-results">
    {loading && <p role="status">{vi ? 'Đang tải bài viết…' : 'Loading stories…'}</p>}
    {error && <p role="alert">{vi ? 'Chưa xác nhận được dữ liệu từ máy chủ. Kiểm tra kết nối; bài viết sẽ cập nhật khi có mạng.' : 'Server data is unavailable. Check your connection; stories update when online.'}</p>}
    {!loading && !error && !visible.length && <div className="blog-empty"><BookOpen /><p>{vi ? 'Chưa có bài viết phù hợp.' : 'No matching stories yet.'}</p></div>}
    <div className="blog-cards">{visible.map(post => {
      const cover = post.contentBlocks.find(b => b.type === 'image'), video = post.contentBlocks.some(b => b.type === 'video')
      return <article className="blog-card" key={post.id}><Link to={`/blog/${post.id}`}>
        <div className="blog-cover">{cover ? <img src={https(cover.url)} alt="" width="720" height="450" loading="lazy" onError={e => { e.currentTarget.hidden = true }} /> : <BookOpen aria-hidden="true" />}{video && <span><Film size={14} /> Video</span>}</div>
        <div className="blog-card-copy"><small>{regionName(post.region, vi)}</small><h2>{localized(post.titleVi,post.titleEn,lang)}</h2>
          <p>{localized(post.summaryVi,post.summaryEn,lang)}</p><footer>{post.authorName} · {(post.approvedAt ?? post.createdAt).toDate().toLocaleDateString(vi ? 'vi-VN' : 'en-GB')}</footer></div>
      </Link>{mine && <ReviewNote post={post} />}</article>
    })}</div>
    {hasMore && <button type="button" onClick={() => more(count + 12)}>{vi ? 'Tải thêm bài để xem / tìm kiếm' : 'Load more stories to browse / search'}</button>}
    </div></div>
  </section>
}

function BlogDetail() {
  const { id = '' } = useParams(), { profile } = useSession(), { lang } = useLocale(), vi = lang === 'vi'
  const { post, error, loading } = useBlog(id, profile?.uid ?? '')
  const [message, setMessage] = useState('')
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: post && localized(post.titleVi,post.titleEn,lang), url: location.href })
      else { await navigator.clipboard.writeText(location.href); setMessage(vi ? 'Đã sao chép liên kết.' : 'Link copied.') }
    } catch (e) { if (!(e instanceof Error && e.name === 'AbortError')) setMessage(vi ? 'Không thể chia sẻ. Sao chép đường dẫn trên thanh địa chỉ.' : 'Could not share. Copy the URL from the address bar.') }
  }
  return <section className="container blog-page blog-reader"><div className="blog-row"><Link to="/blog">← {vi ? 'Blog Du lịch' : 'Travel blog'}</Link>
    {post?.status === 'approved' && <button type="button" onClick={share}><Share2 />{vi ? 'Chia sẻ' : 'Share'}</button>}</div>
    {!post && <h1 className="sr-only">{vi ? 'Blog Du lịch' : 'Travel blog'}</h1>}
    {loading ? <p role="status">{vi ? 'Đang tải…' : 'Loading…'}</p> : error || !post ? <p role="alert">{vi ? 'Bài viết chưa công khai, không tồn tại hoặc hiện không có kết nối.' : 'This story is not public, does not exist, or is currently unavailable offline.'}</p> : <>
      <ReviewNote post={post} /><p className="blog-byline">{regionName(post.region,vi)} · {(post.approvedAt ?? post.createdAt).toDate().toLocaleDateString(vi ? 'vi-VN' : 'en-GB')}</p><BlogContent draft={post} /></>}
    <p role="status">{message}</p>
  </section>
}

export default function BlogRoutes() {
  return <Routes><Route index element={<BlogList />} /><Route path="viet-bai" element={<BlogEditor />} />
    <Route path="bai-cua-toi" element={<BlogList mine />} /><Route path=":id" element={<BlogDetail />} /></Routes>
}