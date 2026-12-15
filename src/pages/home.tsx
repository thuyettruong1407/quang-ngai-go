import { FerryBoard } from '../features/ferry/ferry-board'
import { ArrowRight, Utensils, Waves, Mountain, Landmark, Search, Soup, CalendarDays } from 'lucide-react'
import { Promotion } from '../components/home/promotion'
import { AdPlaylistPlayer } from '../features/ads/AdPlaylistPlayer'
import { useAds } from '../features/ads/store'
import { useLocale, translate } from '../lib/locale'
import { SeasonGuide } from '../features/itinerary/season-guide'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EateryCard } from '../components/home/eatery-card'
import { HomeBanner } from '../components/home/home-banner'
import { HomeSearch } from '../components/home/home-search'
import { PlaceCard } from '../components/home/place-card'
import { WeatherChip } from '../components/home/weather-chip'
import {usePlaces,usePartners} from '../lib/catalog'
import {Alerts,PremiumBanner} from '../features/offers/cloud-offers'
import {db} from '../lib/firebase'

import { normalizeVietnamese } from '../lib/search'
import { usePlan } from '../lib/plan'

export function HomePage() {
  const {lang,t} = useLocale()
  const vi = lang === 'vi'
  const {rows:catalog,loading:placesLoading,error:placesError}=usePlaces(),{rows:partners,loading:partnersLoading,error:partnersError}=usePartners()
  const featuredPlaces=useMemo(()=>catalog.map(p=>({...p,imageUrl:p.coverUrl})),[catalog]);const sponsoredEateries=useMemo(()=>partners.filter(p=>p.sponsored),[partners])
  const tier = usePlan()
  const { config: ads, source } = useAds()
  const [query, setQuery] = useState('')
  const normalizedQuery = normalizeVietnamese(query)
  const places = useMemo(() => featuredPlaces.filter(place => matches(normalizedQuery, [place.name, place.area, ...(place.tags ?? [])])), [normalizedQuery,featuredPlaces])
  const eateries = useMemo(() => tier === 'premium' ? [] : sponsoredEateries.filter(eatery => matches(normalizedQuery, [eatery.name, eatery.area, eatery.dish])), [normalizedQuery,tier,sponsoredEateries])
  const hasResults = places.length > 0 || eateries.length > 0
  const catalogLoading = placesLoading || (tier !== 'premium' && partnersLoading)

  return <>
    <HomeBanner><HomeSearch value={query} onChange={setQuery} /></HomeBanner>
    <PremiumBanner/>
    {normalizedQuery && <p role="status" className="container search-count">{vi ? 'Kết quả' : 'Results'}: {places.length + eateries.length}</p>}
    <div className="container home-regions">
      <Link className="home-region bien" to="/ban-do"><Waves/>{t('Biển đảo')}<small>Lý Sơn · Mỹ Khê · Sa Huỳnh</small></Link>
      <Link className="home-region dong" to="/diem-den"><Landmark/>{t('Đồng bằng – đô thị')}<small>Thiên Ấn · Trà Khúc</small></Link>
      <Link className="home-region nui" to="/ban-do"><Mountain/>{t('Núi rừng')}<small>Măng Đen · Kon Tum</small></Link>
    </div>
    {tier !== 'premium' && ads?.enabled && <AdPlaylistPlayer config={ads} />}
    <div className="container home-intro-row"><WeatherChip /></div>
    <Alerts/>
    {!db && <small className="container demo-note">{t('Sổ tay mẫu · Chưa kết nối Firebase')}</small>}
    {(placesError || partnersError) && <p className="container" role="alert">{vi ? 'Chưa tải được một số địa điểm. Hãy kiểm tra kết nối.' : 'Some places could not be loaded. Check your connection.'}</p>}
    {catalogLoading && <section className="home-section container" aria-busy="true" aria-label={t('Đang tải')}><div className="places-grid"><span className="skeleton skeleton-card" /><span className="skeleton skeleton-card" /><span className="skeleton skeleton-card" /></div></section>}
    {places.length > 0 && <section className="home-section container">
      <div className="home-section-heading"><div><p className="eyebrow">{t('ĐI ĐÂU CŨNG THẤY THƯƠNG')}</p><h2>{t('Địa điểm nổi bật')}</h2></div><Link className="section-link" to="/diem-den">{t('Tất cả địa điểm')} <ArrowRight size={16} /></Link></div>
      <div className="places-grid">{places.map(place => <PlaceCard key={place.id} place={place} />)}</div>
    </section>}
    {eateries.length > 0 && <section className="home-section eatery-section container">
      <div className="home-section-heading"><div><p className="eyebrow"><Utensils size={13} /> {t('ĂN GÌ HÔM NAY?')}</p><h2>{t('Quán đề xuất')}</h2></div><Link className="section-link" to="/an-gi">{t('Xem tất cả')} <ArrowRight size={16} /></Link></div>
      <div className="eateries-grid">{eateries.map(eatery => <EateryCard key={eatery.id} eatery={eatery} />)}</div>
    </section>}
    {!catalogLoading && !hasResults && !placesError && <section role="status" className="home-empty container"><Search/><h2>{t('Chưa tìm thấy điều bạn muốn')}</h2><p>{t('Thử tìm “Lý Sơn”, “biển” hoặc “don” nhé.')}</p><button className="button button-soft" onClick={() => setQuery('')}>{t('Xóa tìm kiếm')}</button></section>}
    <div className="container highlights">
      <Link to="/diem-den?loai=culture"><CalendarDays/><small>{vi ? 'Lễ hội & văn hóa' : 'Festivals & culture'}</small><h2>{vi ? 'Mùa lễ hội cầu ngư' : 'Fishing village festivals'}</h2><p>{vi ? 'Tìm hiểu đời sống làng chài và văn hóa miền biển.' : 'Discover fishing traditions along the coast.'}</p><ArrowRight/></Link>
      <Link to="/an-gi?loai=dac-san"><Soup/><small>{vi ? 'Đặc sản địa phương' : 'Local specialities'}</small><h2>{vi ? 'Vị Quảng mang về' : 'A taste of Quảng Ngãi'}</h2><p>{vi ? 'Từ tỏi Lý Sơn đến kẹo gương giòn tan.' : 'From Lý Sơn garlic to crunchy peanut candy.'}</p><ArrowRight/></Link>
    </div>
    <section className="container home-section"><div className="home-section-heading"><div><p className="eyebrow">QUẢNG NGÃI GO · BLOG</p><h2>{t('Blog Du lịch')}</h2></div><Link className="section-link" to="/blog">{vi ? 'Đọc & chia sẻ câu chuyện' : 'Read & share stories'} <ArrowRight size={16} /></Link></div></section>
    <SeasonGuide />
    {tier !== 'premium' && !ads && source !== 'loading' && <Promotion />}
    <FerryBoard />
    <footer className="container home-footer"><strong>Quảng Ngãi GO</strong><Link to="/ban-do">{t('Bản đồ')}</Link><Link to="/lich-trinh">{t('Lịch trình')}</Link><Link to="/toi">{t('Nhật ký chuyến đi')}</Link></footer>
  </>
}

function matches(query: string, fields: string[]) {
  return !query || normalizeVietnamese([...fields, ...fields.map(field => translate('en', field))].join(' ')).includes(query)
}