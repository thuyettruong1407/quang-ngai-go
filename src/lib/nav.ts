import { CalendarDays, House, Map, User, Utensils } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type NavItem = { label: string; path: string; icon: LucideIcon }
export const NAV_ITEMS: NavItem[] = [
  { label: 'Trang chủ', path: '/', icon: House }, { label: 'Bản đồ', path: '/ban-do', icon: Map },
  { label: 'Ăn gì', path: '/an-gi', icon: Utensils }, { label: 'Lịch trình', path: '/lich-trinh', icon: CalendarDays }, { label: 'Tôi', path: '/toi', icon: User },
]