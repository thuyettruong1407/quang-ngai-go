import { useState } from 'react'
import type { Itinerary } from '../../data/itineraries'
import { areas } from '../../data/weather-areas'
import { useForecast } from '../weather/use-forecast'
import { advisory, condition } from '../../lib/open-meteo'
import { readRaw, writeLocal } from '../../lib/profile'
import { useSession } from '../../lib/session'
import { db } from '../../lib/firebase'
import { arrayUnion,doc,writeBatch } from 'firebase/firestore'
import { useRows } from '../../lib/cloud'

type Entry = { title: string; spent: number }
export function TripNotebook({trip}: {trip:Itinerary}) {
  const {profile}=useSession(),{rows,loading,error}=useRows<{id:string;days:Entry[]}>(profile?`users/${profile.uid}/notebooks`:'')
  if(loading||error)return <p role="status">{error||'Đang mở sổ tay…'}</p>
  return <NotebookForm key={`${profile?.uid??'local'}:${trip.id}`} trip={trip} uid={profile?.uid} savedDays={rows.find(r=>r.id===trip.id)?.days}/>
}
function NotebookForm({trip,uid,savedDays}:{trip:Itinerary;uid?:string;savedDays?:Entry[]}){
  const key = `qngo:trip:${trip.id}`
  const [days,setDays] = useState<Entry[]>(() => {
    const initial = trip.days.map(day => ({title:day.title,spent:0}))
    try { const saved: unknown = db?savedDays:JSON.parse(readRaw(key) ?? 'null'); return Array.isArray(saved) && saved.length === initial.length && saved.every(d => typeof d?.title === 'string' && d.title.trim() && d.title.length <= 160 && Number.isSafeInteger(d.spent) && d.spent >= 0) ? saved : initial } catch { return initial }
  })
  const [message,status] = useState(''), [day,select] = useState(0)
  const place = trip.days[day].stops[0].id
  const area = areas.find(a => a.id === place) ?? areas[0], {result,retry} = useForecast(area)
  const alerts = result?.data && advisory(result.data)
  function update(entry:Entry) { setDays(prev => prev.map((d,i) => i===day ? entry : d)); status('') }
  async function save(){if(!db||!uid){status(writeLocal(key,days)?'Đã lưu lịch riêng trên máy.':'Không lưu được trên máy.');return}try{const batch=writeBatch(db);batch.set(doc(db,'users',uid,'notebooks',trip.id),{days});batch.update(doc(db,'users',uid),{savedItineraries:arrayUnion(trip.id)});await batch.commit();status('Đã lưu lịch riêng vào tài khoản.')}catch{status('Không thể lưu lịch vào tài khoản.')}}
  function download() {
    const text = [trip.name,...trip.days.flatMap((d,i) => [`\nNgày ${i+1}: ${days[i].title}`,...d.stops.map(s => `${s.slot}: ${s.activity}`),`Thực chi: ${days[i].spent.toLocaleString('vi-VN')} ₫`])].join('\n')
    const url = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})), link = document.createElement('a')
    link.download = `${trip.id}.txt`; link.href = url; link.click(); setTimeout(() => URL.revokeObjectURL(url),1000)
  }
  return <section className="food-panel"><h2>Sổ tay riêng</h2><form onSubmit={e => { e.preventDefault(); void save() }}><label>Chọn ngày <select value={day} onChange={e => select(Number(e.target.value))}>{days.map((_,i) => <option key={i} value={i}>Ngày {i+1}</option>)}</select></label><label>Kế hoạch trong ngày<input required maxLength={160} value={days[day].title} onChange={e => update({...days[day],title:e.target.value})} /></label><label>Đã chi (đồng)<input type="number" min="0" step="1" max="999999999" value={days[day].spent} onChange={e => update({...days[day],spent:Number(e.target.value)})} /></label><p>Tổng thực chi: {days.reduce((sum,d) => sum+d.spent,0).toLocaleString('vi-VN')} ₫</p><button className="button button-primary">Lưu thay đổi</button><p role="status">{message}</p></form><button className="food-link" onClick={download}>Tải lịch trình dùng ngoại tuyến (.txt)</button><h3>Dự báo hiện tại gần điểm đầu ngày · {area.name}</h3>{result?.data ? <p>{condition(result.data.now.code)} · {result.data.now.temp ?? '—'}°C. {alerts?.rain && 'Nguy cơ mưa lớn.'} {alerts?.wind && 'Gió mạnh.'} {alerts?.fog && 'Lưu ý sương mù.'}</p> : result?.error ? <button onClick={retry}>Chưa có dự báo · Thử lại</button> : <p>Đang tải dự báo…</p>}</section>
}