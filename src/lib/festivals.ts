import { festivalsData } from '../data/festivals'
import { lunarToSolar } from './vietnamese-lunar'

export type Festival = {
  id: string; name: string; location: string; startDate: string; endDate: string
  lunarLabel?: string; note?: string; daysRemaining: number; status: 'ongoing' | 'upcoming' | 'future'
}
export type SpecialFestival = { id: string; name: string; location: string; startDate: string; endDate: string; visible: boolean }
const DAY = 86400000
const CACHE = 'qngo-festivals-quang-ngai-v2'
export function vietnamDate(date = new Date()) {
  if (!Number.isFinite(date.getTime())) throw new RangeError('Ngày tham chiếu không hợp lệ')
  return new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 10)
}
const time = (date: string) => Date.parse(date + 'T00:00:00Z')
const addDays = (date: string, days: number) => new Date(time(date) + days * DAY).toISOString().slice(0, 10)
export function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time(value)) && new Date(time(value)).toISOString().slice(0, 10) === value
}
export function parseSpecialFestival(value: Record<string, unknown>): SpecialFestival | null {
  if (typeof value.id !== 'string' || !value.id || typeof value.name !== 'string' || !value.name.trim() || value.name.length > 160 || typeof value.location !== 'string' || !value.location.trim() || value.location.length > 200 || !validDate(value.startDate) || !validDate(value.endDate) || value.endDate < value.startDate || typeof value.visible !== 'boolean') return null
  return { id: value.id, name: value.name, location: value.location, startDate: value.startDate, endDate: value.endDate, visible: value.visible }
}
function classify(event: Omit<Festival, 'daysRemaining' | 'status'>, today: string): Festival {
  const daysRemaining = Math.max(0, Math.round((time(event.startDate) - time(today)) / DAY))
  return { ...event, daysRemaining, status: event.startDate <= today && event.endDate >= today ? 'ongoing' : daysRemaining <= 30 ? 'upcoming' : 'future' }
}
export function getUpcomingFestivals(referenceDate = new Date()): Festival[] {
  const today = vietnamDate(referenceDate), year = Number(today.slice(0, 4))
  const result = festivalsData.map(festival => {
    const occurrence = (y: number) => festival.calendarType === 'lunar' ? lunarToSolar(festival.lunarDay, festival.lunarMonth, y) : `${y}-${String(festival.month).padStart(2, '0')}-${String(festival.day).padStart(2, '0')}`
    // Include the previous year to retain multi-day events spanning New Year's Eve.
    let startDate = occurrence(year - 1)
    for (const y of [year, year + 1]) {
      if (addDays(startDate, (festival.duration ?? 1) - 1) >= today) break
      startDate = occurrence(y)
    }
    const endDate = addDays(startDate, (festival.duration ?? 1) - 1)
    const lunarLabel = festival.calendarType === 'lunar' ? `${festival.lunarDay}${festival.duration ? `–${festival.lunarDay + festival.duration - 1}` : ''}/${festival.lunarMonth} âm lịch` : undefined
    return classify({ id: festival.id, name: festival.name, location: festival.location, startDate, endDate, lunarLabel, note: festival.note }, today)
  })
  // Keep each annual festival's next occurrence, including lunar shifts slightly beyond 365 days.
  return result.sort((a, b) => a.daysRemaining - b.daysRemaining || a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id))
}
export function cachedFestivals(referenceDate = new Date()): Festival[] {
  const day = vietnamDate(referenceDate)
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
    if (cached?.day === day && cached.version === 1 && Array.isArray(cached.items) && cached.items.length === festivalsData.length && cached.items.every((item: Festival) => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.location === 'string' && validDate(item.startDate) && validDate(item.endDate) && item.endDate >= day && Number.isInteger(item.daysRemaining) && item.daysRemaining >= 0 && ['ongoing', 'upcoming', 'future'].includes(item.status))) return cached.items
  } catch { /* Storage unavailable or corrupt: compute the calendar normally. */ }
  const items = getUpcomingFestivals(referenceDate)
  try { localStorage.setItem(CACHE, JSON.stringify({ version: 1, day, timestamp: referenceDate.getTime(), items })) } catch { /* Private mode/quota: caching is optional. */ }
  return items
}
export function mergeFestivals(base: Festival[], special: SpecialFestival[], referenceDate = new Date()): Festival[] {
  const today = vietnamDate(referenceDate)
  const horizon = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`
  return [...base, ...special.filter(e => e.visible && e.location.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes('quang ngai') && e.endDate >= today && e.startDate <= horizon).map(e => classify({ ...e, id: `special:${e.id}` }, today))]
    .sort((a, b) => a.daysRemaining - b.daysRemaining || a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id))
}