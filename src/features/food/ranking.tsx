import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, ChevronDown, MapPin, SlidersHorizontal, Star, Trophy, Utensils } from 'lucide-react'
import { FavoriteButton } from '../profile/favorite-button'
import { dishKinds, tiers } from '../../data/eateries'
import { rankingTabs, useRanking, type RankingEntry, type RankingTab } from './ranking-data'
import './ranking.css'

function RankingList({ category, area, kind, price, rating }: { category: RankingTab; area: string; kind: string; price: string; rating: string }) {
  const { rows, loading, error } = useRanking(category)
  const [visible, setVisible] = useState(12)
  const filtered = rows.filter(row => (!area || row.restaurant.area?.toLocaleLowerCase('vi').includes(area.toLocaleLowerCase('vi'))) && (!kind || row.restaurant.kind === kind) && (!price || String(row.restaurant.priceTier) === price) && (!rating || (row.rating !== null && row.rating >= Number(rating))))
  const ranked = category === 'weekly' ? filtered.filter(row => row.recentCount) : filtered
  return <>
    {!error && <p className="ranking-note" role="status">{loading ? 'Đang tải quán và đánh giá…' : `${ranked.length} quán · Xếp hạng dựa trên đánh giá Quảng Ngãi GO, không tính lượt lưu hay tài trợ`}</p>}
    {error && <div className="ranking-message" role="alert"><h2>Chưa thể tải bảng xếp hạng</h2><p>{error}</p><button onClick={() => window.location.reload()}>Thử lại</button></div>}
    {loading && !rows.length && <div className="ranking-skeleton" aria-hidden="true">{[0, 1, 2].map(i => <div key={i} />)}</div>}
    {!loading && !error && !ranked.length && <div className="ranking-message"><Trophy size={32} /><h2>Chưa có quán phù hợp</h2><p>{category === 'weekly' ? 'Chưa có đánh giá nào trong 7 ngày qua.' : 'Chưa có quán phù hợp với bộ lọc.'}</p><Link to="/an-gi">Khám phá sổ tay ẩm thực <ArrowRight size={16} /></Link></div>}
    {!error && <div className="ranking-list">{ranked.slice(0, visible).map(row => <RankingCard key={row.id} row={row} category={category} />)}</div>}
    {!error && ranked.length > visible && <button className="ranking-more" onClick={() => setVisible(n => n + 12)}>Xem thêm quán <ChevronDown size={17} /></button>}
  </>
}
function RankingCard({ row, category }: { row: RankingEntry; category: RankingTab }) {
  const item = row.restaurant
  const label = row.rank === 1 ? 'Top 1' : category === 'weekly' && row.recentCount ? 'Đang hot' : category === 'value' && row.reviewCount ? 'Ngon - bổ - rẻ' : null
  return <article className={`ranking-card ${row.rank !== null && row.rank <= 3 ? 'ranking-card-top' : ''}`}>
    <div className="ranking-photo">{item.imageUrl ? <img src={item.imageUrl} alt={`Ảnh ${item.name}`} width="480" height="320" loading="lazy" /> : <Utensils aria-hidden="true" size={34} /> }<span className="ranking-position">{row.rank === null ? 'Chưa xếp hạng' : `#${row.rank}`}</span></div>
    <div className="ranking-card-content"><div className="ranking-card-title"><div><small>{dishKinds[item.kind] ?? 'Ẩm thực'} · {item.area}</small><h3>{item.name}</h3></div>{label && <span className="ranking-badge">{label}</span>}</div>
      <p className="ranking-address"><MapPin size={15} aria-hidden="true" />{item.address}</p>
      <div className="ranking-metrics"><span><Star size={16} fill="currentColor" aria-hidden="true" /> {row.rating === null ? 'Chưa có đánh giá' : `${row.rating.toFixed(1)} (${row.reviewCount} đánh giá)`}</span><span>{tiers[item.priceTier] ?? 'Chưa có giá'}</span></div>
      <div className="ranking-card-actions"><Link to={`/an-gi/${encodeURIComponent(item.id)}`}>Xem chi tiết <ArrowRight size={16} /></Link><FavoriteButton kind="eatery" id={item.id} /></div>
    </div>
  </article>
}
export function RankingPage() {
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState(false)
  const filters = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = filters.current
    if (!open || !node) return
    const mobile = window.matchMedia('(max-width: 700px)')
    function present() {
      if (!node) return
      node.close()
      if (mobile.matches) node.showModal()
      else node.show()
    }
    present()
    mobile.addEventListener('change', present)
    return () => {
      mobile.removeEventListener('change', present)
      node.close()
    }
  }, [open])
  const category = rankingTabs.find(([key]) => key === params.get('tab'))?.[0] ?? 'popular'
  const filter = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next, { replace: true }) }
  return <section className="container ranking-page">
    <header className="ranking-hero"><div><p className="ranking-kicker">QUẢNG NGÃI GO · ĂN NGON CÓ CĂN CỨ</p><h1>Bảng xếp hạng <em>quán ăn Quảng Ngãi</em></h1><p>Khám phá những địa chỉ được cộng đồng đánh giá. Thứ hạng không thể mua và không tính theo lượt yêu thích đơn thuần.</p><a href="#ranking-results">Khám phá bảng xếp hạng <ArrowRight size={17} /></a></div><div className="ranking-hero-art" aria-hidden="true"><span>01</span><Utensils size={65} strokeWidth={1} /><small>HƯƠNG VỊ<br />XỨ QUẢNG</small></div></header>
    <div id="ranking-results" className="ranking-controls"><div className="ranking-tabs" role="group" aria-label="Danh mục xếp hạng">{rankingTabs.map(([key, label]) => <button key={key} aria-pressed={category === key} onClick={() => filter('tab', key)}>{label}</button>)}</div><button className="ranking-filter-toggle" aria-expanded={open} aria-controls="ranking-filters" onClick={() => setOpen(!open)}><SlidersHorizontal size={18} /> Bộ lọc</button></div>
    <dialog ref={filters} className="ranking-filters" id="ranking-filters" aria-label="Lọc quán ăn"
      onCancel={() => setOpen(false)} onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}
      onClick={event => {
        if (event.currentTarget !== event.target) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientY < rect.top || event.clientY > rect.bottom) setOpen(false)
      }}>
      <div className="ranking-filter-head"><strong>Lọc quán ăn</strong><button onClick={() => setOpen(false)} aria-label="Đóng bộ lọc">×</button></div>
      <label>Khu vực<input value={params.get('area') ?? ''} onChange={e => filter('area', e.target.value)} name="area" placeholder="Nhập khu vực…" /></label>
      <label>Loại ẩm thực<select value={params.get('kind') ?? ''} onChange={e => filter('kind', e.target.value)}><option value="">Tất cả</option>{Object.entries(dishKinds).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Khoảng giá<select value={params.get('price') ?? ''} onChange={e => filter('price', e.target.value)}><option value="">Tất cả</option>{Object.entries(tiers).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Điểm tối thiểu<select value={params.get('rating') ?? ''} onChange={e => filter('rating', e.target.value)}><option value="">Tất cả</option>{[3, 4, 4.5].map(n => <option key={n} value={n}>{n} sao trở lên</option>)}</select></label>
      <button className="ranking-reset" onClick={() => { setParams({ tab: category }); setOpen(false) }}>Xóa bộ lọc</button><button className="ranking-apply" onClick={() => setOpen(false)}>Xem kết quả</button>
    </dialog>
    <div className="ranking-section-title"><div><p className="ranking-kicker">CẨM NANG ẨM THỰC</p><h2>{rankingTabs.find(([key]) => key === category)?.[1]}</h2></div><span>Đánh giá thật, lựa chọn thật</span></div>
    <RankingList key={category} category={category} area={params.get('area') ?? ''} kind={params.get('kind') ?? ''} price={params.get('price') ?? ''} rating={params.get('rating') ?? ''} />
    <p className="ranking-disclaimer">Xếp hạng tham khảo tính từ đánh giá Quảng Ngãi GO, không bao gồm đánh giá Google. Danh mục quán, giá và địa chỉ có thể là dữ liệu mẫu chưa xác minh: vui lòng xác nhận với quán trước khi ghé.</p>
  </section>
}