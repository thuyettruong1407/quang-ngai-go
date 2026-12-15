import { budgets, interests, type Itinerary, type Interest, type Level } from '../../data/itineraries'
import { itineraryText, stopName } from '../../lib/itinerary-labels'
import type { Preferences } from '../../lib/match-itinerary'

export const slots = ['Sáng', 'Trưa', 'Chiều', 'Tối'] as const
export type Activity = {
  slot: (typeof slots)[number]
  name: string
  description: string
  location: string
  estimated: number
  spent: number
  done: boolean
  breakdown?: Record<string, number>
  href?: string
}
export type Day = { number: number; title: string; weather: string; activities: Activity[] }
const sources = { manual: 'Tự tạo', template: 'Lịch trình mẫu', gemini: 'Gợi ý theo mùa', groq: 'Gợi ý theo mùa', weather: 'Gợi ý theo thời tiết' }
export type Trip = {
  name: string
  dayCount: number
  tags: Interest[]
  budget: Level
  source: keyof typeof sources
  updatedAt: string
  days: Day[]
  costs: Record<string, number>
}
export type Notify = (text: string, tone?: 'success' | 'info' | 'warning' | 'error') => void
export const money = (n: number) => `${n.toLocaleString('vi-VN')} ₫`
export const amount = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 999999999999
const text = (s: unknown): s is string => typeof s === 'string' && !!s.trim() && s.length <= 160
const validTags = (tags: Interest[]) =>
  Array.isArray(tags) && tags.every((t) => typeof t === 'string' && Object.hasOwn(interests, t))
const validCosts = (costs: Trip['costs']) =>
  !!costs && typeof costs === 'object' && !Array.isArray(costs) && Object.values(costs).every(amount)
const sum = (costs: Trip['costs']) => Object.values(costs).reduce((s, n) => s + n, 0)

export function refresh(
  trip: Omit<Trip, 'updatedAt' | 'costs' | 'dayCount'>,
  updatedAt = new Date().toISOString(),
): Trip {
  const costs = new Map<string, number>()
  const days = trip.days.map((day, i) => {
    const activities = [...day.activities].sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot))
    for (const a of activities) {
      for (const [key, value] of Object.entries(a.breakdown ?? { [`Ngày ${i + 1}`]: a.estimated })) {
        costs.set(key, (costs.get(key) ?? 0) + value)
      }
    }
    return { ...day, number: i + 1, activities }
  })
  return { ...trip, days, updatedAt, dayCount: days.length, costs: Object.fromEntries(costs) }
}

export function restore(value: unknown): Trip | null {
  const t = value as Trip
  if (
    !t ||
    !text(t.name) ||
    !validTags(t.tags) ||
    ![1, 2, 3].includes(t.budget) ||
    typeof t.source !== 'string' ||
    !Object.hasOwn(sources, t.source) ||
    typeof t.updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(t.updatedAt)) ||
    !Array.isArray(t.days) ||
    t.dayCount !== t.days.length ||
    !t.dayCount ||
    t.dayCount > 90
  )
    return null
  for (const d of t.days) {
    if (!d || !text(d.title) || typeof d.weather !== 'string' || !Array.isArray(d.activities))
      return null
    for (const a of d.activities) {
      if (
        !a ||
        !slots.includes(a.slot) ||
        !text(a.name) ||
        typeof a.description !== 'string' ||
        typeof a.location !== 'string' ||
        !amount(a.estimated) ||
        !amount(a.spent) ||
        typeof a.done !== 'boolean' ||
        (a.breakdown !== undefined && (!validCosts(a.breakdown) || sum(a.breakdown) !== a.estimated)) ||
        (a.href !== undefined &&
          (typeof a.href !== 'string' || !/^\/(diem-den|an-gi)\/[\w-]+$/.test(a.href)))
      )
        return null
    }
  }
  return refresh(
    { name: t.name, tags: t.tags, budget: t.budget, source: t.source, days: t.days },
    t.updatedAt,
  )
}

export function blank(p: Preferences) {
  return refresh({
    name: 'Chuyến đi Quảng Ngãi',
    source: 'manual',
    tags: p.tags,
    budget: p.budget,
    days: Array.from({ length: p.days }, (_, i) => ({
      number: i + 1,
      title: `Kế hoạch ngày ${i + 1}`,
      weather: '',
      activities: [],
    })),
  })
}

export function validTemplate(t: Itinerary) {
  return (
    !!t &&
    text(t.name) &&
    validTags(t.tags) &&
    validCosts(t.costs) &&
    Array.isArray(t.budget) &&
    t.budget.length === 2 &&
    t.budget.every((n) => [1, 2, 3].includes(n)) &&
    Array.isArray(t.days) &&
    t.days.length > 0 &&
    t.days.length <= 90 &&
    t.days.every(
      (d) =>
        d &&
        text(d.title) &&
        Array.isArray(d.stops) &&
        d.stops.length &&
        d.stops.every(
          (s) =>
            s &&
            text(s.id) &&
            text(s.slot) &&
            typeof s.activity === 'string' &&
            ['diem-den', 'an-gi'].includes(s.route),
        ),
    )
  )
}

type Stop = Itinerary['days'][number]['stops'][number]
export function fromTemplate(
  t: Itinerary,
  budget: Level,
  resolve: (s: Stop) => { name: string; id: string } | undefined,
) {
  const stops = t.days.flatMap((d) => d.stops)
  // Old templates price the whole trip. Divide each category once, including the rounding remainder.
  const shares: Record<string, number>[] = stops.map(() => ({}))
  for (const [key, value] of Object.entries(t.costs)) {
    const indexes = stops.map((_, i) => i)
    const relevant = indexes.filter((i) =>
      key.startsWith('Ăn')
        ? stops[i].route === 'an-gi'
        : key.startsWith('Tàu')
          ? stops[i].id === 'ly-son'
          : stops[i].route === 'diem-den',
    )
    const targets = relevant.length ? relevant : indexes
    targets.forEach((idx, i) => {
      shares[idx][key] = Math.floor(value / targets.length) + Number(i < value % targets.length)
    })
  }
  let index = 0
  return refresh({
    name: t.name,
    tags: t.tags,
    source: 'template',
    budget: budget < t.budget[0] ? t.budget[0] : budget > t.budget[1] ? t.budget[1] : budget,
    days: t.days.map((d, i) => ({
      number: i + 1,
      title: itineraryText(d.title),
      weather: '',
      activities: d.stops.map((s) => {
        const item = resolve(s),
          location = stopName(s.id, item?.name),
          breakdown = shares[index++]
        return {
          slot: slots.find((slot) => s.slot.startsWith(slot)) ?? 'Sáng',
          name: location,
          location,
          description: itineraryText(s.activity),
          estimated: sum(breakdown),
          breakdown,
          spent: 0,
          done: false,
          ...(item ? { href: `/${s.route}/${item.id}` } : {}),
        }
      }),
    })),
  })
}

export function totals(t: Trip) {
  return {
    estimated: sum(t.costs),
    spent: t.days.flatMap((d) => d.activities).reduce((s, a) => s + a.spent, 0),
  }
}
export function metadata(t: Trip, label: (value:string) => string = value => value, lang = 'vi') {
  const days = lang === 'en' && t.dayCount === 1 ? 'day' : label('ngày')
  const updated = new Date(t.updatedAt).toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN')
  return `${t.dayCount} ${days} · ${t.tags.map((tag) => label(interests[tag])).join(', ') || label('Mọi sở thích')} · ${label(budgets[t.budget - 1])} · ${label(sources[t.source])} · ${label('Cập nhật')} ${updated}`
}
export function offline(t: Trip) {
  const { estimated, spent } = totals(t)
  return (
    '\uFEFF' +
    [
      t.name,
      metadata(t),
      ...t.days.flatMap((d) => [
        '',
        `Ngày ${d.number} — ${d.title}`,
        `Thời tiết: ${d.weather || 'Chưa có ghi chú'}`,
        ...d.activities.flatMap((a) => [
          `${a.slot} · [${a.done ? 'Đã hoàn thành' : 'Chưa hoàn thành'}] ${a.name}`,
          `Địa điểm: ${a.location || '—'} · ${a.description}`,
          `Dự kiến: ${money(a.estimated)} | Đã chi: ${money(a.spent)}`,
        ]),
      ]),
      '',
      'CHI PHÍ DỰ KIẾN / NGƯỜI',
      ...Object.entries(t.costs).map(([k, v]) => `${k}: ${money(v)}`),
      `Tổng dự kiến: ${money(estimated)}`,
      `Tổng thực chi: ${money(spent)}`,
    ].join('\r\n')
  )
}
