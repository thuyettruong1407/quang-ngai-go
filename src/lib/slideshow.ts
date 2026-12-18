import type { SlideshowImage } from '../types/destination'

export const DEFAULT_SLIDE_SECONDS = 5

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {}
}

// Local bundled images remain valid when editing older catalog entries.
export function slideUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const url = value.trim()
  if (!url || url.length > 2048 || /[\s\\]/.test(url) || [...url].some(char => char.charCodeAt(0) < 32)) return null
  if (url.startsWith('/') && !url.startsWith('//')) return url
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : null
  } catch { return null }
}

export function validSlideDuration(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 2 && value <= 30
}

export function slideshowImages(value: unknown): SlideshowImage[] {
  const place = record(value)
  const configured = Array.isArray(place.slideshowImages)
  const source = configured ? place.slideshowImages as unknown[] : Array.isArray(place.cues) ? place.cues : []
  const images = source.flatMap(item => {
    const slide = record(item)
    const url = slideUrl(configured ? slide.url : slide.imageUrl)
    return url ? [{ url, caption: typeof slide.caption === 'string' ? slide.caption : '',
      durationSec: validSlideDuration(slide.durationSec) ? slide.durationSec : DEFAULT_SLIDE_SECONDS }] : []
  })
  if (images.length) return images
  const cover = slideUrl(place.coverUrl)
  return cover ? [{ url: cover, caption: typeof place.name === 'string' ? place.name : '', durationSec: DEFAULT_SLIDE_SECONDS }] : []
}

// The editor must preserve an explicitly empty configured list so an admin can
// intentionally fall back to the cover without seeing deleted rows return.
export function editableSlideshowImages(value: unknown): SlideshowImage[] {
  const place = record(value)
  if (Array.isArray(place.slideshowImages)) {
    return place.slideshowImages.flatMap(item => {
      const slide = record(item), url = slideUrl(slide.url)
      return url ? [{ url, caption: typeof slide.caption === 'string' ? slide.caption : '',
        durationSec: validSlideDuration(slide.durationSec) ? slide.durationSec : DEFAULT_SLIDE_SECONDS }] : []
    })
  }
  return slideshowImages(place)
}

export function validateSlideshow(value: unknown): SlideshowImage[] {
  if (!Array.isArray(value)) throw Error('Danh sách ảnh không hợp lệ.')
  return value.map((item, index) => {
    const slide = record(item), url = slideUrl(slide.url)
    if (!url) throw Error(`Ảnh ${index + 1}: nhập URL HTTPS hoặc đường dẫn ảnh nội bộ hợp lệ.`)
    if (!validSlideDuration(slide.durationSec)) throw Error(`Ảnh ${index + 1}: thời lượng phải từ 2 đến 30 giây.`)
    if (typeof slide.caption !== 'string' || slide.caption.length > 500) throw Error(`Ảnh ${index + 1}: chú thích tối đa 500 ký tự.`)
    return { url, caption: slide.caption.trim(), durationSec: slide.durationSec }
  })
}