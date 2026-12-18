import { useLocale } from '../lib/locale'
import { lazy, Suspense, useState, useSyncExternalStore } from 'react'

const MapExplorer = lazy(() => import('../features/map/map-explorer'))

function subscribeNetwork(update: () => void) {
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
  return () => {
    window.removeEventListener('online', update)
    window.removeEventListener('offline', update)
  }
}

export function MapPage() {
  const { t } = useLocale()

  const online = useSyncExternalStore(subscribeNetwork, () => navigator.onLine)
  const [inTrip,setInTrip]=useState(false)
  if (!online && !inTrip) return <section className="container food-panel"><h1>{t('Bản đồ trực tuyến')}</h1><p role="status">{t('Kết nối mạng để sử dụng bản đồ.')}</p></section>
  return <Suspense fallback={<p className="container" role="status">{t('Đang mở bản đồ…')}</p>}><MapExplorer online={online} setInTrip={setInTrip} /></Suspense>
}