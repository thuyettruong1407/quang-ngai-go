export const routes = {'saky-lyson':'Cảng Sa Kỳ → Lý Sơn','lyson-saky':'Lý Sơn → Cảng Sa Kỳ','daolon-daobe':'Đảo Lớn ↔ Đảo Bé'} as const
export const states = {scheduled:'Đúng giờ',delayed:'Trễ giờ',cancelled:'Tạm hoãn'} as const
export type Route = keyof typeof routes
export type Ferry = {id:string; serviceDate:string; route:Route; departureTime:string; arrivalTime:string; vesselName:string; ticketPrice:string; status:keyof typeof states; note:string; window:boolean}
export const table = 'ferry_schedules'
export function vnClock(now: number) {
  const iso = new Date(now + 7 * 3600000).toISOString()
  return {day:iso.slice(0,10),time:iso.slice(11,16)}
}
export const minutes = (time:string) => Number(time.slice(0,2))*60+Number(time.slice(3))
export function valid(f:Ferry) {
  const hhmm=/^([01]\d|2[0-3]):[0-5]\d$/
  return Object.hasOwn(routes,f.route) && Object.hasOwn(states,f.status) && hhmm.test(f.departureTime) && hhmm.test(f.arrivalTime) && f.arrivalTime>f.departureTime && typeof f.vesselName==='string' && !!f.vesselName.trim() && typeof f.ticketPrice==='string' && !!f.ticketPrice.trim() && typeof f.note==='string' && (!f.window || f.route==='daolon-daobe')
}
export function samples(day:string):Ferry[] {
  const rows:Ferry[]=[]
  for(const route of ['saky-lyson','lyson-saky'] as const) {
    for(const [i,time] of ['07:30','09:00','11:00','13:30','15:00'].entries()) {
      const end=minutes(time)+40
      rows.push({id:`${day}_${route}_${time}`,serviceDate:day,route,departureTime:time,arrivalTime:`${String(Math.floor(end/60)).padStart(2,'0')}:${String(end%60).padStart(2,'0')}`,vesselName:['Super Biển Đông','Chín Nghĩa Express','An Vĩnh Express','Hòa Bình Ship','Chín Nghĩa Express'][i],ticketPrice:'200.000–220.000đ',note:'Lịch mẫu · xác nhận lại với cảng',status:'scheduled',window:false})
    }
  }
  return [...rows,{id:`${day}_daolon-daobe_window`,serviceDate:day,route:'daolon-daobe',departureTime:'07:30',arrivalTime:'16:00',vesselName:'Ca nô tuyến đảo',ticketPrice:'Liên hệ tại bến',note:'Chưa có giờ từng chuyến. Vui lòng hỏi tại bến.',status:'scheduled',window:true}]
}
export function routeBoard(rows:Ferry[],route:Route,time:string) {
  const list=rows.filter(f=>valid(f)&&f.route===route).sort((a,b)=>a.departureTime.localeCompare(b.departureTime))
  const next=list.find(f=>!f.window && f.status==='scheduled' && f.departureTime>time)
  return list.map(f=>{
    const past=f.status==='scheduled' && time>=(f.window?f.arrivalTime:f.departureTime)
    const label=f.status!=='scheduled'?states[f.status]:f.window?(past?'Hết khung hoạt động':'Khung hoạt động'):past?'Đã xuất bến':f===next?'Sắp xuất bến':'Chờ khởi hành'
    return {f,past,label,remaining:f===next?minutes(f.departureTime)-minutes(time):null}
  })
}