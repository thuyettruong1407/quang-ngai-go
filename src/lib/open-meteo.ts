import type { WeatherArea } from '../data/weather-areas'

type Reading = { time: string; temp: number | null; code: number | null; rain: number | null; wind: number | null }
export type Forecast = { now: Reading & { humidity: number | null; interval: number }; hours: (Reading & { chance: number | null })[] }
const fields = ['temperature_2m', 'weather_code', 'precipitation', 'wind_speed_10m'] as const
const cache = new Map<string, { until: number; data: Forecast }>()
const invalid = () => new Error('Dữ liệu thời tiết không đúng định dạng. Hãy thử lại sau.')
function record(x: unknown): Record<string, unknown> {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw invalid()
  return x as Record<string, unknown>
}
function number(x: unknown) {
  if (x === null || (typeof x === 'number' && Number.isFinite(x))) return x
  throw invalid()
}
function time(x: unknown) {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x) || !Number.isFinite(Date.parse(x + '+07:00'))) throw invalid()
  return x
}
function parse(raw: unknown): Forecast {
  const root = record(raw), c = record(root.current), h = record(root.hourly)
  if (!Array.isArray(h.time) || h.time.length !== 72) throw invalid()
  function series(key: string) {
    const values = h[key]
    if (!Array.isArray(values) || values.length !== 72) throw invalid()
    return values.map(number)
  }
  const [temps, codes, rains, winds, chances] = [...fields, 'precipitation_probability'].map(series)
  if (typeof c.interval !== 'number' || !(c.interval > 0)) throw invalid()
  return { now: { time: time(c.time), temp: number(c.temperature_2m), code: number(c.weather_code), humidity: number(c.relative_humidity_2m), rain: number(c.precipitation), wind: number(c.wind_speed_10m), interval: c.interval },
    hours: h.time.map((t, i) => ({ time: time(t), temp: temps[i], code: codes[i], rain: rains[i], wind: winds[i], chance: chances[i] })) }
}
export async function getForecast(area: WeatherArea, signal: AbortSignal) {
  const latitude = area.lat.toFixed(3), longitude = area.lon.toFixed(3), key = `${latitude},${longitude}`
  const cached = cache.get(key)
  if (cached && cached.until > Date.now()) return cached.data
  const params = new URLSearchParams({ latitude, longitude, timezone: 'Asia/Ho_Chi_Minh', forecast_days: '3', wind_speed_unit: 'kmh',
    current: [...fields, 'relative_humidity_2m'].join(','), hourly: [...fields, 'precipitation_probability'].join(',') })
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal })
  if (!response.ok) throw new Error(response.status === 429 ? 'Open-Meteo đã giới hạn lượt gọi. Hãy thử lại sau.' : `Không tải được dự báo từ Open-Meteo (HTTP ${response.status}).`)
  const data = parse(await response.json())
  if (area.id !== 'gps') cache.set(key, { until: Date.now() + 900000, data })
  return data
}
export function condition(code: number | null) {
  if (code === null) return 'Chưa rõ tình trạng'
  if (code === 0) return 'Trời quang'
  if (code === 1) return 'Ít mây'
  if (code === 2 || code === 3) return 'Có mây'
  if ([45,48].includes(code)) return 'Sương mù'
  if ([51,53,55,56,57].includes(code)) return 'Mưa phùn'
  if ([61,63,65,66,67].includes(code)) return 'Mưa'
  if ([71,73,75,77,85,86].includes(code)) return 'Tuyết'
  if ([80,81,82].includes(code)) return 'Mưa rào'
  if ([95,96,99].includes(code)) return 'Giông'
  return 'Chưa rõ tình trạng'
}
export function advisory(data: Forecast) {
  const now = Date.parse(data.now.time + '+07:00')
  const upcoming = data.hours.filter(h => { const dt = Date.parse(h.time + '+07:00') - now; return dt >= 0 && dt < 86400000 })
  return { fog: upcoming.some(h => h.code === 45 || h.code === 48), rain: upcoming.some(h => (h.rain ?? 0) >= 10), wind: upcoming.some(h => (h.wind ?? 0) >= 40) }
}