import { advisory, condition, type Forecast } from './open-meteo'
import type { Interest, Itinerary } from '../data/itineraries'
import { itineraries } from '../data/itineraries'
import { itineraryText, stopName } from './itinerary-labels'

export type SeasonHint = { season: string; prefer: 'bien' | 'nui' | 'dong'; notes: string[]; pick: string }

export function seasonHint(month = new Date().getMonth() + 1): SeasonHint {
  if (month >= 10 && month <= 12) return {
    season: 'Cuối năm · cao điểm Măng Đen',
    prefer: 'nui',
    notes: ['Cao nguyên se lạnh, sương mù sáng sớm trên đèo.', 'Mang áo ấm khi lên Măng Đen (~1.200 m).', 'Kiểm tra tàu Lý Sơn nếu biển động cuối mùa mưa.'],
    pick: 'rung-bien-dao',
  }
  if (month >= 5 && month <= 8) return {
    season: 'Hè · cao điểm biển đảo',
    prefer: 'bien',
    notes: ['Lý Sơn, Mỹ Khê, Sa Huỳnh nắng gắt — nước, mũ, kem chống nắng.', 'Mưa chiều có thể xuất hiện; áo mưa nhẹ.', 'Đặt tàu Sa Kỳ sớm vào cuối tuần.'],
    pick: 'hai-ngay-ly-son',
  }
  if (month >= 9 && month <= 11) return {
    season: 'Mùa mưa bão miền Trung',
    prefer: 'dong',
    notes: ['Ưu tiên đồng bằng / đô thị khi biển động.', 'Xác nhận lịch tàu trước khi ra đảo.', 'Đèo lên Măng Đen trơn — tránh đi đêm khi mưa lớn.'],
    pick: 'ba-ngay-tiet-kiem',
  }
  return {
    season: 'Đầu năm · ôn hòa',
    prefer: 'dong',
    notes: ['Thời tiết ôn hòa hơn: kết hợp núi Ấn, Mỹ Khê và ẩm thực thành phố.', 'Vẫn kiểm tra gió biển nếu đi đảo.'],
    pick: 'mot-ngay-van-hoa',
  }
}

export function weatherLine(label: string, data?: Forecast) {
  if (!data) return `${label}: chưa có dự báo.`
  const a = advisory(data)
  const flags = [a.rain && 'mưa lớn', a.wind && 'gió mạnh / biển động', a.fog && 'sương mù đèo'].filter(Boolean).join(', ')
  return `${label}: ${data.now.temp ?? '—'}°C, ${condition(data.now.code)}${flags ? ` · ${flags}` : ''}.`
}

export function fallbackAdvice(sea?: Forecast, highland?: Forecast, days = 3, tags: Interest[] = []): { summary: string; days: { title: string; stops: string[] }[]; itineraryId: string } {
  const hint = seasonHint()
  const id = tags.includes('bien') && hint.prefer !== 'nui' ? 'hai-ngay-ly-son' : hint.pick
  const trip = itineraries.find(t => t.id === id) ?? itineraries[0]
  const used = trip.days.slice(0, Math.max(1, Math.min(days, trip.days.length)))
  return {
    summary: `${hint.season}. ${weatherLine('Lý Sơn / biển', sea)} ${weatherLine('Măng Đen', highland)} ${hint.notes.join(' ')}`,
    days: used.map(d => ({ title: itineraryText(d.title), stops: d.stops.map(s => `${s.slot}: ${stopName(s.id)} — ${itineraryText(s.activity)}`) })),
    itineraryId: trip.id,
  }
}

export function pickTemplate(id: string): Itinerary | undefined {
  return itineraries.find(t => t.id === id)
}
