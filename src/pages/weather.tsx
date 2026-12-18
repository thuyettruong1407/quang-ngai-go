import { useLocale } from '../lib/locale'
import { useEffect, useRef, useState } from 'react'
import { Alerts } from '../features/offers/cloud-offers'
import { CloudSun, LocateFixed } from 'lucide-react'
import { areas, type WeatherArea } from '../data/weather-areas'
import { advisory, condition, type Forecast } from '../lib/open-meteo'
import { useForecast } from '../features/weather/use-forecast'
import '../features/weather/weather.css'

function AreaPicker({ area, choose }: { area: WeatherArea; choose: (a: WeatherArea) => void }) {
  const { t } = useLocale()

  const [status, setStatus] = useState(''), request = useRef(0)
  useEffect(() => () => { request.current++ }, [])
  function locate() {
    const token = ++request.current
    if (!window.isSecureContext || !navigator.geolocation) { setStatus('Cần HTTPS hoặc localhost và trình duyệt hỗ trợ GPS.'); return }
    setStatus('Đang tìm vị trí…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (token !== request.current) return
      if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude) || Math.abs(coords.latitude) > 90 || Math.abs(coords.longitude) > 180) { setStatus('Tọa độ GPS không hợp lệ.'); return }
      choose({ id: 'gps', name: 'Vị trí hiện tại', lat: coords.latitude, lon: coords.longitude }); setStatus('')
    }, e => {
      if (request.current === token) setStatus(e.code === 1 ? 'Bạn đã từ chối GPS. Hãy chọn khu vực hoặc cho phép vị trí trong trình duyệt.' : e.code === 3 ? 'GPS hết thời gian chờ. Hãy thử lại.' : 'Không xác định được vị trí. Hãy kiểm tra GPS.')
    }, { timeout: 10000, maximumAge: 60000 })
  }
  return <><div className="wx-picker" role="group" aria-label={t("Chọn khu vực")}>{areas.map(a => <button key={a.id} aria-pressed={area.id === a.id} onClick={() => { request.current++; setStatus(''); choose(a) }}>{t(a.name)}</button>)}<button aria-pressed={area.id === 'gps'} disabled={status === 'Đang tìm vị trí…'} onClick={locate}><LocateFixed size={16} /> {t("Vị trí hiện tại")}</button></div><p role="status">{t(status)}</p></>
}

function HourlyStrip({ hours }: { hours: Forecast['hours'] }) {
  const { t } = useLocale()

  const [all, setAll] = useState(false)
  const days = [...new Set(hours.map(h => h.time.slice(0, 10)))]
  return <section><div className="wx-title"><h2>{t("Dự báo theo giờ")}</h2><button aria-pressed={all} onClick={() => setAll(!all)}>{all ? t("Thu gọn mỗi 3 giờ") : t("Xem từng giờ")}</button></div>
    <ul className="wx-strip" aria-label={t("Tổng quan theo ngày")}>{days.map(day => { const readings=hours.filter(h => h.time.startsWith(day)), temps=readings.flatMap(h => h.temp === null ? [] : [h.temp]); return <li key={day}><b>{day.split('-').reverse().join('/')}</b><span>{temps.length ? `${Math.min(...temps)}–${Math.max(...temps)}°C` : t("Chưa có nhiệt độ")}</span><small>{t("Mưa")} {readings.every(h => h.rain !== null) ? readings.reduce((s,h) => s+(h.rain ?? 0),0).toFixed(1)+' mm' : '—'}</small></li> })}</ul>
    {days.map(day => <section key={day}><h3>{t("Ngày")} {day.split('-').reverse().join('/')}</h3><ul className="wx-strip" tabIndex={0} aria-label={t("Dự báo ngày {}", day)}>{hours.filter(h => h.time.startsWith(day) && (all || Number(h.time.slice(11, 13)) % 3 === 0)).map(h => <li key={h.time}><time>{h.time.slice(11)}</time><b>{h.temp ?? '—'}°C</b><span>{t(condition(h.code))}</span><small>{t("Mưa")} {h.rain ?? '—'} mm · {h.chance ?? '—'}%</small><small>{t("Gió")} {h.wind ?? '—'} km/h</small></li>)}</ul></section>)}
  </section>
}
function Outlook({ data, area }: { data: Forecast; area: WeatherArea }) {
  const { t } = useLocale()

  const n = data.now, alert = advisory(data), month = Number(n.time.slice(5, 7))
  const note = area.id === 'gps' ? 'Khí hậu thay đổi theo địa hình. Hãy đối chiếu dự báo tại điểm đến trước khi khởi hành.' : area.id === 'mang-den' ? 'Ở cao nguyên, sáng sớm và chiều tối có thể se lạnh. Mang áo khoác nhẹ khi đi bộ.' : month >= 9 && month <= 11 ? 'Mùa mưa miền Trung: kiểm tra bản tin bão, lũ và lịch tàu trước chuyến đi.' : month >= 5 && month <= 8 ? 'Mùa hè: mang nước, đồ chống nắng và áo mưa nhẹ cho những cơn mưa chiều.' : 'Ven biển có thể nhiều gió. Kiểm tra lịch tàu nếu đi đảo.'
  return <><div className="wx-outlook"><section className="wx-now"><p className="eyebrow">{t("HIỆN TẠI ·")} {n.time.slice(11)} {t("· GIỜ VIỆT NAM")}</p><h2>{t(area.name)}</h2><p className="wx-temp">{n.temp ?? '—'}°C <span>{t(condition(n.code))}</span></p><dl>{[['Độ ẩm', `${n.humidity ?? '—'}%`], [t('Mưa ({} phút)', n.interval / 60), `${n.rain ?? '—'} mm`], ['Gió', `${n.wind ?? '—'} km/h`]].map(([label, val]) => <div key={label}><dt>{t(label)}</dt><dd>{val}</dd></div>)}</dl></section>
    {(alert.rain || alert.wind || alert.fog) && <aside className="wx-alert" role="status"><h3>{t("Lưu ý trong 24 giờ tới")}</h3>{alert.rain && <p>{t("Có thể mưa lớn: từ 10 mm trong một giờ.")}</p>}{alert.wind && <p>{t("Có thể có gió mạnh: từ 40 km/h.")}</p>}{alert.fog && <p>{t("Sương mù có thể giảm tầm nhìn trên đèo.")}</p>}{alert.wind && area.id === 'ly-son' && <p>{t("Kiểm tra bản tin biển động và thông báo của cảng trước khi ra đảo.")}</p>}<small>{t("Ngưỡng tham khảo từ mô hình, không thay thế cảnh báo khí tượng chính thức.")}</small></aside>}
    </div><HourlyStrip hours={data.hours} /><aside className="wx-note"><h3>{t("Ghi chú mùa · Tháng")} {month}</h3><p>{t(note)}</p></aside></>
}
function RegionWeather({ area }: { area: WeatherArea }) {
  const { t } = useLocale()

  const {result, retry} = useForecast(area), now = result?.data?.now
  return <article><h3>{t(area.name)}</h3>{now ? <p>{now.temp ?? '—'}°C · {t(condition(now.code))} · {now.time.slice(11)}</p> : result?.error ? <button onClick={retry}>{t("Chưa có dữ liệu · Thử lại")}</button> : <p role="status">{t("Đang tải…")}</p>}</article>
}
export function WeatherPage() {
  const { t } = useLocale()

  const [area, choose] = useState(areas[0]), { result, retry } = useForecast(area)
  return <section className="container wx"><header className="wx-header"><p className="eyebrow"><CloudSun size={18} /> {t("BẢN TIN HÀNH TRÌNH")}</p><h1>{t("Thời tiết Quảng Ngãi")}</h1></header><Alerts/><AreaPicker area={area} choose={choose} />
    {result?.data ? <Outlook data={result.data} area={area} /> : result?.error ? <div className="wx-note" role="status"><p>{t(result.error)}</p><button onClick={retry}>{t("Thử lại")}</button></div> : <p role="status">{t("Đang tải dự báo cho")} {t(area.name)}…</p>}
    <section className="wx-compare"><h2>{t("Từ đảo lên cao nguyên")}</h2><div className="wx-compare-grid"><RegionWeather area={areas[1]} /><RegionWeather area={areas[3]} /></div><p>{t("Măng Đen cao khoảng 1.200 m. Mang theo áo ấm và tránh đi đèo khi sương dày.")}</p></section><footer>{t("Nguồn dự báo:")} <a href="https://open-meteo.com/">Open-Meteo</a> {t("· Giờ Việt Nam (UTC+7)")}</footer></section>
}