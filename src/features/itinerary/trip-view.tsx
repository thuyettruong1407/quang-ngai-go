import { Link } from 'react-router-dom'
import { metadata, money, totals, type Trip, type Notify } from './model'

export function Receipt({ trip }: { trip: Trip }) {
  const { estimated, spent } = totals(trip)
  return (
    <aside className="trip-receipt">
      <p className="eyebrow">CHI PHÍ DỰ KIẾN</p>
      <h3>Cho một người</h3>
      <dl>
        {Object.entries(trip.costs).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{money(v)}</dd>
          </div>
        ))}
        <div className="trip-total">
          <dt>Tổng dự kiến</dt>
          <dd>{money(estimated)}</dd>
        </div>
        <div className="font-bold">
          <dt>Tổng thực chi</dt>
          <dd>{money(spent)}</dd>
        </div>
      </dl>
      {trip.source === 'template' && (
        <small>Chi phí mẫu được phân bổ theo hoạt động, chỉ để tham khảo.</small>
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
  return (
    <section className="mt-5">
      <h3>{trip.name}</h3>
      <p>{metadata(trip)}</p>
      <div className="trip-columns">
        <div>
          {trip.days.map((d) => (
            <section key={d.number} className="trip-day">
              <p className="eyebrow">NGÀY {d.number}</p>
              <h3>{d.title}</h3>
              {d.weather && <p>{d.weather}</p>}
              <ol>
                {d.activities.map((a, i) => (
                  <li key={i}>
                    <small>
                      {a.slot} · {a.done ? 'Hoàn thành' : 'Chưa hoàn thành'}
                    </small>
                    {a.href ? (
                      <Link
                        to={a.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => notify(`Mở ${a.name} ở tab mới`)}
                      >
                        {a.name} ↗
                      </Link>
                    ) : (
                      <strong>{a.name}</strong>
                    )}
                    {a.location !== a.name && <p>{a.location}</p>}
                    <p className="trip-stop-note">{a.description}</p>
                    <p>
                      Dự kiến {money(a.estimated)} · Đã chi {money(a.spent)}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
        <div className="grid gap-3">
          <Receipt trip={trip} />
          <button className="button button-primary" onClick={() => choose(trip)}>
            Chốt lịch trình này
          </button>
        </div>
      </div>
    </section>
  )
}
