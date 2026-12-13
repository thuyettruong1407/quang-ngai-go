import { destinations } from '../data/destinations'

export const journalKey = 'qngo:journal:v1'
export type Visit = { id: string; placeId: string; lat: number; lng: number; note: string; createdAt: string; photoId: string | null }
export function validPoint(lat: unknown, lng: unknown) {
  return typeof lat === 'number' && Number.isFinite(lat) && Math.abs(lat) <= 90 && typeof lng === 'number' && Number.isFinite(lng) && Math.abs(lng) <= 180
}
export function kmFrom(lat: number, lng: number, [a, b]: [number, number]) {
  const rad = Math.PI / 180
  const h = Math.sin((a-lat)*rad/2)**2 + Math.cos(lat*rad)*Math.cos(a*rad)*Math.sin((b-lng)*rad/2)**2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}
export function nearby(lat: number, lng: number) {
  if (!validPoint(lat, lng)) return undefined
  return destinations.map(place => ({ place, km: kmFrom(lat, lng, place.coordinates) })).filter(p => p.km <= 8).sort((a,b) => a.km-b.km)[0]?.place
}
function validVisit(x: unknown): x is Visit {
  if (!x || typeof x !== 'object') return false
  const v = x as Partial<Visit>
  return typeof v.id === 'string' && !!v.id && typeof v.lat === 'number' && typeof v.lng === 'number' && typeof v.placeId === 'string' && nearby(v.lat, v.lng)?.id === v.placeId && typeof v.note === 'string' && v.note.length <= 140 && typeof v.createdAt === 'string' && Number.isFinite(Date.parse(v.createdAt)) && (v.photoId === null || typeof v.photoId === 'string')
}
export function readVisits(): Visit[] {
  try {
    const data = JSON.parse(localStorage.getItem(journalKey) ?? 'null')
    return data?.v === 1 && Array.isArray(data.visits) ? data.visits.filter(validVisit) : []
  } catch { return [] }
}
export function appendVisit(visit: Visit) {
  if (!validVisit(visit)) throw new Error('Bản ghi check-in không hợp lệ.')
  const visits = [visit, ...readVisits()]
  localStorage.setItem(journalKey, JSON.stringify({ v: 1, visits }))
  return visits
}
export function badges(visits: Visit[]) {
  const ids = new Set(visits.map(v => v.placeId))
  return [
    { name: 'Dấu chân đầu tiên', open: ids.size > 0 },
    { name: 'Hẹn với biển', open: ids.has('my-khe') || ids.has('ly-son') },
    { name: 'Đỉnh Thiên Ấn', open: ids.has('thien-an') },
    { name: 'Miền muối', open: ids.has('sa-huynh') },
    { name: 'Chinh phục Lý Sơn', open: ids.has('ly-son') },
    { name: 'Từ biển lên rừng', open: destinations.some(d => ids.has(d.id) && d.region === 'bien-dao') && destinations.some(d => ids.has(d.id) && d.region === 'nui-rung') },
  ]
}