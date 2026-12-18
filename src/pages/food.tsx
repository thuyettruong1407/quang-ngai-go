import { useLocale } from '../lib/locale'
import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { useFavorites } from '../lib/favorites'
import {usePartners,safeLink} from '../lib/catalog'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { EateryCard } from '../components/home/eatery-card'
import { dishKinds, tiers, type MenuItem } from '../data/eateries'
import { ReportWrongInfo, ReviewBlock } from '../features/food/feedback'

import { NotFoundPage } from './not-found'
import '../features/food/food.css'
import { DetailActions } from '../components/home/detail-actions'

function FoodFilters({ label, options, value, change }: { label: string; options: Record<string, string>; value: string; change: (v: string) => void }) {
  const { t } = useLocale()

  return <fieldset className="food-filter"><legend>{t(label)}</legend>{Object.entries({ '': 'Tất cả', ...options }).sort(([a], [b]) => a === '' ? -1 : b === '' ? 1 : 0).map(([key, text]) => <button key={key} aria-pressed={key === value} onClick={() => change(key)}>{t(text)}</button>)}</fieldset>
}
export function FoodPage() {
  const { t } = useLocale()

  const [filtersOpen, showFilters] = useState(() => window.matchMedia('(min-width: 880px)').matches)
  const [params, setParams] = useSearchParams()
  const price = params.get('gia') ?? '', kind = params.get('loai') ?? ''
  const {rows:eateries}=usePartners()
  const favorites = useFavorites()
  const filtered = [...eateries].sort((a,b)=>Number(b.sponsored)-Number(a.sponsored)).filter(e => (!params.get('thich') || favorites.some(f => f.kind === 'eatery' && f.id === e.id)) && (!price || String(e.priceTier) === price) && (!kind || e.kind === kind))
  function filter(key: string, value: string) { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next, { replace: true }) }
  return <section className="container food-page food-index"><header className="food-heading"><p className="eyebrow">{t("SỔ TAY ẨM THỰC · QUẢNG NGÃI")}</p><h1>{t("Quán ăn & đặc sản")}</h1><p>{t("Chọn một tô don nóng cho buổi chiều, hay gói chút vị Quảng mang về.")}</p><Link className="food-link" to="/an-gi/xep-hang">Bảng xếp hạng quán ăn →</Link></header>
    <div className="food-browser">
    <details open={filtersOpen} onToggle={event => showFilters(event.currentTarget.open)} className="food-panel food-filters"><summary><SlidersHorizontal size={18}/>{t('Bộ lọc')} · {[price, kind, params.get('thich')].filter(Boolean).length}</summary><FoodFilters label={t("Mức giá")} options={tiers} value={price} change={v => filter('gia', v)} /><FoodFilters label={t("Loại món")} options={dishKinds} value={kind} change={v => filter('loai', v)} /><FoodFilters label={t("Yêu thích")} options={{yes:"Đã lưu"}} value={params.get("thich") ?? ""} change={v => filter("thich", v)} /></details>
    <div className="food-results">
    <p className="food-count" role="status">{filtered.length ? t("{} gợi ý · Dữ liệu mẫu", filtered.length) : t("Không có quán hoặc đặc sản khớp bộ lọc.")}</p>
    {filtered.length ? <div className="food-grid">{filtered.map(e => <EateryCard key={e.id} eatery={e}  />)}</div> : <button className="button button-primary" onClick={() => setParams({})}>{t("Xóa bộ lọc")}</button>}
    </div></div>
  </section>
}
const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
function MenuList({ items }: { items: MenuItem[] }) {
  const { t } = useLocale()

  return <section className="food-panel"><p className="eyebrow">{t("BẢNG GIÁ THAM KHẢO")}</p><h2>{t("Menu & giá")}</h2><dl className="food-menu">{items.map(m => <div key={m.id}><dt>{t(m.name)}</dt><dd>{m.priceVnd === null ? t("Chưa có giá") : vnd.format(m.priceVnd)}</dd></div>)}</dl></section>
}
export function FoodDetailPage() {
  const { t } = useLocale()

  const {rows:eateries,loading,error}=usePartners()
  const { id } = useParams(), item = eateries.find(e => e.id === id)
  if(loading||error)return <p>{error||t("Đang tải…")}</p>
  if (!item) return <NotFoundPage />
  return <article className="container food-page"><Link className="food-link" to="/an-gi">{t("← Tất cả quán ăn & đặc sản")}</Link>
    <header className="food-heading eatery-heading">
      {item.imageUrl && <img className="eatery-cover" src={item.imageUrl} alt={item.name} width="720" height="480" onError={event => {event.currentTarget.hidden = true}}/>}
      <div><p className="eyebrow">{t(dishKinds[item.kind])} · {t(tiers[item.priceTier])}{(item.sponsored || item.isSponsored) && ' ' + t("· Tài trợ")}</p><h1>{item.name}</h1><p>{t(item.dish)}</p><p>Quảng Ngãi GO: {item.webReviewCount ? t("{} ★ ({} đánh giá)", item.webRatingAvg, item.webReviewCount) : t("Chưa có đánh giá cộng đồng")}</p><DetailActions key={item.id} kind="eatery" id={item.id} title={item.name} /></div></header>
    <div className="food-detail-grid"><div><MenuList items={item.menu} /><p>Google: {item.googleRating ? t("{} ★ ({} đánh giá)", item.googleRating, item.googleReviewCount??0) : t("Chưa cập nhật")}</p>
      <Link className="button button-soft" to={`/ban-do?place=${encodeURIComponent(item.id)}`}>{t('Chỉ đường')}</Link>
      {safeLink(item.affiliate)&&<a className="cloud-action" href={safeLink(item.affiliate)}>{t("Đặt dịch vụ ↗")}</a>}<section className="food-panel"><h2>{t("Thông tin ghé thăm")}</h2><p>{item.address} · {item.area}</p><p>{t("Giờ mở cửa:")} {item.hours}</p><small>{t("Địa điểm, giờ và giá là dữ liệu mẫu, chưa xác minh.")}</small><ReportWrongInfo key={item.id} id={item.id} /></section></div><ReviewBlock key={item.id} id={item.id} /></div>
  </article>
}
