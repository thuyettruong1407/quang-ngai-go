import { usePlan } from '../lib/plan'
import { TripNotebook } from '../features/itinerary/trip-notebook'
import { SeasonGuide } from '../features/itinerary/season-guide'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, Route } from 'lucide-react'
import { budgets, interests, itineraries as localTrips, type Interest, type Itinerary } from '../data/itineraries'
import { usePlaces,usePartners,useTrips } from '../lib/catalog'
import { itineraryText, stopName } from '../lib/itinerary-labels'

import { matchItineraries, parseTrip, type Preferences } from '../lib/match-itinerary'
import '../features/itinerary/trip.css'

const levels = [1, 2, 3] as const
const tags = Object.keys(interests) as Interest[]
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

function TripForm({ initial, submit }: { initial: Preferences; submit: (value: Preferences) => void }) {
  const [draft, setDraft] = useState(initial)
  return <form className="trip-form" onSubmit={e => { e.preventDefault(); submit(draft) }}>
    <fieldset><legend>Số ngày</legend><div className="trip-chips">{([...levels,5] as const).map(n => <label key={n} className={n === draft.days ? 'is-on' : ''}><input type="radio" name="days" checked={n === draft.days} onChange={() => setDraft({ ...draft, days: n })} /><span>{n} ngày</span></label>)}</div></fieldset>
    <fieldset><legend>Sở thích <small>· có thể chọn nhiều</small></legend><div className="trip-chips">{tags.map(tag => <label key={tag} className={draft.tags.includes(tag) ? 'is-on' : ''}><input type="checkbox" checked={draft.tags.includes(tag)} onChange={e => setDraft({ ...draft, tags: e.target.checked ? [...draft.tags, tag] : draft.tags.filter(t => t !== tag) })} /><span>{interests[tag]}</span></label>)}</div></fieldset>
    <fieldset><legend>Ngân sách mỗi người</legend><div className="trip-chips">{levels.map(n => <label key={n} className={n === draft.budget ? 'is-on' : ''}><input type="radio" name="budget" checked={n === draft.budget} onChange={() => setDraft({ ...draft, budget: n })} /><span>{budgets[n - 1]}</span></label>)}</div></fieldset>
    <button type="submit" className="button button-primary"><Route size={16} /> Gợi ý lịch trình</button>
  </form>
}

function DayTimeline({ trip }: { trip: Itinerary }) {
  const {rows:destinations}=usePlaces(),{rows:eateries}=usePartners()
  return <section className="trip-days" aria-label="Chi tiết từng ngày">{trip.days.map((day, i) => <section key={day.title} className="trip-day"><p className="eyebrow">NGÀY {String(i + 1).padStart(2, '0')}</p><h3>{itineraryText(day.title)}</h3><ol>{day.stops.map(stop => {
    const rows = stop.route === 'diem-den' ? destinations : eateries
    const item = rows.find(p => p.id === stop.id) ?? rows.find(p => 'slug' in p && p.slug === stop.id)
    const label = stopName(stop.id, item?.name)
    return <li key={`${stop.slot}-${stop.id}`}><small>{stop.slot}</small>{item ? <Link to={`/${stop.route}/${item.id}`}>{label} ↗</Link> : <strong>{label}</strong>}<p className="trip-stop-note">{itineraryText(stop.activity)}</p></li>
  })}</ol></section>)}</section>
}
function CostSummary({ trip }: { trip: Itinerary }) {
  return <section className="trip-receipt"><p className="eyebrow">CHI PHÍ DỰ KIẾN</p><h3>Cho một người</h3><dl>{Object.entries(trip.costs).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{money.format(value)}</dd></div>)}<div className="trip-total"><dt>Tổng dự kiến</dt><dd>{money.format(Object.values(trip.costs).reduce((a, b) => a + b, 0))}</dd></div></dl><small>Giá mẫu cho cả chuyến, chưa gồm mua sắm và chi phí phát sinh.</small></section>
}
function BookingLinks() {
  return <section className="trip-book"><h3>Dịch vụ cho chuyến đi</h3><p>Tra cứu trên Google Maps; xác nhận giá và đặt trực tiếp với nhà cung cấp.</p>{[['Tìm vé tàu', 'vé tàu Sa Kỳ Lý Sơn'], ['Tìm homestay', 'homestay Quảng Ngãi'], ['Thuê xe', 'thuê xe Quảng Ngãi'], ['Xe lên Măng Đen','xe đi Măng Đen'], ['Tour địa phương','tour Quảng Ngãi']].map(([label, query]) => <a key={label} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer">{label} <ArrowUpRight size={14} /></a>)}</section>
}
export function ItineraryPage() {
  const {rows:cloudTrips}=useTrips()
  const itineraries = (cloudTrips.length ? cloudTrips : localTrips).filter(t => Array.isArray(t.days) && t.days.length)
  const [params, setParams] = useSearchParams()
  const free = usePlan() === 'free'
  const prefs = parseTrip(params)
  const pool = free ? itineraries.filter(t => t.id === 'rung-bien-dao') : itineraries
  const matches = matchItineraries(pool.length ? pool : itineraries, prefs)
  const current = matches.find(r => r.t.id === params.get('mau')) ?? matches[0]
  function submit(p: Preferences) {
    const query = new URLSearchParams({ ngay: String(p.days), gia: String(p.budget) })
    if (p.tags.length) query.set('so-thich', p.tags.join(','))
    setParams(query)
  }
  return <article className="container trip"><header className="trip-hero"><p className="eyebrow">SỔ TAY HÀNH TRÌNH · QUẢNG NGÃI</p><h1>Gợi ý lịch trình</h1><p>Chọn số ngày, sở thích và ngân sách rồi bấm gợi ý. Hệ thống xếp mẫu Rừng – Biển – Đảo theo thời tiết và nhịp đi của bạn.</p></header>
    <TripForm key={`${prefs.days}:${prefs.budget}:${prefs.tags.join()}`} initial={prefs} submit={submit} />
    {free && <p className="wx-note">Gói miễn phí xem mẫu 5 ngày Rừng – Biển – Đảo. <Link to="/uu-dai">Mở Premium để đổi mọi mẫu →</Link></p>}
    <SeasonGuide days={prefs.days} tags={prefs.tags} budget={prefs.budget} onApply={id => {
      const next = new URLSearchParams(params)
      next.set('mau', id)
      setParams(next)
    }} />
    <p role="status" className="trip-status">{!current ? 'Chưa có lịch trình cho số ngày này.' : current.exact ? `${matches.length} lịch trình phù hợp · ${prefs.days} ngày` : 'Chưa có mẫu khớp hoàn toàn. Dưới đây là gợi ý gần nhất cùng số ngày.'}</p>
    {current ? <><fieldset className="trip-picker"><legend>Chọn lịch trình mẫu</legend>{matches.map(m => <button key={m.t.id} aria-pressed={m.t.id === current.t.id} onClick={() => { const next = new URLSearchParams(params); next.set('mau', m.t.id); setParams(next) }}>{m.t.name}</button>)}</fieldset>
      <h2>{current.t.name}</h2><p>{current.t.tags.map(t => interests[t]).join(' · ')}</p>{!current.tagMatch && <p>Mẫu này chưa trùng sở thích bạn chọn.</p>}{!current.budgetMatch && <p>{prefs.budget < current.t.budget[0] ? 'Cao hơn' : 'Thấp hơn'} mức ngân sách bạn chọn.</p>}
      <div className="trip-columns"><DayTimeline trip={current.t} /><aside><CostSummary trip={current.t} /><BookingLinks /></aside></div>{!free && <TripNotebook key={current.t.id} trip={current.t} />}</> : <button onClick={() => setParams({})}>Đặt lại lựa chọn</button>}
  </article>
}