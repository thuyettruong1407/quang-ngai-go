import { useLocale } from '../../lib/locale'
import { Outlet, useLocation } from 'react-router-dom'
import { BottomNav } from './bottom-nav'
import { Header } from './header'
import { usePwa, updateApp } from '../../lib/pwa'
import { WifiOff, Wifi } from 'lucide-react'
import { useSyncExternalStore } from 'react'

function networkSubscribe(update: () => void) { addEventListener('online', update); addEventListener('offline', update); return () => { removeEventListener('online', update); removeEventListener('offline', update) } }

export function AppShell() {
  const { t, lang } = useLocale()

  const location = useLocation()
  const pwa = usePwa()
  const online = useSyncExternalStore(networkSubscribe, () => navigator.onLine, () => true)
  return <div className="app-shell">
    <a className="skip-link" href="#main-content">{t('Tới nội dung')}</a>
    <Header />
    <div aria-live="polite" className={online ? 'global-online-banner' : 'global-offline-banner'}>
      {online ? <>
        <Wifi size={14} aria-hidden="true" />
        {lang === 'vi' ? 'Đã kết nối mạng · Thay đổi sẽ được đồng bộ' : 'Online · Changes will sync'}
      </> : <>
        <WifiOff size={14} aria-hidden="true" />
        {lang === 'vi' ? 'Đang ngoại tuyến · Kiểm tra Trung tâm Offline' : 'Offline · Check the Offline Hub'}
      </>}
    </div>
    {pwa.update && <aside className="container" aria-label={t('Cập nhật ứng dụng')}>
      <p role="status">{t('Có bản mới.')} {pwa.message}</p>
      <button className="button button-primary" onClick={updateApp}>{t('Tải lại bản mới')}</button>
    </aside>}
    <main tabIndex={-1} id="main-content" className="page-content">
      <div className="route-view" key={location.pathname}><Outlet /></div>
    </main>
    <BottomNav />
  </div>
}