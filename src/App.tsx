import { useLocale } from './lib/locale'
import { lazy,Suspense } from 'react'
import { db } from './lib/firebase'
import { Transfer } from './features/offers/cloud-offers'
import { Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/app-shell'
import { FoodPage, FoodDetailPage } from './pages/food'
import { RankingPage } from './features/food/ranking'
import { HomePage } from './pages/home'
import { LegalPage } from './pages/legal'
import { ItineraryPage } from './pages/itinerary'
import { MapPage } from './pages/map'
import { MePage } from './pages/me'
import { RecapPage } from './features/journal/recap'
import { WeatherPage } from './pages/weather'
import { OffersPage, CheckoutPage } from './features/offers/pages'
import { NotFoundPage } from './pages/not-found'
import { DestinationListPage, DestinationDetailPage } from './features/destinations/pages'
import { OfflineHub } from './features/offline/OfflineHub'

const Dashboard=lazy(()=>import('./features/admin/dashboard'))
const Blog=lazy(()=>import('./features/blog/pages'))
export default function App() {
  const { t } = useLocale()

  return <Routes>
    <Route element={<AppShell />}>
      <Route path="admin/*" element={<Suspense fallback={<p>{t("Đang mở quản trị…")}</p>}><Dashboard/></Suspense>}/>
      <Route index element={<HomePage />} />
      <Route path="phap-ly" element={<LegalPage />} />
      <Route path="blog/*" element={<Suspense fallback={<p>{t('Đang tải')}</p>}><Blog /></Suspense>} />
      <Route path="diem-den" element={<DestinationListPage />} />
      <Route path="diem-den/:id" element={<DestinationDetailPage />} />
      <Route path="ban-do" element={<MapPage />} />
      <Route path="ngoai-tuyen" element={<OfflineHub />} />
      <Route path="thoi-tiet" element={<WeatherPage />} />
      <Route path="an-gi" element={<FoodPage />} />
      <Route path="an-gi/xep-hang" element={<RankingPage />} />
      <Route path="an-gi/:id" element={<FoodDetailPage />} />
      <Route path="lich-trinh" element={<ItineraryPage />} />
      <Route path="toi" element={<MePage />} />
      <Route path="toi/recap" element={<RecapPage />} />
      <Route path="uu-dai" element={<OffersPage />} />
      <Route path="uu-dai/mua-goi" element={db?<Transfer/>:<CheckoutPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
}