import { useLocale } from '../../lib/locale'
import { useEffect, useState } from 'react'
import { Anchor, MapPin, Wind } from 'lucide-react'
import { useForecast } from '../weather/use-forecast'
import { useFerryClock } from './use-ferry'
import { vnClock } from './schedule'
import { FerryTicket } from './ferry-ticket'
import { directions, type Direction, type FerryResponse } from './port-types'

const sea={id:'sa-ky-sea',name:'Vùng biển Sa Kỳ – Lý Sơn',lat:15.3000,lon:109.0200}
function SeaWind() {
  const { t } = useLocale()

  const {result,retry}=useForecast(sea)
  useEffect(()=>{const t=setInterval(retry,15*60000);return ()=>clearInterval(t)},[retry])
  const wind=result?.data?.now.wind
  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm ${wind!=null && wind>=30?'bg-amber-100 text-amber-900':'bg-teal-50 text-teal-900'}`}><Wind size={16}/>{wind==null?(result?t("Chưa có dữ liệu gió"):t("Đang tải gió biển…")):`${t(wind>=30?'Gió mạnh • Lưu ý giờ tàu':'Gió vùng biển')} · ${Math.round(wind)} km/h`}</span>
}
export function FerryBoard() {
  const { t } = useLocale()

  const {day,time}=useFerryClock()
  const [direction,select]=useState<Direction|'all'>('all')
  const [board,setBoard]=useState<FerryResponse>()
  const [failed,setFailed]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    async function read(){
      try {
        const response=await fetch(`/api/ferry-schedule?day=${day}`,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(40000)])})
        if(!response.ok)throw Error('unavailable')
        const data=await response.json() as FerryResponse
        if(data.day!==day || !Array.isArray(data.routes))throw Error('invalid day')
        if(!controller.signal.aborted){setBoard(data);setFailed('')}
      } catch {if(!controller.signal.aborted)setFailed(day)}
    }
    void read();const timer=setInterval(()=>void read(),5*60000)
    return ()=>{clearInterval(timer);controller.abort()}
  },[day])
  const selectedRoutes=board?.day===day?board.routes.filter(r=>direction==='all'||r.direction===direction):[]
  const current=board?.day===day?board:undefined
  const checked=current?.updatedAt
  const trips=selectedRoutes.flatMap(r=>r.trips.map(trip=>({trip,direction:r.direction}))).sort((a,b)=>a.trip.departureTime.localeCompare(b.trip.departureTime))
  const standard = current?.sourceType === 'standard' ? current.schedules.filter(s=>direction==='all'||s.direction===direction||(s.route==='daolon-daobe'&&direction==='daobe-daolon')) : undefined
  // Label scheduled times only. The port's own operating status stays separate.
  const hours = standard?.filter(s => s.route !== 'daolon-daobe' && s.status === 'scheduled').map(s => s.departureTime)
    ?? trips.filter(({trip}) => !['Tạm hoãn','Trễ giờ'].includes(trip.status)).map(({trip}) => trip.departureTime)
  const clock = /^([01]\d|2[0-3]):[0-5]\d$/
  const next = hours.filter(h => clock.test(h) && h >= time).sort()[0]
  function timing(hour: string) {
    if (!clock.test(hour)) return 'Giờ tham khảo'
    return hour < time ? 'Đã qua giờ' : hour === next ? 'Giờ kế tiếp' : 'Chờ khởi hành'
  }
  return <section className="container home-section port-board" aria-labelledby="ferry-title"><div className="rounded-3xl border border-teal-900/15 bg-white p-4 shadow-sm sm:p-7">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow"><Anchor size={14}/> {t("BẢNG GIỜ TÀU ·")} {day.split('-').reverse().join('/')}</p><h2 id="ferry-title" className="text-2xl font-bold text-teal-950 sm:text-3xl">{t("Lịch tàu cao tốc Lý Sơn hôm nay")}</h2><p className="text-sm">{t("Sa Kỳ ↔ Cảng Bến Đình · Đảo Lớn ↔ Đảo Bé")}</p></div><SeaWind/></header>
    <div role="group" aria-label={t("Chọn chiều tàu")} className="my-4 flex flex-wrap gap-1 rounded-2xl bg-teal-50 p-1">{(['all',...Object.keys(directions)] as (Direction|'all')[]).map(d=><button key={d} aria-pressed={d===direction} onClick={()=>select(d)} className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${d===direction?'bg-teal-900 text-white':'text-teal-900'}`}>{d==='all'?t("Tất cả"):directions[d].map(name=>t(name)).join(' → ')}</button>)}</div>
    <p className="mb-3 text-sm">{current?.sourceType==='standard'?<strong>{current.sourceName} {t("· Giờ và giá tham khảo")}</strong>:current && <a className="underline" href={current.sourceType==='live-agency'?'https://vetau.saomaifly.com/ly-son/':'https://cangsaky.com.vn/#Lich-chay-tau'} target="_blank" rel="noopener noreferrer">{current.sourceName} ↗</a>}{checked && ' ' + t("· Cập nhật lúc {} (giờ Việt Nam)", vnClock(Date.parse(checked)).time)}</p>
    <p role="status">{failed===day || selectedRoutes.some(r=>r.state!=='verified')?t("Một số lịch chưa cập nhật được. Vui lòng xác nhận với cảng."):!selectedRoutes.length?t("Đang tra cứu lịch tại cảng…"):!trips.length?t("Cảng chưa công bố chuyến cho lựa chọn này hôm nay."):''}</p>
    {!current && failed!==day && <div className="skeleton h-24" aria-hidden="true"/>}
    {standard ? <ul className="grid gap-2">{standard.map((s,i)=>{
      const label = s.status==='cancelled' ? 'Tạm hoãn' : s.status==='delayed' ? 'Trễ giờ' : s.route==='daolon-daobe' ? 'Khung giờ' : timing(s.departureTime)
      return <li key={i} className="port-ticket port-reference" data-time={label}>
        <span className="port-badge">{t(label)}</span>
        <strong>{s.route==='daolon-daobe'?t("Đảo Lớn ↔ Đảo Bé"):directions[s.direction].join(' → ')}</strong>
        <b>{s.departureTime} – {s.arrivalTime}</b><span>{t(s.vesselName)}</span><strong>{t(s.ticketPrice)}</strong>
        {s.note && <small>{t(s.note)}</small>}
      </li>
    })}</ul> : <ul className="grid gap-3">{trips.map(({trip,direction:d},i)=><FerryTicket key={`${d}-${i}`} trip={trip} direction={d} day={day} timing={['Tạm hoãn','Trễ giờ'].includes(trip.status) ? undefined : timing(trip.departureTime)}/>)}</ul>}
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-teal-900/15 pt-4"><div><strong>{t("Cảng Sa Kỳ")}</strong><p className="text-sm">{t("Xã Bình Châu, H. Bình Sơn · Cách TP. Quảng Ngãi khoảng 20 km")}</p></div><a className="button button-soft" href="https://www.google.com/maps/search/?api=1&query=C%E1%BA%A3ng+Sa+K%E1%BB%B3+Qu%E1%BA%A3ng+Ng%C3%A3i" target="_blank" rel="noopener noreferrer"><MapPin size={16}/> {t("Xem vị trí cảng")}</a></div>
  </div></section>
}
