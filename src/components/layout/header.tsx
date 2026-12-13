import { Account } from '../../features/auth/account'
import { useSession } from '../../lib/session'
import { Search, MapPin } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { NAV_ITEMS } from '../../lib/nav'

export function Header() {
  const {profile}=useSession()
  return <header className="navbar container">
    <Link className="brand" to="/" aria-label="Quảng Ngãi GO trang chủ">
      <span className="brand-mark"><MapPin size={20} /></span><span>Quảng Ngãi <b>GO</b></span>
    </Link>
    <nav className="desktop-nav" aria-label="Điều hướng desktop">
      {NAV_ITEMS.map((item) => <NavLink key={item.path} to={item.path} end={item.path === '/'}>{item.label}</NavLink>)}
    </nav>
    <div className="nav-toolbar"><Link className="cloud-action premium-nav" to="/uu-dai">✦ Premium</Link><Account/>{profile?.role==='admin'&&!profile.locked&&<Link className="cloud-action" to="/admin">Quản trị</Link>}</div>
    <Link className="nav-search" to="/#home-search" aria-label="Tìm kiếm"><Search size={19} strokeWidth={1.5} /></Link>
  </header>
}