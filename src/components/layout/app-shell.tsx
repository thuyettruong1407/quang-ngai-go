import { useLocale } from '../../lib/locale'
import { Outlet, useLocation } from 'react-router-dom'
import { BottomNav } from './bottom-nav'
import { Header } from './header'
import { usePwa, updateApp } from '../../lib/pwa'
import { WifiOff, Wifi } from 'lucide-react'
import { useSyncExternalStore } from 'react'

function networkSubscribe(update: () => void) { addEventListener('online', update); addEventListener('offline', update); return () => { removeEventListener('online', update); removeEventListener('offline', update) } }

export function AppShell() {
  const { t } = useLocale()

  const location = useLocation()
  const pwa = usePwa()
  const online = useSyncExternalStore(networkSubscribe, () => navigator.onLine, () => true)
  return <div className="app-shell"><span className="app-grain" aria-hidden="true" /><a className="skip-link" href="#main-content">{t("Tới nội dung")}</a><Header />{!online && <div className="global-offline-banner"><WifiOff size={14} /> Đang ngoại tuyến · Kiểm tra Trung tâm Offline</div>}{online && <div className="global-online-banner"><Wifi size={14} /> Đã có mạng trở lại — thay đổi sẽ được đồng bộ</div>}{pwa.update && <aside className="container" aria-label={t("Cập nhật ứng dụng")}><p role="status">{t("Có bản mới.")} {pwa.message}</p><button className="button button-primary" onClick={updateApp}>{t("Tải lại bản mới")}</button></aside>}<main id="main-content" className="page-content"><div className="route-view" key={location.pathname}><Outlet /></div></main><BottomNav /></div>
}