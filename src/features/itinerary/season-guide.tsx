import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LoaderCircle, Sparkles } from 'lucide-react'
import { areas } from '../../data/weather-areas'
import { useForecast } from '../weather/use-forecast'
import { advisory, condition } from '../../lib/open-meteo'
import { analyzeSeason } from '../../lib/gemini'
import type { Preferences } from '../../lib/match-itinerary'
import type { Notify, Trip } from './model'
import { TripView } from './trip-view'

type Weather = ReturnType<typeof useForecast>
type Props = {
  prefs: Preferences
  sea: Weather
  highland: Weather
  notify: Notify
  choose: (trip: Trip) => void
}
export function SeasonGuide(props: Partial<Props> = {}) {
  return (
    <section className={props.prefs ? 'season-guide' : 'container season-guide'}>
      <div className="season-head">
        <p className="eyebrow">
          <Sparkles size={16} /> GỢI Ý THEO MÙA
        </p>
        <h2>Biển đang nắng, núi đang se?</h2>
        <p className="season-lead">
          Đối chiếu Lý Sơn, Mỹ Khê và Sa Huỳnh với Măng Đen để xếp lịch vừa mùa, vừa sức.
        </p>
        {props.prefs && props.sea && props.highland && props.notify && props.choose ? (
          <Analysis
            prefs={props.prefs}
            sea={props.sea}
            highland={props.highland}
            notify={props.notify}
            choose={props.choose}
          />
        ) : (
          <Link className="button button-primary" to="/lich-trinh?ngay=3#goi-y">
            Chọn sở thích và phân tích theo mùa
          </Link>
        )}
      </div>
    </section>
  )
}
function Analysis({ prefs, sea, highland, notify, choose }: Props) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [result, setResult] = useState<Awaited<ReturnType<typeof analyzeSeason>>>()
  async function run() {
    const coast = sea.result?.data,
      mountain = highland.result?.data
    if (!coast || !mountain) {
      if (sea.result?.error) sea.retry()
      if (highland.result?.error) highland.retry()
      const message = 'Đang tải thời tiết Lý Sơn và Măng Đen. Vui lòng thử lại khi có dự báo.'
      setError(message)
      notify(message, 'warning')
      return
    }
    setBusy(true)
    setError('')
    notify('Đang phân tích thời tiết và xếp lịch…')
    try {
      const next = await analyzeSeason(prefs, coast, mountain)
      setResult(next)
      notify('Đã có lịch trình theo mùa.', 'success')
    } catch (e) {
      const message =
        e instanceof SyntaxError
          ? 'Máy chủ trả về dữ liệu không hợp lệ.'
          : e instanceof TypeError || e instanceof DOMException
            ? 'Không kết nối được dịch vụ. Hãy kiểm tra mạng và thử lại.'
            : e instanceof Error
              ? e.message
              : 'Không phân tích được lịch trình.'
      setError(message)
      notify(message, 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button className="button button-primary" disabled={busy} aria-busy={busy} onClick={run}>
        {busy ? (
          <>
            <LoaderCircle className="animate-spin" size={18} />
            Đang phân tích thời tiết & xếp lịch…
          </>
        ) : (
          'Phân tích & Gợi ý theo mùa'
        )}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-red-800">
          {error}
        </p>
      )}
      {result && (
        <div className="season-result">
          <p className="season-quote">{result.summary}</p>
          <TripView trip={result.trip} choose={choose} notify={notify} />
        </div>
      )}
    </>
  )
}
export function ForecastPanel({ sea, highland, notify }: Pick<Props, 'sea' | 'highland' | 'notify'>) {
  return (
    <section className="trip-book">
      <h3>Dự báo thời tiết</h3>
      {[sea, highland].map(({ result, retry }, i) => {
        const data = result?.data,
          alerts = data && advisory(data),
          area = areas[i ? 3 : 1]
        return (
          <div key={area.id} className="mt-3">
            <strong>{area.name}</strong>
            {data ? (
              <>
                <p>
                  {condition(data.now.code)} · {data.now.temp ?? '—'}°C · Gió {data.now.wind ?? '—'} km/h
                </p>
                <p>
                  {alerts?.rain && 'Nguy cơ mưa lớn. '}
                  {alerts?.wind && 'Gió mạnh. '}
                  {alerts?.fog && 'Lưu ý sương mù.'}
                </p>
                <div className="flex flex-wrap gap-3 text-sm">
                  {data.hours
                    .filter((h) => h.time > data.now.time)
                    .slice(0, 3)
                    .map((h) => (
                      <span key={h.time}>
                        {h.time.slice(-5)} · {h.temp ?? '—'}°C
                      </span>
                    ))}
                </div>
              </>
            ) : result?.error ? (
              <>
                <p>{result.error}</p>
                <button
                  className="button"
                  onClick={() => {
                    retry()
                    notify(`Đang tải lại dự báo ${area.name}.`)
                  }}
                >
                  Thử lại
                </button>
              </>
            ) : (
              <p>Đang tải dự báo…</p>
            )}
          </div>
        )
      })}
    </section>
  )
}
