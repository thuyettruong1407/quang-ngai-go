import { Thermometer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { areas } from '../../data/weather-areas'
import { useForecast } from '../../features/weather/use-forecast'
import { condition } from '../../lib/open-meteo'

export function WeatherChip() {
  const { result } = useForecast(areas[0])
  const now = result?.data?.now
  return <Link className="weather-chip" to="/thoi-tiet"><span className="weather-icon"><Thermometer size={20} /></span><span className="weather-copy"><b>Trung tâm Quảng Ngãi</b><em>{now ? `${now.temp ?? '—'}° · ${condition(now.code)}` : result?.error ? 'Chưa có dự báo' : 'Đang tải…'}</em></span><small>Xem 3 ngày →</small></Link>
}