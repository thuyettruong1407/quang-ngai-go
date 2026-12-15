import { useLocale } from '../lib/locale'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowUpRight, BookOpen, Trash2, X } from 'lucide-react'
import { itineraries } from '../data/itineraries'
import { areas } from '../data/weather-areas'
import { usePlaces, usePartners, useTrips } from '../lib/catalog'
import { useSession } from '../lib/session'
import { parseTrip } from '../lib/match-itinerary'
import { useForecast } from '../features/weather/use-forecast'
import { SeasonGuide, ForecastPanel } from '../features/itinerary/season-guide'
import { TripNotebook } from '../features/itinerary/trip-notebook'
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
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }))
}

export function ItineraryPage() {
  const { t } = useLocale()

  const { user, loading } = useSession()
  if (loading)
    return (
      <p className="container" role="status">{t("Đang mở sổ tay…")}</p>
    )
  return <Planner key={user?.uid ?? 'guest'} uid={user?.uid} />
}

function Planner({ uid }: { uid?: string }) {
  const { t } = useLocale()

  const [toast, setToast] = useState<{ text: string; tone: Parameters<Notify>[1] }>()
  const notify: Notify = (text, tone = 'info') => setToast({ text, tone })
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(undefined), 3000)
    return () => clearTimeout(timer)
  }, [toast])
  const [params] = useSearchParams()
  const prefs = parseTrip(params)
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
  useEffect(() => {
    if (window.location.hash === '#goi-y') scroll('goi-y')
  }, [])
  function choose(trip: Trip) {
    if (book.deleting) return notify(t("Vui lòng đợi xóa lịch trình xong."))
    if (book.trip && !window.confirm(t("Thay lịch trình đang chỉnh sửa bằng lịch mới?")))
      return notify(t("Đã giữ lịch trình hiện tại."))
    book.choose(trip)
    bump((n) => n + 1)
    setCreate(false)
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return (
    <article className="container trip">
      <header className="trip-hero">
        <p className="eyebrow">{t("QUẢNG NGÃI GO · SỔ TAY RIÊNG")}</p>
        <h1>{t("Sổ tay hành trình")}</h1>
      </header>
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2>{t("Lịch trình đã chốt")}</h2>
          {book.trip && (
            <button
              className="button border border-red-200 text-red-800 hover:bg-red-50"
              disabled={book.saving || book.deleting}
              onClick={book.remove}
            >
              <Trash2 size={16} aria-hidden="true" />
              {book.deleting ? t("Đang xóa…") : t("Xóa lịch trình")}
            </button>
          )}
        </div>
        {book.error && (
          <p role="alert" className="text-red-800">
            {t(book.error)}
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
            <p>{t("Chưa có lịch trình nào được chốt. Bạn có thể tự lên kế hoạch hoặc chọn một gợi ý bên dưới.")}</p>
            <div className="flex flex-wrap gap-3">
              <button
                className="button button-primary"
                aria-expanded={create}
                onClick={() => {
                  setCreate(!create)
                  notify(create ? t("Đã đóng phần tạo mới.") : t("Chọn số ngày để bắt đầu."))
                }}
              >
                {create ? t("Hủy tạo") : t("Tự tạo lịch trình mới")}
              </button>
              <button
                className="button"
                onClick={() => {
                  scroll('goi-y')
                }}
              >{t("Xem gợi ý theo mùa ↓")}</button>
            </div>
            {create && (
              <div className="trip-picker mt-4 flex flex-wrap gap-2">
                {([...levels, 5] as const).map((days) => (
                  <button key={days} onClick={() => choose(blank({ ...prefs, days }))}>{t("Tạo")} {days} {t("ngày")}</button>
                ))}
              </div>
            )}
          </div>
        )}
        {book.legacy.map((trip) => (
          <button key={trip.name} className="button" onClick={() => choose(trip)}>{t("Mở sổ cũ ·")} {trip.name}
          </button>
        ))}
      </section>
      <SeasonGuide prefs={prefs} sea={sea} highland={highland} notify={notify} choose={choose} />
      <div className="trip-columns">
        <section className="trip-book">
          <h3>{t("Dịch vụ cho chuyến đi")}</h3>
          <p>{t("Tra cứu trên Google Maps và xác nhận giá với nhà cung cấp.")}</p>
          <div className="flex flex-wrap gap-2">
            {services.map(([label, query]) => (
              <a
                key={label}
                target="_blank"
                rel="noopener noreferrer"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
                onClick={() => notify(t("{} · Mở Google Maps ở tab mới.", label))}
              >
                {t(label)}
                <ArrowUpRight size={14} />
              </a>
            ))}
          </div>
        </section>
        <ForecastPanel sea={sea} highland={highland} notify={notify} />
      </div>
      {toast && (
        <div className="trip-toast" data-tone={toast.tone} role="status">
          <span>{t(toast.text)}</span>
          <button aria-label={t("Đóng thông báo")} onClick={() => setToast(undefined)}>
            <X size={18} />
          </button>
        </div>
      )}
    </article>
  )
}
