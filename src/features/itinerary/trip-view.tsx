import { useLocale } from '../../lib/locale'
import { Link } from 'react-router-dom'
import { metadata, money, totals, type Trip, type Notify } from './model'
import { tripNote } from './trip-note'

export function Receipt({ trip }: { trip: Trip }) {
  const { t } = useLocale()

  const { estimated, spent } = totals(trip)
  return (
    <aside className="trip-receipt">
      <p className="eyebrow">{t("CHI PHÍ DỰ KIẾN")}</p>
      <h3>{t("Cho một người")}</h3>
      <dl>
        {Object.entries(trip.costs).map(([k, v]) => (
          <div key={k}>
            <dt>{k.replace(/^Ngày /, `${t('Ngày')} `)}</dt>
            <dd>{money(v)}</dd>
          </div>
        ))}
        <div className="trip-total">
          <dt>{t("Tổng dự kiến")}</dt>
          <dd>{money(estimated)}</dd>
        </div>
        <div className="font-bold">
          <dt>{t("Tổng thực chi")}</dt>
          <dd>{money(spent)}</dd>
        </div>
      </dl>
      {trip.source === 'template' && (
        <small>{t("Chi phí mẫu được phân bổ theo hoạt động, chỉ để tham khảo.")}</small>
      )}
    </aside>
  )
}

export function TripView({
  trip,
  choose,
  notify,
}: {
  trip: Trip
  choose: (t: Trip) => void
  notify: Notify
}) {
  const { t, lang } = useLocale()

  return (
    <section className="mt-5">
      <h3>{trip.source === 'weather' || trip.source === 'groq' ? `${t(trip.name.split(' · ')[0])} · ${trip.dayCount} ${lang === 'en' && trip.dayCount === 1 ? 'day' : t('ngày')}` : trip.name}</h3>
      <p>{metadata(trip, t, lang)}</p>
      <div className="trip-columns">
        <div>
          {trip.days.map((d) => (
            <section key={d.number} className="trip-day">
              <p className="eyebrow">{t("NGÀY")} {d.number}</p>
              <h3>{d.title}</h3>
              {d.weather && <p>{d.weather.split(/(?<=\.) /).map(part => t(part)).join(' ')}</p>}
              <ol>
                {d.activities.map((a, i) => (
                  <li key={i}>
                    <small>
                      {t(a.slot)} · {a.done ? t("Hoàn thành") : t("Chưa hoàn thành")}
                    </small>
                    {a.href ? (
                      <Link
                        to={a.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => notify(t("Mở {} ở tab mới", a.name))}
                      >
                        {t(a.name)} ↗
                      </Link>
                    ) : (
                      <strong>{t(a.name)}</strong>
                    )}
                    {a.location !== a.name && <p>{a.location}</p>}
                    <p className="trip-stop-note">{tripNote(a.description, trip.source, t)}</p>
                    {(trip.source !== 'groq' && trip.source !== 'weather') && <p>{t("Dự kiến")} {money(a.estimated)} {t("· Đã chi")} {money(a.spent)}
                    </p>}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
        <div className="grid gap-3">
          {trip.source === 'groq' || trip.source === 'weather' ? <p>{t("Chi phí chưa được ước tính. Bạn có thể bổ sung sau khi chốt lịch.")}</p> : <Receipt trip={trip} />}
          <button className="button button-primary" onClick={() => choose(trip)}>{t("Chốt lịch trình này")}</button>
        </div>
      </div>
    </section>
  )
}
