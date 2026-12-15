import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { collection, doc, deleteDoc, runTransaction, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useFerry } from './use-ferry'
import { table, samples, states, routes, valid, type Ferry, type Route } from './schedule'

function blank(day:string):Ferry {return {id:'',serviceDate:day,route:'saky-lyson',departureTime:'07:30',arrivalTime:'08:10',vesselName:'',ticketPrice:'',note:'',status:'scheduled',window:false}}
export function FerryAdmin() {
  const {day,rows,error,loading}=useFerry()
  return <Editor key={day} day={day} rows={rows} unavailable={!db||!!error||loading}/>
}
function Editor({day,rows,unavailable}:{day:string;rows:Ferry[];unavailable:boolean}) {
  const { t } = useLocale()

  const [form,set]=useState(()=>blank(day)),[msg,tell]=useState(''),[busy,wait]=useState(false)
  function change<K extends keyof Ferry>(key:K,value:Ferry[K]) {set({...form,[key]:value})}
  async function act(job:()=>Promise<void>,success:string) {
    if(!db||unavailable||busy)return
    wait(true);tell('Đang lưu…');try {await job();tell(success)} catch {tell('Không lưu được lịch tàu. Hãy kiểm tra kết nối và quyền quản trị.')} finally {wait(false)}
  }
  function save() {
    if (!valid(form)){tell('Kiểm tra tên tàu, giá vé và giờ đến sau giờ đi.');return}
    void act(async()=>{const {id,...data}=form;const ref=id?doc(db!,table,id):doc(collection(db!,table));await setDoc(ref,{...data,updatedAt:serverTimestamp()});set(blank(day))},'Đã lưu chuyến tàu.')
  }
  function seed() {
    void act(async()=>{
      const missing=samples(day).filter(s=>!rows.some(r=>r.route===s.route&&r.departureTime===s.departureTime))
      await runTransaction(db!,async tx=>{
        const refs=missing.map(s=>doc(db!,table,s.id));const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)))
        missing.forEach((sample,i)=>{if(!snapshots[i].exists()){const {id,...data}=sample;tx.set(doc(db!,table,id),{...data,updatedAt:serverTimestamp()})}})
      })
    },'Đã nạp lịch mẫu. Các chuyến hiện có được giữ nguyên.')
  }
  return <div className="cloud-form"><p>{t("Ngày chạy:")} <strong>{day.split('-').reverse().join('/')}</strong> {t("· giờ Việt Nam")}</p>
    {unavailable&&<p role="status">{t("Chưa thể chỉnh sửa. Đang tải hoặc chưa kết nối được dữ liệu lịch tàu.")}</p>}
    <fieldset disabled={busy||unavailable} className="grid gap-3"><button className="button button-soft" onClick={seed}>{t("Nạp lịch tàu mẫu hôm nay")}</button>
    <form onSubmit={e=>{e.preventDefault();save()}} className="grid gap-2 sm:grid-cols-2"><h3 className="sm:col-span-2">{form.id?t("Sửa chuyến"):t("Thêm chuyến")}</h3>
    <label>{t("Tuyến")}<select value={form.route} onChange={e=>set({...form,route:e.target.value as Route,window:false})}>{Object.entries(routes).map(([k,v])=><option key={k} value={k}>{t(v)}</option>)}</select></label>
    {form.route==='daolon-daobe'&&<label><input type="checkbox" checked={form.window} onChange={e=>change('window',e.target.checked)}/> {t("Khung hoạt động (không phải một chuyến)")}</label>}
    <label>{form.window?t("Bắt đầu"):t("Giờ xuất bến")}<input required type="time" value={form.departureTime} onChange={e=>change('departureTime',e.target.value)}/></label>
    <label>{form.window?t("Kết thúc"):t("Giờ cập bến dự kiến")}<input required type="time" value={form.arrivalTime} onChange={e=>change('arrivalTime',e.target.value)}/></label>
    <label>{t("Tên tàu / hãng tàu")}<input required maxLength={100} value={form.vesselName} onChange={e=>change('vesselName',e.target.value)}/></label>
    <label>{t("Giá vé tham khảo")}<input required maxLength={80} value={form.ticketPrice} onChange={e=>change('ticketPrice',e.target.value)}/></label>
    <label>{t("Trạng thái")}<select value={form.status} onChange={e=>change('status',e.target.value as Ferry['status'])}>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{t(v)}</option>)}</select></label>
    <label>{t("Ghi chú")}<input maxLength={250} value={form.note} onChange={e=>change('note',e.target.value)}/></label>
    <button className="button button-primary">{t("Lưu chuyến")}</button>{form.id&&<button type="button" onClick={()=>set(blank(day))}>{t("Hủy sửa")}</button>}</form>
    {[...rows].sort((a,b)=>a.departureTime.localeCompare(b.departureTime)).map(r=><div key={r.id} className="admin-row"><span>{t(routes[r.route])} · {r.departureTime} · {r.vesselName} · {t(states[r.status])}</span><button onClick={()=>set(r)}>{t("Sửa")}</button><button onClick={()=>{if(confirm(t("Xóa chuyến {} · {}?", r.departureTime, r.vesselName)))void act(async()=>{await deleteDoc(doc(db!,table,r.id));if(r.id===form.id)set(blank(day))},'Đã xóa chuyến.')}}>{t("Xóa")}</button></div>)}
    </fieldset><p role="status">{t(msg)}</p></div>
}