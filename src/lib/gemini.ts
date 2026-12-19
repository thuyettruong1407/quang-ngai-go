import { auth } from './firebase'
import type { Preferences } from './match-itinerary'
import type { Forecast } from './open-meteo'
import { restore, type Trip } from '../features/itinerary/model'

export async function analyzeSeason(p: Preferences, sea: Forecast, highland: Forecast) {
  const res = await fetch('/api/season', {
    method: 'POST',
    headers: { Authorization:`Bearer ${await auth?.currentUser?.getIdToken()}`,  'Content-Type': 'application/json' },
    body: JSON.stringify({ ...p, sea: sea.now, highland: highland.now }),
    signal: AbortSignal.timeout(35000),
  })
  const data = (await res.json()) as Pick<Trip, 'name' | 'days'> & { summary: string; error?: string }
  if (!res.ok)
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Dịch vụ Gemini tạm thời không khả dụng.',
    )
  const invalid = new Error('Gemini trả về lịch trình chưa đầy đủ. Hãy thử phân tích lại.')
  if (
    typeof data?.summary !== 'string' ||
    !data.summary.trim() ||
    !Array.isArray(data.days) ||
    data.days.length !== p.days
  )
    throw invalid
  const days = data.days.map((d, i) => {
    if (
      !Array.isArray(d?.activities) ||
      !d.activities.length ||
      d.activities.length > 8 ||
      typeof d.weather !== 'string' ||
      !d.weather.trim()
    )
      throw invalid
    return {
      number: i + 1,
      title: d.title,
      weather: d.weather,
      activities: d.activities.map((a) => {
        if (
          typeof a?.location !== 'string' ||
          !a.location.trim() ||
          typeof a.description !== 'string' ||
          !a.description.trim()
        )
          throw invalid
        return {
          slot: a.slot,
          name: a.name,
          location: a.location,
          description: a.description,
          estimated: a.estimated,
          spent: 0,
          done: false,
        }
      }),
    }
  })
  const trip = restore({
    ...p,
    name: data.name,
    dayCount: p.days,
    days,
    source: 'gemini',
    updatedAt: new Date().toISOString(),
  })
  if (!trip) throw invalid
  return { trip, summary: data.summary }
}
