import { useLocale } from '../lib/locale'
import { lazy, Suspense, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { usePlan } from '../lib/plan'
import { usePwa } from '../lib/pwa'
import { useSession } from '../lib/session'
import { OfflineHub } from '../features/offline/OfflineHub'

const MapExplorer = lazy(() => import('../features/map/map-explorer'))
const OfflineMap = lazy(() => import('../features/map/offline-map'))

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

  const premium = usePlan() === 'premium'
  const { loading } = useSession()
  const { ready } = usePwa()
  const online = useSyncExternalStore(subscribeNetwork, () => navigator.onLine)
  const [params] = useSearchParams()
  const offline = params.get('che-do') === 'offline' || !online
  if (params.get('che-do') === 'offline' || !online) return <OfflineHub />
  return <>
    <nav className="container flex flex-wrap items-center gap-3 py-3" aria-label={t("Chế độ bản đồ")}>
      {offline && online && <Link className="button" to="/ban-do">{t("Bản đồ trực tuyến")}</Link>}
      {!offline && <Link className="button" to={premium ? '?che-do=offline' : '/uu-dai'}>{t("Bản đồ ngoại tuyến · Premium")}</Link>}
    </nav>
    <Suspense fallback={<p className="container" role="status">{t("Đang mở bản đồ…")}</p>}>
      {!offline ? <MapExplorer /> : loading ? <p role="status">{t("Đang kiểm tra gói sử dụng…")}</p> : premium ? <OfflineMap ready={ready} /> :
        <section className="container food-panel"><h1>{t("Bản đồ ngoại tuyến")}</h1><p>{t("Tính năng dành cho tài khoản Premium còn hạn.")}</p><Link className="food-link" to="/uu-dai">{t("Xem gói Premium")}</Link></section>}
    </Suspense>
  </>
}