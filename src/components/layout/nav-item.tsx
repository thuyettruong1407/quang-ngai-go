import { useLocale } from '../../lib/locale'
import { NavLink, useLocation } from 'react-router-dom'
import type { NavItem as NavItemData } from '../../lib/nav'

export function NavItem({ item }: { item: NavItemData }) {
  const { t } = useLocale()

  const location = useLocation()
  const isActive = item.path === '/' ? location.pathname === '/' : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)
  const Icon = item.icon
  return <NavLink className={`bottom-nav-item${isActive ? ' is-active' : ''}`} to={item.path} end={item.path === '/'} aria-current={isActive ? 'page' : undefined}><Icon size={22} strokeWidth={1.5} /><span>{t(item.label)}</span></NavLink>
}