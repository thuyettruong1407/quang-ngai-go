type Base = { id: string; name: string; location: string; duration?: number; note?: string }
export type FestivalDefinition = Base & (
  { calendarType: 'solar'; day: number; month: number } |
  { calendarType: 'lunar'; lunarDay: number; lunarMonth: number }
)
export const festivalsData: FestivalDefinition[] = [
  { id: 'ly-son', name: 'Lễ khao lề thế lính Hoàng Sa', location: 'Đình An Vĩnh · Lý Sơn · Quảng Ngãi', calendarType: 'lunar', lunarDay: 16, lunarMonth: 3, note: 'Mốc truyền thống 16/3 âm lịch. Lịch tổ chức thực tế theo thông báo địa phương.' },
]