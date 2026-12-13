import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowUpRight, BookOpen, Route, Trash2, X } from 'lucide-react'
import { budgets, interests, itineraries, type Interest } from '../data/itineraries'
import { areas } from '../data/weather-areas'
import { usePlaces, usePartners, useTrips } from '../lib/catalog'
import { useSession } from '../lib/session'
import { matchItineraries, parseTrip, type Preferences } from '../lib/match-itinerary'
import { useForecast } from '../features/weather/use-forecast'
import { SeasonGuide, ForecastPanel } from '../features/itinerary/season-guide'
import { TripNotebook } from '../features/itinerary/trip-notebook'
import { TripView } from '../features/itinerary/trip-view'
import { blank, fromTemplate, validTemplate, type Notify, type Trip } from '../features/itinerary/model'
import { useNotebook } from '../features/itinerary/use-notebook'
import '../features/itinerary/trip.css'

const levels = [1, 2, 3] as const
const services = [
  ['Tìm vé tàu', 'vé tàu Sa Kỳ Lý Sơn'],
  ['Tìm homestay', 'homestay Quảng Ngãi'],
  ['Thuê xe', 'thuê xe Quảng Ngãi'],
  ['Xe lên Măng Đen', 'xe Quảng Ngãi đi Măng Đen'],
  ['Tour địa phương', 'tour địa phương Quảng Ngãi'],
]
function scroll(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }))
}

export function ItineraryPage() {
  const { user, loading } = useSession()
  if (loading)
    return (
      <p className="container" role="status">
        Đang mở sổ tay…
      </p>
    )
  return <Planner key={user?.uid ?? 'guest'} uid={user?.uid} />
}

function Planner({ uid }: { uid?: string }) {
  const [toast, setToast] = useState<{ text: string; tone: Parameters<Notify>[1] }>()
  const notify: Notify = (text, tone = 'info') => setToast({ text, tone })
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(undefined), 3000)
    return () => clearTimeout(timer)
  }, [toast])
  const [params, setParams] = useSearchParams()
  const prefs = parseTrip(params)
  const [draft, setDraft] = useState(prefs)
  const [create, setCreate] = useState(false)
  const [version, bump] = useState(0)
  const { rows: cloud } = useTrips(),
    { rows: places } = usePlaces(),
    { rows: partners } = usePartners()
  const sea = useForecast(areas[1]),
    highland = useForecast(areas[3])
  const templates = useMemo(() => {
    const valid = cloud.filter(validTemplate)
    return valid.length ? valid : itineraries
  }, [cloud])
  const choices = useMemo(
    () =>
      templates.map((t) =>
        fromTemplate(t, parseTrip(params).budget, (s) => {
          const rows = s.route === 'diem-den' ? places : partners
          return rows.find((r) => r.id === s.id || ('slug' in r && r.slug === s.id))
        }),
      ),
    [templates, params, places, partners],
  )
  const book = useNotebook(uid, templates, choices, notify)
  const filtered = params.has('ngay') || params.has('gia') || params.has('so-thich')
  const matches = matchItineraries(templates, prefs)
  const results = filtered ? matches.map((m) => m.t) : templates
  const current = results.find((t) => t.id === params.get('mau')) ?? results[0]
  const close = filtered && !matches[0]?.exact
  const note = close
    ? 'Chưa có mẫu khớp hoàn toàn. Đây là các phương án gần nhất.'
    : `${results.length} lịch trình ${filtered ? 'phù hợp' : 'mẫu'}.`
  useEffect(() => {
    if (window.location.hash === '#goi-y') scroll('goi-y')
  }, [])
  function choose(t: Trip) {
    if (book.deleting) return notify('Vui lòng đợi xóa lịch trình xong.')
    if (book.trip && !window.confirm('Thay lịch trình đang chỉnh sửa bằng lịch mới?'))
      return notify('Đã giữ lịch trình hiện tại.')
    book.choose(t)
    bump((n) => n + 1)
    setCreate(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function update(patch: Partial<Preferences>, message: string) {
    setDraft({ ...draft, ...patch })
    notify(message)
  }
  function submit() {
    const query = new URLSearchParams({ ngay: String(draft.days), gia: String(draft.budget) })
    if (draft.tags.length) query.set('so-thich', draft.tags.join(','))
    setParams(query)
    const found = matchItineraries(templates, draft)
    if (found[0]?.exact) notify(`Tìm thấy ${found.length} lịch trình phù hợp.`, 'success')
    else notify('Chưa khớp hoàn toàn. Đã chọn các mẫu gần nhất.', 'warning')
    scroll('ket-qua')
  }
  return (
    <article className="container trip">
      <header className="trip-hero">
        <p className="eyebrow">QUẢNG NGÃI GO · SỔ TAY RIÊNG</p>
        <h1>Sổ tay hành trình</h1>
      </header>
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2>Lịch trình đã chốt</h2>
          {book.trip && (
            <button
              className="button border border-red-200 text-red-800 hover:bg-red-50"
              disabled={book.saving || book.deleting}
              onClick={book.remove}
            >
              <Trash2 size={16} aria-hidden="true" />
              {book.deleting ? 'Đang xóa…' : 'Xóa lịch trình'}
            </button>
          )}
        </div>
        {book.error && (
          <p role="alert" className="text-red-800">
            {book.error}
          </p>
        )}
        {book.trip ? (
          <div inert={book.deleting} aria-busy={book.deleting}>
            <TripNotebook
              key={version}
              trip={book.trip}
              change={book.change}
              save={book.save}
              saving={book.saving}
              notify={notify}
            />
          </div>
        ) : (
          <div className="trip-book">
            <BookOpen size={26} />
            <p>
              Chưa có lịch trình nào được chốt. Bạn có thể tự lên kế hoạch hoặc chọn một gợi ý bên dưới.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                className="button button-primary"
                aria-expanded={create}
                onClick={() => {
                  setCreate(!create)
                  notify(create ? 'Đã đóng phần tạo mới.' : 'Chọn số ngày để bắt đầu.')
                }}
              >
                {create ? 'Hủy tạo' : 'Tự tạo lịch trình mới'}
              </button>
              <button
                className="button"
                onClick={() => {
                  scroll('goi-y')
                  notify('Chọn sở thích để tìm lịch trình.')
                }}
              >
                Xem gợi ý bên dưới ↓
              </button>
            </div>
            {create && (
              <div className="trip-picker mt-4 flex flex-wrap gap-2">
                {([...levels, 5] as const).map((days) => (
                  <button key={days} onClick={() => choose(blank({ ...draft, days }))}>
                    Tạo {days} ngày
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {book.legacy.map((t) => (
          <button key={t.name} className="button" onClick={() => choose(t)}>
            Mở sổ cũ · {t.name}
          </button>
        ))}
      </section>
      <h2 id="goi-y">Gợi ý lịch trình</h2>
      <form
        className="trip-form"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <fieldset>
          <legend>Số ngày</legend>
          <div className="trip-chips">
            {([...levels, 5] as const).map((n) => (
              <label key={n} className={draft.days === n ? 'is-on' : ''}>
                <input
                  type="radio"
                  name="days"
                  checked={draft.days === n}
                  onChange={() => update({ days: n }, `Đã chọn ${n} ngày.`)}
                />
                <span>{n} ngày</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>
            Sở thích <small>· có thể chọn nhiều</small>
          </legend>
          <div className="trip-chips">
            {(Object.keys(interests) as Interest[]).map((tag) => {
              const on = draft.tags.includes(tag)
              return (
                <label key={tag} className={on ? 'is-on' : ''}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      update(
                        { tags: on ? draft.tags.filter((t) => t !== tag) : [...draft.tags, tag] },
                        `${on ? 'Đã bỏ' : 'Đã chọn'} ${interests[tag]}.`,
                      )
                    }
                  />
                  <span>{interests[tag]}</span>
                </label>
              )
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend>Ngân sách mỗi người</legend>
          <div className="trip-chips">
            {levels.map((n) => (
              <label key={n} className={draft.budget === n ? 'is-on' : ''}>
                <input
                  type="radio"
                  name="budget"
                  checked={draft.budget === n}
                  onChange={() => update({ budget: n }, `Ngân sách ${budgets[n - 1]}.`)}
                />
                <span>{budgets[n - 1]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button className="button button-primary">
          <Route size={16} /> Gợi ý lịch trình
        </button>
      </form>
      <SeasonGuide prefs={draft} sea={sea} highland={highland} notify={notify} choose={choose} />
      <section id="ket-qua">
        <h2>Lịch trình mẫu</h2>
        <p className="trip-status" role="status">
          {note}
        </p>
        <div className="trip-picker flex flex-wrap gap-2">
          {results.map((t) => (
            <button
              key={t.id}
              aria-pressed={current === t}
              onClick={() => {
                const next = new URLSearchParams(params)
                next.set('mau', t.id)
                setParams(next)
                notify(`Đang xem ${t.name}.`)
              }}
            >
              {t.name} · {t.days.length} ngày
            </button>
          ))}
        </div>
        {close && (
          <p className="mt-3">
            {current.days.length !== prefs.days &&
              `Mẫu có ${current.days.length} ngày thay vì ${prefs.days}. `}
            {prefs.tags.some((t) => !current.tags.includes(t)) &&
              `Thiếu nhóm ${prefs.tags
                .filter((t) => !current.tags.includes(t))
                .map((t) => interests[t])
                .join(', ')}. `}
            {prefs.budget < current.budget[0]
              ? 'Cao hơn ngân sách đã chọn.'
              : prefs.budget > current.budget[1]
                ? 'Thấp hơn ngân sách đã chọn.'
                : ''}
          </p>
        )}
        <TripView trip={choices[templates.indexOf(current)]} choose={choose} notify={notify} />
      </section>
      <div className="trip-columns">
        <section className="trip-book">
          <h3>Dịch vụ cho chuyến đi</h3>
          <p>Tra cứu trên Google Maps và xác nhận giá với nhà cung cấp.</p>
          <div className="flex flex-wrap gap-2">
            {services.map(([label, query]) => (
              <a
                key={label}
                target="_blank"
                rel="noopener noreferrer"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
                onClick={() => notify(`${label} · Mở Google Maps ở tab mới.`)}
              >
                {label}
                <ArrowUpRight size={14} />
              </a>
            ))}
          </div>
        </section>
        <ForecastPanel sea={sea} highland={highland} notify={notify} />
      </div>
      {toast && (
        <div className="trip-toast" data-tone={toast.tone} role="status">
          <span>{toast.text}</span>
          <button aria-label="Đóng thông báo" onClick={() => setToast(undefined)}>
            <X size={18} />
          </button>
        </div>
      )}
    </article>
  )
}
