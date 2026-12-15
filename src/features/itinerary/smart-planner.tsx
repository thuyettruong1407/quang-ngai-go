import { condition } from '../../lib/open-meteo'
import { useLocale } from '../../lib/locale'
import { useRef, useState } from 'react'
import { usePlaces, usePartners } from '../../lib/catalog'
import { regions, localDate, displayDate, forecastDays, outlook } from '../../lib/planner-weather'
import { makePlan, zone, type Place } from './weather-plan'
import { TripView } from './trip-view'
import type { Notify, Trip } from './model'
import type { Preferences } from '../../lib/match-itinerary'

export function SmartPlanner({prefs,choose,notify}:{prefs:Preferences;choose:(trip:Trip)=>void;notify:Notify}) {
  const { t } = useLocale()

  const places=usePlaces(), partners=usePartners()
  const [region,setRegion]=useState(0),[count,setCount]=useState(Math.min(3,prefs.days)),[dateText,setDateText]=useState(()=>displayDate(localDate())),[pref,setPref]=useState('Khám phá địa phương')
  const dateInput=useRef<HTMLInputElement>(null)
  const dates=Array.from({length:8-count},(_,i)=>localDate(i))
  const start=dates.find(date=>displayDate(date)===dateText)
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[variant,setVariant]=useState(0)
  const [result,setResult]=useState<Awaited<ReturnType<typeof makePlan>>>()
  async function run() {
    if (!start) {
      setError(t("Nhập ngày theo dd/mm/yyyy, từ {} đến {}.", displayDate(dates[0]), displayDate(dates[dates.length-1])))
      dateInput.current?.focus(); return
    }
    setBusy(true); setError(''); setResult(undefined)
    try {
      const weather=await forecastDays(regions[region],start,count)
      const catalog:Place[]=[...places.rows.map(p=>({id:`/diem-den/${p.id}`,name:p.name,area:p.area,zone:zone(p.coordinates,p.area),category:p.category??'khu-du-lich',description:p.blurb,hours:typeof p.hours==='string'?p.hours:p.hours?.label,dishes:[]})),...partners.rows.map(p=>({id:`/an-gi/${p.id}`,name:p.name,area:p.area,zone:zone(p.coordinates,p.area),category:p.category??'quan-an',description:p.dish,hours:p.hours,dishes:[...new Set([...(Array.isArray(p.menu)?p.menu.map(m=>m?.name):[]),p.dish].filter((s):s is string=>typeof s==='string' && !!s.trim()))].slice(0,20)}))].filter(p=>p.name && /^\/(diem-den|an-gi)\/[\w-]+$/.test(p.id)).map(p=>({...p,name:String(p.name).slice(0,150),area:String(p.area??'').slice(0,100),hours:String(p.hours??'').slice(0,80),description:String(p.description??'').slice(0,160)}))
      setResult(await makePlan(region,weather,catalog,pref,prefs,variant));setVariant(variant+1)
    } catch(e) { setError(e instanceof Error && !(e instanceof TypeError || e instanceof DOMException)?e.message:'Không tải được dự báo. Kiểm tra kết nối rồi thử lại.') }
    finally {setBusy(false)}
  }
  return <><form onSubmit={e=>{e.preventDefault();void run()}} onChange={()=>{setResult(undefined);setError('')}}>
    <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2 my-4">
      <label>{t("Khu vực")}<select value={region} onChange={e=>setRegion(+e.target.value)}>{regions.map((r,i)=><option key={r.name} value={i}>{t(r.name)}</option>)}</select></label>
      <label>{t("Số ngày")}<select value={count} onChange={e=>{const n=+e.target.value;setCount(n);if(start && start>localDate(7-n))setDateText(displayDate(localDate(7-n)))}}>{[1,2,3].map(n=><option key={n} value={n}>{n} {t("ngày")}</option>)}</select></label>
      <div><label>{t("Ngày khởi hành (dd/mm/yyyy)")}<input ref={dateInput} required type="text" placeholder="dd/mm/yyyy" maxLength={10} value={dateText} onChange={e=>setDateText(e.target.value)}/></label>
        <details><summary className="cursor-pointer text-sm py-1">{t("Chọn ngày")}</summary><div className="flex flex-wrap gap-2">{dates.map(date=><button key={date} type="button" className="button" aria-pressed={date===start} onClick={e=>{setDateText(displayDate(date));setResult(undefined);setError('');e.currentTarget.closest('details')?.removeAttribute('open');dateInput.current?.focus()}}>{displayDate(date)}</button>)}</div></details>
      </div>
      <label>{t("Sở thích và nhóm đi")}<input maxLength={200} value={pref==='Khám phá địa phương' ? t(pref) : pref} placeholder={t("Ví dụ: gia đình, biển đảo, ẩm thực")} onChange={e=>setPref(e.target.value)}/></label>
    </fieldset>
    <button className="button button-primary" disabled={busy||places.loading||partners.loading}>{busy?t("Đang xếp lịch…"):result?t("Tạo lại lịch trình khác"):t("Tạo lịch trình theo thời tiết")}</button>
  </form>
  {busy && <div role="status" className="my-4 space-y-2 motion-safe:animate-pulse"><p>{t("Đang đối chiếu dự báo và địa điểm…")}</p>{[1,2,3].map(n=><div key={n} className="h-4 rounded bg-emerald-100"/>)}</div>}
  {error && <p role="alert">{t(error)}</p>}
  {result && <div className="season-result"><section className="trip-book"><p className="eyebrow">{t("DỰ BÁO CHO CHUYẾN ĐI")}</p><h3>{t("Thời tiết & lưu ý cho chuyến đi")}</h3>{result.note && <p role="status">{t(result.note)}</p>}<p>{t(result.summary)}</p>{result.weather.map(d=><div className="mt-3" key={d.date}><strong>{displayDate(d.date)} · {t(condition(d.code))}{d.wind >= 30 && ` · ${t('Gió mạnh')}`}</strong><p>{d.min}–{d.max} {t("°C · Mưa")} {d.rain}{t("% · Gió tối đa")} {d.wind} km/h</p><p>{outlook(d).advice.split(/(?<=\.) /).map(part => t(part)).join(' ')}</p></div>)}</section><TripView trip={result.trip} choose={choose} notify={notify}/></div>}
  </>
}