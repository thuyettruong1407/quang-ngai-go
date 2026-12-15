import { condition } from './open-meteo'

export const regions = [
  { name: 'TP. Quảng Ngãi', lat: 15.1205, lng: 108.8045 },
  { name: 'Đảo Lý Sơn', lat: 15.3814, lng: 109.1172 },
  { name: 'Biển Sa Huỳnh', lat: 14.6647, lng: 109.0608 },
  { name: 'Măng Đen', lat: 14.5919, lng: 108.2936 },
]
export type Daily = { date: string; min: number; max: number; rain: number; wind: number; code: number }
export const displayDate = (iso: string) => iso.split('-').reverse().join('/')
export function localDate(offset = 0) {
  return new Date(Date.now() + (7 + offset * 24) * 3600000).toISOString().slice(0, 10)
}
export function outlook(d: Daily) {
  const wet = d.rain >= 60 || d.code >= 45, windy = d.wind >= 30
  const label = `${windy ? '💨' : wet ? '☔' : d.code <= 1 ? '☀️' : '☁️'} ${condition(d.code)}${windy ? ' · Gió mạnh' : ''}`
  const advice = [windy && 'Tránh tắm biển và đi tàu ra Lý Sơn; chọn phương án trên đất liền.', wet && 'Ưu tiên nơi có mái che; mang áo mưa hoặc ô.', !wet && d.rain < 30 && 'Tham quan ngoài trời sáng sớm hoặc chiều muộn; mang nước và chống nắng.', !wet && d.rain >= 30 && 'Mang áo khoác nhẹ và theo dõi mưa trước khi ra ngoài.'].filter(Boolean).join(' ')
  return { wet, windy, label, advice }
}
export async function forecastDays(region: typeof regions[number], start: string, count: number) {
  const fields = ['weather_code','temperature_2m_max','temperature_2m_min','precipitation_probability_max','wind_speed_10m_max']
  const query = new URLSearchParams({ latitude: String(region.lat), longitude: String(region.lng), daily: fields.join(','), timezone: 'Asia/Ho_Chi_Minh', forecast_days: '7' })
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { signal: AbortSignal.timeout(12000) })
  if (!r.ok) throw new Error('Không tải được dự báo thời tiết. Vui lòng thử lại.')
  const { daily } = await r.json()
  const from = daily?.time?.indexOf(start) ?? -1
  if (from < 0 || from + count > daily.time.length) throw new Error('Toàn bộ chuyến đi phải nằm trong 7 ngày dự báo.')
  return Array.from({ length: count }, (_, n): Daily => {
    const i = from + n, [code,max,min,rain,wind] = fields.map(f => daily[f]?.[i])
    if (![code,max,min,rain,wind].every(Number.isFinite) || rain < 0 || rain > 100 || wind < 0 || min > max) throw new Error('Dự báo chưa đủ dữ liệu. Hãy thử lại sau.')
    return { date: daily.time[i], code,max,min,rain,wind }
  })
}