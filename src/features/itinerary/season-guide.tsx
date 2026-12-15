import { useLocale } from '../../lib/locale'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { areas } from '../../data/weather-areas'
import { useForecast } from '../weather/use-forecast'
import { advisory, condition } from '../../lib/open-meteo'
import { SmartPlanner } from './smart-planner'
import type { Preferences } from '../../lib/match-itinerary'
import type { Notify, Trip } from './model'
import { usePlan } from '../../lib/plan'

type Weather = ReturnType<typeof useForecast>
type Props = {
  prefs: Preferences
  sea: Weather
  highland: Weather
  notify: Notify
  choose: (trip: Trip) => void
}
export function SeasonGuide(props: Partial<Props> = {}) {
  const { t } = useLocale()

  const tier = usePlan()
  return (
    <section id={props.prefs ? 'goi-y' : undefined} className={props.prefs ? 'season-guide' : 'container season-guide'}>
      <div className="season-head">
        <p className="eyebrow">
          <Sparkles size={16} /> {t("GỢI Ý THEO MÙA")}</p>
        <h2>{t("Biển đang nắng, núi đang se?")}</h2>
        <p className="season-lead">{t("Chọn khu vực và ngày đi để xếp lịch theo dự báo thời tiết 7 ngày.")}</p>
        {props.prefs && props.sea && props.highland && props.notify && props.choose && tier === 'premium' ? (
          <SmartPlanner prefs={props.prefs} notify={props.notify} choose={props.choose} />
        ) : props.prefs ? (
          <div className="trip-book">
            <p><strong>{t("Tính năng Premium")}</strong></p>
            <p>{t("Lịch trình theo thời tiết giúp bạn chọn điểm đi phù hợp với dự báo 7 ngày. Nâng cấp Premium để sử dụng tính năng này.")}</p>
            <Link className="button button-primary" to="/uu-dai">{t("Xem gói Premium →")}</Link>
          </div>
        ) : (
          <Link className="button button-primary" to="/lich-trinh?ngay=3#goi-y">{t("Xem gợi ý theo mùa")}</Link>
        )}
      </div>
    </section>
  )
}
export function ForecastPanel({ sea, highland, notify }: Pick<Props, 'sea' | 'highland' | 'notify'>) {
  const { t } = useLocale()

  return (
    <section className="trip-book">
      <h3>{t("Dự báo thời tiết")}</h3>
      {[sea, highland].map(({ result, retry }, i) => {
        const data = result?.data,
          alerts = data && advisory(data),
          area = areas[i ? 3 : 1]
        return (
          <div key={area.id} className="mt-3">
            <strong>{t(area.name)}</strong>
            {data ? (
              <>
                <p>
                  {t(condition(data.now.code))} · {data.now.temp ?? '—'}{t("°C · Gió")} {data.now.wind ?? '—'} km/h
                </p>
                <p>
                  {alerts?.rain && t("Nguy cơ mưa lớn.") + ' '}
                  {alerts?.wind && t("Gió mạnh.") + ' '}
                  {alerts?.fog && t("Lưu ý sương mù.")}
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
                <p>{t(result.error)}</p>
                <button
                  className="button"
                  onClick={() => {
                    retry()
                    notify(t("Đang tải lại dự báo {}.", area.name))
                  }}
                >{t("Thử lại")}</button>
              </>
            ) : (
              <p>{t("Đang tải dự báo…")}</p>
            )}
          </div>
        )
      })}
    </section>
  )
}
