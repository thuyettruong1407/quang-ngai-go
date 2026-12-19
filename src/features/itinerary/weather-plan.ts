import { auth } from '../../lib/firebase'
import { displayDate, outlook, regions, type Daily } from '../../lib/planner-weather'
import { refresh, slots, type Trip } from './model'
import type { Preferences } from '../../lib/match-itinerary'

export type Place = { id:string; name:string; area:string; category:string; description:string; hours:string; zone:number; dishes:string[] }
export function zone(coords: number[] | undefined, area: string) {
  if (coords?.length===2 && coords.every(Number.isFinite)) {
    const distance = (r: typeof regions[number]) => (coords[0]-r.lat)**2 + ((coords[1]-r.lng)*.966)**2
    return regions.reduce((best,r,i)=>distance(r)<distance(regions[best])?i:best,0)
  }
  return /Lý Sơn/i.test(area)?1:/Sa Huỳnh|Đức Phổ/i.test(area)?2:/Măng Đen/i.test(area)?3:-1
}
type Stop = { id:string|null; dishIndex:number|null }
type Answer = { days:{stops:Stop[]}[] }
export async function makePlan(region:number, weather:Daily[], catalog:Place[], preference:string, prefs:Preferences, variant:number) {
  const days = weather.map(d => {
    const {wet,windy} = outlook(d)
    const target = windy && region===1 ? 0 : region
    const candidates = catalog.filter(p=>p.zone===target && (!wet || ['quan-an','dac-san','ca-phe','luu-tru'].includes(p.category)) && (!windy || !/đảo|bãi biển|tắm biển/i.test(p.name)))
    return {...d, allowed:candidates.slice(0,30).map(p=>p.id)}
  })
  catalog = catalog.filter(p=>days.some(d=>d.allowed.includes(p.id)))
  const empty = 'Chưa có địa điểm hoặc quán phù hợp trong danh mục. Hãy thử khu vực hoặc ngày khác.'
  if (!catalog.length) throw new Error(empty)
  let note = '', source:Trip['source']='groq'
  let answer:Answer
  try {
    const res = await fetch('/api/planner',{method:'POST',headers: { Authorization:`Bearer ${await auth?.currentUser?.getIdToken()}`, 'Content-Type':'application/json'},signal:AbortSignal.timeout(29000),body:JSON.stringify({region:regions[region].name,preference,days,catalog})})
    const data = await res.json()
    if (!res.ok) throw new Error(typeof data?.error==='string'?data.error:'Dịch vụ Groq không khả dụng.')
    answer=data
    if (!Array.isArray(answer?.days) || answer.days.length!==days.length || !answer.days.every((d,i)=>Array.isArray(d?.stops)&&d.stops.length===4&&d.stops.every(s=>s && (s.id===null||days[i].allowed.includes(s.id)) && (s.dishIndex===null || (Number.isInteger(s.dishIndex) && s.dishIndex>=0 && s.dishIndex<(catalog.find(p=>p.id===s.id)?.dishes.length??0)))))) throw new Error('Lịch trình không khớp danh mục.')
  } catch {
    source='weather'; note = 'Tạm thời chưa thể cá nhân hóa lịch trình. Bạn vẫn có thể dùng gợi ý theo thời tiết bên dưới.'
    answer={days:days.map((d,i)=>({stops:slots.map((_,j)=>{
      const hour=[8,12,16,19][j]
      const choices=catalog.filter(p=>d.allowed.includes(p.id)).filter(p=>{
        const m=p.hours.match(/(\d\d?):\d\d\s*[–-]\s*(\d\d?):\d\d/);return !m || (+m[1]<=hour && hour<+m[2])
      })
      const preferred=choices.filter(p=>j%2===1||preference.includes('ẩm thực')?['quan-an','dac-san'].includes(p.category):!['quan-an','dac-san'].includes(p.category))
      const pool=preferred.length?preferred:choices
      const p=pool[(variant+i+j)%pool.length]
      return {id:p?.id??null,dishIndex:p?.dishes.length?(variant+i+j)%p.dishes.length:null}
    })}))}
  }
  const trip=refresh({name:`${regions[region].name} · ${weather.length} ngày`,source,budget:prefs.budget,tags:prefs.tags,days:days.map((d,i)=>({number:i+1,title:displayDate(d.date),weather:outlook(d).advice,activities:answer.days[i].stops.flatMap((s,j)=>{
    const p=catalog.find(p=>p.id===s.id)
    if (!p) return []
    const dish=s.dishIndex===null?undefined:p.dishes[s.dishIndex]
    const {windy,wet}=outlook(d)
    const reason=windy?'Ưu tiên phương án trên đất liền vì dự báo gió mạnh.':wet?'Ưu tiên nơi có mái che vì dự báo thời tiết xấu.':j===1?'Nghỉ giữa ngày và tránh nắng gắt.':'Theo dõi dự báo trước khi khởi hành.'
    return [{slot:slots[j],name:p.name,location:p.area,description:`${reason}${dish?` Món gợi ý: ${dish}.`:''}${p.hours?` Giờ tham khảo: ${p.hours}.`:''}`,estimated:0,spent:0,done:false,href:p.id}]
  })}))})
  if (trip.days.every(d=>!d.activities.length)) throw new Error(empty)
  return {trip,weather,note,summary:'Các điểm dừng được chọn từ danh mục trên web. Hãy kiểm tra giờ mở cửa trước khi đi.'}
}