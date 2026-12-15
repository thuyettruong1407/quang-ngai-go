import { useLocale } from '../../lib/locale'
import { NAV_ITEMS } from '../../lib/nav'
import { NavItem } from './nav-item'

export function BottomNav() {
  const { t } = useLocale()
 return <nav className="bottom-nav" aria-label={t("Điều hướng chính")}>{NAV_ITEMS.map((item) => <NavItem item={item} key={item.path} />)}</nav> }