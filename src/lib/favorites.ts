import { useMemo } from 'react'
import { destinations } from '../data/destinations'
import { eateries } from '../data/eateries'
import { readRaw, useLocalValue, writeLocal } from './profile'

export const favoritesKey = 'qngo:favorites:v1'
export type FavKind = 'place' | 'eatery'
type Favorite = { kind: FavKind; id: string; addedAt: string }
export function catalogItem(kind: FavKind, id: string) {
  return (kind === 'place' ? destinations : eateries).find(item => item.id === id)
}
function decode(raw: string | null): Favorite[] {
  try {
    const data = JSON.parse(raw ?? 'null')
    if (data?.v !== 1 || !Array.isArray(data.items)) return []
    const items: Favorite[] = []
    for (const f of data.items) {
      if ((f?.kind === 'place' || f?.kind === 'eatery') && typeof f.id === 'string' && catalogItem(f.kind, f.id) && typeof f.addedAt === 'string' && Number.isFinite(Date.parse(f.addedAt)) && !items.some(i => i.kind === f.kind && i.id === f.id)) {
        items.push({ kind: f.kind, id: f.id, addedAt: f.addedAt })
      }
    }
    return items
  } catch { return [] }
}
export function useFavorites() {
  const raw = useLocalValue(favoritesKey)
  return useMemo(() => decode(raw), [raw])
}
export function setFavorite(kind: FavKind, id: string, wanted: boolean) {
  if (!catalogItem(kind, id)) return false
  const items = decode(readRaw(favoritesKey)), rest = items.filter(f => f.kind !== kind || f.id !== id)
  if ((items.length !== rest.length) === wanted) return true
  if (wanted) rest.unshift({ kind, id, addedAt: new Date().toISOString() })
  return writeLocal(favoritesKey, { v: 1, items: rest })
}