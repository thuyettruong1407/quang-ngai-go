import { interests, type Level, type Interest, type Itinerary } from '../data/itineraries'

export type Preferences = { days: Level | 5; tags: Interest[]; budget: Level }
function level(raw: string | null, fallback: Level): Level { return raw === '1' ? 1 : raw === '2' ? 2 : raw === '3' ? 3 : fallback }
export function parseTrip(params: URLSearchParams): Preferences {
  const tags = (params.get('so-thich') ?? '').split(',')
  return { days: params.get('ngay') === '5' ? 5 : level(params.get('ngay'), 1), budget: level(params.get('gia'), 2), tags: (Object.keys(interests) as Interest[]).filter(t => tags.includes(t)) }
}
function dayCount(t: Itinerary) {
  return Array.isArray(t.days) ? t.days.length : 0
}

export function matchItineraries(templates: Itinerary[], input: Preferences) {
  const usable = templates.filter(t => dayCount(t) > 0)
  if (!usable.length) return []
  const ranked = usable.map(t => {
    const days = dayCount(t)
    const overlap = (t.tags ?? []).filter(tag => input.tags.includes(tag)).length
    const [min, max] = Array.isArray(t.budget) ? t.budget : [1, 3]
    const tagMatch = !input.tags.length || overlap > 0
    const budgetMatch = input.budget >= min && input.budget <= max
    const dayMatch = days === input.days
    return { t, overlap, tagMatch, budgetMatch, dayMatch, exact: tagMatch && budgetMatch && dayMatch, distance: Math.abs(days - input.days) + Math.abs((min + max) / 2 - input.budget) }
  })
  const sameDays = ranked.filter(r => r.dayMatch)
  const pool = sameDays.length ? sameDays : ranked
  const exact = pool.filter(r => r.tagMatch && r.budgetMatch)
  const related = pool.filter(r => r.tagMatch)
  return (exact.length ? exact : related.length ? related : pool)
    .sort((a, b) => Number(b.dayMatch) - Number(a.dayMatch) || b.overlap - a.overlap || Number(b.budgetMatch) - Number(a.budgetMatch) || a.distance - b.distance || a.t.id.localeCompare(b.t.id)).slice(0, 4)
}