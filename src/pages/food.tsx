import { useFavorites } from '../lib/favorites'
import {usePartners,safeLink} from '../lib/catalog'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { EateryCard } from '../components/home/eatery-card'
import { dishKinds, tiers, type MenuItem } from '../data/eateries'
import { ReportWrongInfo, ReviewBlock } from '../features/food/feedback'

import { NotFoundPage } from './not-found'
import '../features/food/food.css'
import { FavoriteButton } from '../features/profile/favorite-button'

function FoodFilters({ label, options, value, change }: { label: string; options: Record<string, string>; value: string; change: (v: string) => void }) {
  return <fieldset className="food-filter"><legend>{label}</legend>{Object.entries({ '': 'Tất cả', ...options }).sort(([a], [b]) => a === '' ? -1 : b === '' ? 1 : 0).map(([key, text]) => <button key={key} aria-pressed={key === value} onClick={() => change(key)}>{text}</button>)}</fieldset>
}
export function FoodPage() {
  const [params, setParams] = useSearchParams()
  const price = params.get('gia') ?? '', kind = params.get('loai') ?? ''
  const {rows:eateries}=usePartners()
  const favorites = useFavorites()
  const filtered = [...eateries].sort((a,b)=>Number(b.sponsored)-Number(a.sponsored)).filter(e => (!params.get('thich') || favorites.some(f => f.kind === 'eatery' && f.id === e.id)) && (!price || String(e.priceTier) === price) && (!kind || e.kind === kind))
  function filter(key: string, value: string) { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next, { replace: true }) }
  return <section className="container food-page"><header className="food-heading"><p className="eyebrow">SỔ TAY ẨM THỰC · QUẢNG NGÃI</p><h1>Quán ăn & đặc sản</h1><p>Chọn một tô don nóng cho buổi chiều, hay gói chút vị Quảng mang về.</p></header>
    <div className="food-panel food-filters"><FoodFilters label="Mức giá" options={tiers} value={price} change={v => filter('gia', v)} /><FoodFilters label="Loại món" options={dishKinds} value={kind} change={v => filter('loai', v)} /><FoodFilters label="Yêu thích" options={{yes:"Đã lưu"}} value={params.get("thich") ?? ""} change={v => filter("thich", v)} /></div>
    <p className="food-count" role="status">{filtered.length ? `${filtered.length} gợi ý · Dữ liệu mẫu` : 'Không có quán hoặc đặc sản khớp bộ lọc.'}</p>
    {filtered.length ? <div className="food-grid">{filtered.map(e => <EateryCard key={e.id} eatery={e}  />)}</div> : <button className="button button-primary" onClick={() => setParams({})}>Xóa bộ lọc</button>}
  </section>
}
const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
function MenuList({ items }: { items: MenuItem[] }) {
  return <section className="food-panel"><p className="eyebrow">BẢNG GIÁ THAM KHẢO</p><h2>Menu & giá</h2><dl className="food-menu">{items.map(m => <div key={m.id}><dt>{m.name}</dt><dd>{m.priceVnd === null ? 'Chưa có giá' : vnd.format(m.priceVnd)}</dd></div>)}</dl></section>
}
export function FoodDetailPage() {
  const {rows:eateries,loading,error}=usePartners()
  const { id } = useParams(), item = eateries.find(e => e.id === id)
  if(loading||error)return <p>{error||'Đang tải…'}</p>
  if (!item) return <NotFoundPage />
  return <article className="container food-page"><Link className="food-link" to="/an-gi">← Tất cả quán ăn & đặc sản</Link>
    <header className="food-heading"><p className="eyebrow">{dishKinds[item.kind]} · {tiers[item.priceTier]}{(item.sponsored || item.isSponsored) && ' · Tài trợ'}</p><h1>{item.name}</h1><p>{item.dish}</p><p>Quảng Ngãi GO: {item.webReviewCount ? `${item.webRatingAvg} ★ (${item.webReviewCount} đánh giá)` : 'Chưa có đánh giá cộng đồng'}</p><FavoriteButton key={item.id} kind="eatery" id={item.id} /></header>
    <div className="food-detail-grid"><div><MenuList items={item.menu} /><p>Google Maps: {item.googleRating ? `${item.googleRating} ★ (${item.googleReviewCount??0} đánh giá)` : 'Chưa cập nhật'} {safeLink(item.googleMapsUrl)&&<a href={safeLink(item.googleMapsUrl)}>Xem Google Maps ↗</a>}</p>{safeLink(item.affiliate)&&<a className="cloud-action" href={safeLink(item.affiliate)}>Đặt dịch vụ ↗</a>}<section className="food-panel"><h2>Thông tin ghé thăm</h2><p>{item.address} · {item.area}</p><p>Giờ mở cửa: {item.hours}</p><small>Địa điểm, giờ và giá là dữ liệu mẫu, chưa xác minh.</small><ReportWrongInfo key={item.id} id={item.id} /></section></div><ReviewBlock key={item.id} id={item.id} /></div>
  </article>
}