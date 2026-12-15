import { useLocale } from '../../lib/locale'
import { Account } from '../../features/auth/account'
import { useSession } from '../../lib/session'
import { Search, MapPin } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { NAV_ITEMS } from '../../lib/nav'
import { LanguageSwitch } from './language'

export function Header() {
  const { t } = useLocale()

  const {profile}=useSession()
  return <header className="navbar container">
    <Link className="brand" to="/" aria-label={t("Quảng Ngãi GO trang chủ")}>
      <span className="brand-mark"><MapPin size={20} /></span><span>Quảng Ngãi <b>GO</b></span>
    </Link>
    <nav className="desktop-nav" aria-label={t("Điều hướng desktop")}>
      {NAV_ITEMS.map((item) => <NavLink key={item.path} to={item.path} end={item.path === '/'}>{t(item.label)}</NavLink>)}
      <NavLink to="/blog">Blog</NavLink>
    </nav>
    <LanguageSwitch />
    <div className="nav-toolbar"><Link className="cloud-action premium-nav" to="/uu-dai">Premium</Link><Account/>{profile?.role==='admin'&&!profile.locked&&<Link className="cloud-action" to="/admin">{t("Quản trị")}</Link>}</div>
    <Link className="nav-search" to="/#home-search" aria-label={t("Tìm kiếm")}><Search size={19} strokeWidth={1.5} /></Link>
  </header>
}