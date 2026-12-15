import { safeLink } from '../../lib/catalog'

export type Ad = {
  id: string
  order: number
  active: boolean
  mediaType: 'image' | 'video'
  mediaUrl: string
  linkUrl: string
  openInNewTab: boolean
  durationSeconds: number
  playFullVideo: boolean
  titleVi: string
  titleEn: string
  subtitleVi: string
  subtitleEn: string
  badgeVi: string
  badgeEn: string
}

export type AdsConfig = {
  enabled: boolean
  loop: boolean
  showControls: boolean
  placement: 'both' | 'left' | 'right' | 'inline'
  width: number
  topOffset: number
  offsetX: number
  items: Ad[]
}

export const defaults: AdsConfig = {
  enabled: false, loop: true, showControls: true, placement: 'both',
  width: 240, topOffset: 96, offsetX: 16, items: [],
}
export const limits = { width: [120, 480], topOffset: [0, 600], offsetX: [0, 240] }
export const maxItems = 100

export function newAd(order: number): Ad {
  return {
    id: crypto.randomUUID(), order, active: true, mediaType: 'image',
    mediaUrl: '', linkUrl: '', openInNewTab: true, durationSeconds: 5, playFullVideo: false,
    titleVi: '', titleEn: '', subtitleVi: '', subtitleEn: '', badgeVi: '', badgeEn: '',
  }
}

function between(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max
}

export function validAd(ad: Ad) {
  return !!ad && typeof ad.id === 'string' && ad.id.length > 0 && ad.id.length <= 128 &&
    Number.isFinite(ad.order) && typeof ad.active === 'boolean' &&
    (ad.mediaType === 'image' || ad.mediaType === 'video') &&
    typeof ad.mediaUrl === 'string' && ad.mediaUrl.length <= 2048 && !!safeLink(ad.mediaUrl) &&
    typeof ad.linkUrl === 'string' && ad.linkUrl.length <= 2048 && (!ad.linkUrl || !!safeLink(ad.linkUrl)) &&
    typeof ad.openInNewTab === 'boolean' && typeof ad.playFullVideo === 'boolean' &&
    between(ad.durationSeconds, 1, 86400) &&
    [ad.titleVi, ad.titleEn, ad.subtitleVi, ad.subtitleEn, ad.badgeVi, ad.badgeEn]
      .every(text => typeof text === 'string' && text.length <= 240)
}

export function ordered(items: Ad[]) {
  return items.map((item, index) => ({ ...item, order: index + 1 }))
}

// Both Firestore and localStorage are external inputs. Never render an unchecked URL.
export function parseConfig(raw: unknown): AdsConfig | null {
  if (!raw || typeof raw !== 'object') return null
  const c = { ...defaults, ...raw }
  if (![c.enabled, c.loop, c.showControls].every(v => typeof v === 'boolean') ||
      !['both', 'left', 'right', 'inline'].includes(c.placement) ||
      !Object.entries(limits).every(([key, [min, max]]) => between(c[key as keyof typeof limits], min, max)) ||
      !Array.isArray(c.items) || c.items.length > maxItems || !c.items.every(validAd) ||
      new Set(c.items.map(a => a.id)).size !== c.items.length) return null
  return { ...c, items: ordered([...c.items].sort((a, b) => a.order - b.order)) }
}