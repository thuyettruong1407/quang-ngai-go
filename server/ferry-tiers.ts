import { extract, unavailable } from './port-board.ts'
import { noticeTrips, type Keys, type NoticeTrip } from './ferry-notice.ts'
import { directions, type Direction, type PortBoard, type FerryResponse } from '../src/features/ferry/port-types.ts'
import { samples } from '../src/features/ferry/schedule.ts'

const names={ 'live-port':'Ban quản lý Cảng Sa Kỳ','live-agency':'Cổng thông tin vé tàu Lý Sơn',standard:'Lịch tàu tiêu chuẩn hằng ngày' } as const
function pack(board:PortBoard,sourceType:keyof typeof names):FerryResponse {
  const schedules=board.routes.flatMap(r=>r.trips.map(t=>({...t,direction:r.direction,route:r.direction==='daobe-daolon'?'daolon-daobe' as const:r.direction,status:t.status==='Tạm hoãn'?'cancelled' as const:t.status==='Trễ giờ'?'delayed' as const:'scheduled' as const})))
  return {...board,date:board.day.split('-').reverse().join('/'),updatedAt:new Date().toISOString(),sourceType,sourceName:names[sourceType],schedules}
}
function group(day:string,trips:NoticeTrip[]):PortBoard {
  return {day,routes:(Object.keys(directions) as Direction[]).map(direction=>({direction,state:'verified',checkedAt:new Date().toISOString(),trips:trips.filter(t=>t.direction===direction)}))}
}
export function standardBoard(day:string){
  const trips=samples(day).map(f=>({...f,direction:f.route,status:'Chưa công bố',ticketPrice:f.window?'80.000đ - 120.000đ':'200.000đ - 220.000đ',note:f.window?'Khung hoạt động · 15–30 phút/chuyến':'Giờ tham khảo'}))
  return pack(group(day,trips),'standard')
}
export async function fetchTiers(day:string,keys:Keys){
  const portSignal=AbortSignal.timeout(5000)
  const board=await extract(day,portSignal).catch(()=>({day,routes:(Object.keys(directions) as Direction[]).map(unavailable)}))
  if(board.routes.some(r=>r.trips.length))return pack(board,'live-port')
  for(const isPort of [true,false]){
    const signal=isPort?portSignal:AbortSignal.timeout(5000)
    const trips=await noticeTrips(day,isPort,keys,signal).catch(()=>[])
    if(trips.length)return pack(group(day,trips),isPort?'live-port':'live-agency')
  }
  return standardBoard(day)
}