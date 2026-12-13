export type PlaceKind = 'nature' | 'culture' | 'island' | 'urban'
export type TravelRegion = 'bien-dao' | 'dong-bang-do-thi' | 'nui-rung'
export type PoiCategory = 'khu-du-lich' | 'di-tich' | 'lang-cong-dong' | 'quan-an' | 'ca-phe' | 'khu-vui-choi' | 'dac-san' | 'luu-tru'

export type FeaturedPlace = {
  id: string
  name: string
  area: string
  kind: PlaceKind
  blurb: string
  imageUrl: string | null
  tags: string[]
  region?: TravelRegion
  category?: PoiCategory
  adminUnitId?: string
  formerNames?: string[]
  mountainPass?: boolean
  rating?: number
  i18n?: { en?: { name: string; blurb: string } }
}

export type SponsoredEatery = {
  id: string
  name: string
  area: string
  dish: string
  sponsored: true
  imageUrl: string | null
}

export type WeatherSnapshot = {
  locationLabel: string
  celsius: number
  condition: 'sunny' | 'cloudy' | 'rain' | 'wind'
  hint: string
}