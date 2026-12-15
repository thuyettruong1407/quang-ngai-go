import { useLocale } from '../../lib/locale'
import { Thermometer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { areas } from '../../data/weather-areas'
import { useForecast } from '../../features/weather/use-forecast'
import { condition } from '../../lib/open-meteo'

export function WeatherChip() {
  const { t } = useLocale()

  const { result } = useForecast(areas[0])
  const now = result?.data?.now
  return <Link className="weather-chip" to="/thoi-tiet"><span className="weather-icon"><Thermometer size={20} /></span><span className="weather-copy"><b>{t("Trung tâm Quảng Ngãi")}</b><em>{now ? `${now.temp ?? '—'}° · ${t(condition(now.code))}` : result?.error ? t("Chưa có dự báo") : t("Đang tải…")}</em></span><small>{t("Xem 3 ngày →")}</small></Link>
}