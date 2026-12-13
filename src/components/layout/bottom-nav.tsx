import { NAV_ITEMS } from '../../lib/nav'
import { NavItem } from './nav-item'

export function BottomNav() { return <nav className="bottom-nav" aria-label="Điều hướng chính">{NAV_ITEMS.map((item) => <NavItem item={item} key={item.path} />)}</nav> }