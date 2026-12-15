export const directions = {
  'saky-lyson': ['Sa Kỳ','Lý Sơn'], 'lyson-saky': ['Lý Sơn','Sa Kỳ'],
  'daolon-daobe': ['Đảo Lớn','Đảo Bé'], 'daobe-daolon': ['Đảo Bé','Đảo Lớn'],
} as const
export type Direction = keyof typeof directions
export type Crossing = {departureTime:string; arrivalTime:string; vesselName:string; ticketPrice:string; status:string; duration?:string; vehicleNote?:string; seatNote?:string; vehicleUrl?:string; canBook?:boolean}
export type PortResult = {direction:Direction; checkedAt:string|null; state:'verified'|'cached'|'unavailable'; trips:Crossing[]}
export type PortBoard = {day:string; routes:PortResult[]}
export type FerryResponse = PortBoard & {date:string;updatedAt:string;sourceName:string;sourceType:'live-port'|'live-agency'|'standard';schedules:Array<Omit<Crossing,'status'> & {route:Exclude<Direction,'daobe-daolon'>;direction:Direction;status:'scheduled'|'delayed'|'cancelled';note?:string}>}