import { useMemo } from 'react'
import { point } from './coordinates'
import { destinations } from '../data/destinations'
import { eateries, type Eatery } from '../data/eateries'
import { mapCatalog } from '../data/map-catalog'
import { itineraries } from '../data/itineraries'
import { vouchers } from '../data/vouchers'
import { adminUnits } from '../data/admin-units'
import { useRows } from './cloud'
import { db } from './firebase'
import type { PoiCategory, TravelRegion } from '../types/place'

export type Partner = Eatery & {
  coordinates: [number, number]
  category: PoiCategory
  region: TravelRegion
  adminUnitId: string
  formerNames: string[]
  googleRating?: number
  googleReviewCount?: number
  googleMapsUrl?: string
  affiliate?: string
  isSponsored?: boolean
  webRatingAvg?: number
  webReviewCount?: number
}
const mountainCafe: Partner = {
  id: 'ca-phe-mang-den',
  name: 'Cà phê dưới tán thông',
  area: 'Xã Măng Đen',
  adminUnitId: '23473',
  region: 'nui-rung',
  coordinates: [14.586, 108.277],
  category: 'ca-phe',
  formerNames: ['thị trấn Măng Đen'],
  address: 'Khu trung tâm Măng Đen (mẫu)',
  hours: '07:00 – 18:00',
  sponsored: false,
  imageUrl: null,
  dish: 'Cà phê phin',
  kind: 'an-vat',
  priceTier: 2,
  menu: [{ id: 'phin', name: 'Cà phê phin', priceVnd: 35000 }],
}
export const partners: Partner[] = eateries
  .map((e) => {
    const pin = mapCatalog.find((p) => p.id === e.id)!
    return {
      ...e,
      coordinates: pin.coordinates,
      category: pin.category,
      region: pin.region,
      adminUnitId: String(
        adminUnits.find((u) => u.name === e.area)?.code ?? '',
      ),
      formerNames: e.area.includes('Lý Sơn') ? ['huyện Lý Sơn'] : [],
    }
  })
  .concat([mountainCafe])
function withPlaceAliases<T extends Record<string, unknown>>(row: T) {
  const area = String(row.area ?? row.newAddress ?? '')
  const former = Array.isArray(row.formerNames)
    ? (row.formerNames as string[])
    : String(row.oldAddress ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
  const pair = row.coordinates
  const coords = (Array.isArray(pair) ? point(pair[0], pair[1]) : undefined) ?? point(row.lat, row.lng)
  return {
    ...row,
    area,
    formerNames: former,
    coordinates: coords,
    mountainPass: Boolean(row.mountainPass ?? row.mountainPassWarning),
    hours: String(row.hours ?? row.openHours ?? ''),
    sponsored: Boolean(row.sponsored ?? row.isSponsored),
  }
}

export const usePlaces = () => useRows('places', destinations)
export const usePartners = () => useRows('eateries', partners)
export const useTrips = () => useRows('itineraries', itineraries)
export const useVouchers = () => useRows('vouchers', vouchers)
export function usePins() {
  const { rows: p } = usePlaces(),
    { rows: e } = usePartners()
  return useMemo(
    () =>
      !db
        ? mapCatalog
        : [
            ...p.flatMap((d) => {
              const row = withPlaceAliases(d)
              if (!row.coordinates) return []
              return {
                ...row,
                coordinates: row.coordinates,
                tags: [...(Array.isArray(row.tags) ? row.tags : []), ...row.formerNames],
                region: row.region!,
                category: row.category!,
                href: `/diem-den/${row.id}`,
              }
            }),
            ...e.flatMap((d) => {
              const row = withPlaceAliases(d)
              if (!row.coordinates) return []
              return {
                ...row,
                coordinates: row.coordinates,
                href: `/an-gi/${row.id}`,
                ticket: { label: String(row.dish ?? '') },
                kind: 'urban',
                tags: [String(row.dish ?? ''), ...row.formerNames],
                mountainPass: row.region === 'nui-rung' || row.mountainPass,
              }
            }),
          ],
    [p, e],
  )
}
export function safeLink(raw: unknown) {
  try {
    const url = new URL(String(raw))
    return url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}
