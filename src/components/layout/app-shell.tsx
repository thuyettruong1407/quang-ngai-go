import { useLocale } from '../../lib/locale'
import { Outlet, useLocation } from 'react-router-dom'
import { BottomNav } from './bottom-nav'
import { Header } from './header'
import { usePwa, updateApp } from '../../lib/pwa'

export function AppShell() {
  const { t } = useLocale()

  const location = useLocation()
  const pwa = usePwa()
  return <div className="app-shell"><span className="app-grain" aria-hidden="true" /><a className="skip-link" href="#main-content">{t("Tới nội dung")}</a><Header />{pwa.update && <aside className="container" aria-label={t("Cập nhật ứng dụng")}><p role="status">{t("Có bản mới.")} {pwa.message}</p><button className="button button-primary" onClick={updateApp}>{t("Tải lại bản mới")}</button></aside>}<main id="main-content" className="page-content"><div className="route-view" key={location.pathname}><Outlet /></div></main><BottomNav /></div>
}