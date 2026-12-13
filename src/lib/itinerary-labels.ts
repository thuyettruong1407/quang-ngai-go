import { mapCatalog } from '../data/map-catalog'

const names = new Map<string, string>([
  ['ly-son', 'Lý Sơn'], ['hai-san-ly-son', 'Hải sản Lý Sơn'],
  ['toi-ly-son', 'Tỏi Lý Sơn'], ['mang-den', 'Măng Đen'],
  ['sa-ky', 'Sa Kỳ'], ['cong-to-vo', 'Cổng Tò Vò'], ['ho-dak-ke', 'Hồ Đăk Ke'],
  ['goi-la', 'Gỏi lá'], ['quang-ngai', 'Quảng Ngãi'],
])
// Catalog labels take precedence, including eateries selling local specialties.
for (const { id, name } of mapCatalog) names.set(id, name)

const slug = /(?<![\p{L}\p{N}])[a-z0-9]+(?:-[a-z0-9]+)+(?![\p{L}\p{N}])/giu
const ordinaryWords = new Set(['check-in', 'check-out', 'wi-fi', 'e-ticket'])

/** Format visible prose only; route IDs, document keys and itineraryId stay untouched. */
export function itineraryText(text: string) {
  return text.replace(slug, token => {
    const key = token.toLowerCase()
    return names.get(key) ?? (ordinaryWords.has(key) || !/[a-z]/i.test(token) ? token : 'điểm dừng địa phương')
  })
}

export function stopName(id: string, catalogName?: string) {
  const label = catalogName?.trim()
  if (label && label.toLowerCase() !== id.toLowerCase()) return itineraryText(label)
  return names.get(id.toLowerCase()) ?? (label ? itineraryText(label) : 'Điểm dừng địa phương')
}