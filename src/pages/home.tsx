import { ArrowRight, Utensils } from 'lucide-react'
import { SeasonGuide } from '../features/itinerary/season-guide'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EateryCard } from '../components/home/eatery-card'
import { HomeBanner } from '../components/home/home-banner'
import { HomeSearch } from '../components/home/home-search'
import { LySonTicketCta } from '../components/home/ly-son-cta'
import { PlaceCard } from '../components/home/place-card'
import { WeatherChip } from '../components/home/weather-chip'
import {usePlaces,usePartners} from '../lib/catalog'
import {Alerts,PremiumBanner} from '../features/offers/cloud-offers'
import {db} from '../lib/firebase'

import { normalizeVietnamese } from '../lib/search'
import { usePlan } from '../lib/plan'

export function HomePage() {
  const {rows:catalog,loading:placesLoading}=usePlaces(),{rows:partners,loading:partnersLoading}=usePartners()
  const featuredPlaces=useMemo(()=>catalog.map(p=>({...p,imageUrl:p.coverUrl})),[catalog]);const sponsoredEateries=useMemo(()=>partners.filter(p=>p.sponsored),[partners])
  const tier = usePlan()
  const [query, setQuery] = useState('')
  const normalizedQuery = normalizeVietnamese(query)
  const places = useMemo(() => featuredPlaces.filter((place) => !normalizedQuery || normalizeVietnamese(`${place.name} ${place.area} ${(place.tags ?? []).join(' ')}`).includes(normalizedQuery)), [normalizedQuery,featuredPlaces])
  const eateries = useMemo(() => tier === 'premium' ? [] : sponsoredEateries.filter((eatery) => !normalizedQuery || normalizeVietnamese(`${eatery.name} ${eatery.area} ${eatery.dish}`).includes(normalizedQuery)), [normalizedQuery,tier,sponsoredEateries])
  const hasResults = places.length > 0 || eateries.length > 0
  const catalogLoading = placesLoading || (tier !== 'premium' && partnersLoading)

  return <><HomeBanner /><PremiumBanner/><Alerts/>{!db && <small className="container">Sổ tay mẫu · Chưa kết nối Firebase</small>}<HomeSearch value={query} onChange={setQuery} /><div className="container home-regions"><Link className="home-region bien" to="/ban-do">Biển đảo<br /><small>Lý Sơn · Mỹ Khê · Sa Huỳnh</small></Link><Link className="home-region dong" to="/diem-den">Đồng bằng – đô thị</Link><Link className="home-region nui" to="/ban-do">Núi rừng<br /><small>Măng Đen · Kon Tum</small></Link></div><div className="container home-intro-row"><WeatherChip /></div><SeasonGuide />{catalogLoading && <section className="home-section container" aria-busy="true" aria-label="Đang tải"><div className="places-grid"><span className="skeleton skeleton-card" /><span className="skeleton skeleton-card" /><span className="skeleton skeleton-card" /></div></section>}{places.length > 0 && <section className="home-section container"><div className="home-section-heading"><div><p className="eyebrow">ĐI ĐÂU CŨNG THẤY THƯƠNG</p><h2>Địa điểm nổi bật</h2></div><Link className="section-link" to="/diem-den">Tất cả địa điểm <ArrowRight size={16} /></Link></div><div className="places-grid">{places.map((place) => <PlaceCard key={place.id} place={place} />)}</div></section>}{eateries.length > 0 && <section className="home-section eatery-section container"><div className="home-section-heading"><div><p className="eyebrow"><Utensils size={13} /> ĂN GÌ HÔM NAY?</p><h2>Quán đề xuất</h2></div><Link className="section-link" to="/an-gi">Xem tất cả <ArrowRight size={16} /></Link></div><div className="eateries-grid">{eateries.map((eatery) => <EateryCard key={eatery.id} eatery={eatery} />)}</div></section>}{!catalogLoading && !hasResults && <section role="status" className="home-empty container"><span>⌕</span><h2>Chưa tìm thấy điều bạn muốn</h2><p>Thử tìm “Lý Sơn”, “biển” hoặc “don” nhé.</p><button className="button button-soft" onClick={() => setQuery('')}>Xóa tìm kiếm</button></section>}<LySonTicketCta /></>
}