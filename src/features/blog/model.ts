import type { Timestamp } from 'firebase/firestore'

export const regions = ['bien-dao', 'dong-bang-do-thi', 'nui-rung', 'am-thuc'] as const
export const kinds = ['text', 'heading', 'quote', 'bullet', 'image', 'video'] as const
export const fonts = { sans: "'Noto Sans', sans-serif", serif: 'Georgia, serif', display: 'var(--heading)', mono: "Consolas, 'Courier New', monospace" }
export const sizes = { small: '0.875rem', normal: '1rem', large: '1.25rem', xlarge: '1.65rem' }
export const colors = { leaf: '#10563d', ink: '#173a30', sea: '#005f84' }
export const alignments = ['left', 'center', 'right', 'justify'] as const
export const widths = ['compact', 'wide', 'full'] as const
export const maxBlocks = 8
export type Block = {
  id: string; type: typeof kinds[number]; textVi: string; textEn: string; url: string
  captionVi: string; captionEn: string; width: typeof widths[number]
  font: keyof typeof fonts; size: keyof typeof sizes; align: typeof alignments[number]
  color: keyof typeof colors; bold: boolean; italic: boolean; underline: boolean
}
export type Draft = {
  authorName: string; titleVi: string; titleEn: string; summaryVi: string; summaryEn: string
  region: typeof regions[number]; contentBlocks: Block[]
}
export type Status = 'pending' | 'approved' | 'rejected'
export type Blog = Draft & {
  id: string; status: Status; authorUid: string; authorEmail: null; adminNote: ''
  createdAt: Timestamp; updatedAt: Timestamp; approvedAt: Timestamp | null
}
export function makeBlock(type: Block['type'] = 'text'): Block {
  return { id: crypto.randomUUID(), type, textVi: '', textEn: '', url: '', captionVi: '', captionEn: '', width: 'wide',
    font: 'sans', size: 'normal', align: 'left', color: 'ink', bold: false, italic: false, underline: false }
}
export function emptyDraft(authorName = ''): Draft {
  return { authorName, titleVi: '', titleEn: '', summaryVi: '', summaryEn: '', region: 'bien-dao', contentBlocks: [makeBlock()] }
}
export function https(raw: unknown) {
  if (typeof raw !== 'string' || raw.length > 2048) return ''
  try { const u = new URL(raw); return u.protocol === 'https:' && !u.username && !u.password ? u.href : '' }
  catch { return '' }
}
export function youtube(raw: string) {
  if (!https(raw)) return ''
  const u = new URL(raw)
  const host = u.hostname.toLowerCase()
  const part = u.pathname.split('/').filter(Boolean)
  const id = host === 'youtu.be' ? part[0] :
    ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(host) ?
      u.pathname === '/watch' ? u.searchParams.get('v') : ['embed', 'shorts'].includes(part[0]) ? part[1] : '' : ''
  return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : ''
}
export function videoUrl(raw: string) {
  const safe = https(raw)
  if (!safe) return ''
  if (youtube(safe)) return safe
  const u = new URL(safe)
  return /\.(mp4|webm)$/i.test(u.pathname) || (u.hostname === 'res.cloudinary.com' && u.pathname.includes('/video/upload/')) ? safe : ''
}
const text = (v: unknown, max: number) => typeof v === 'string' && v.length <= max
export function validBlock(b: Block, complete = true): boolean {
  if (!b || !text(b.id, 128) || !b.id || !kinds.includes(b.type) || !Object.hasOwn(fonts, b.font) ||
    !Object.hasOwn(sizes, b.size) || !Object.hasOwn(colors, b.color) || !alignments.includes(b.align) || !widths.includes(b.width) ||
    ![b.bold, b.italic, b.underline].every(v => typeof v === 'boolean') ||
    ![b.textVi, b.textEn].every(v => text(v, 5000)) || ![b.captionVi, b.captionEn].every(v => text(v, 240)) || !text(b.url, 2048)) return false
  return !complete || (b.type === 'image' ? !!https(b.url) : b.type === 'video' ? !!videoUrl(b.url) : !!(b.textVi.trim() || b.textEn.trim()))
}
export function validDraft(d: Draft, complete = true): boolean {
  return !!d && text(d.authorName, 100) && [d.titleVi, d.titleEn].every(v => text(v, 140)) &&
    [d.summaryVi, d.summaryEn].every(v => text(v, 400)) && regions.includes(d.region) &&
    Array.isArray(d.contentBlocks) && d.contentBlocks.length > 0 && d.contentBlocks.length <= maxBlocks &&
    new Set(d.contentBlocks.map(b => b?.id)).size === d.contentBlocks.length && d.contentBlocks.every(b => validBlock(b, complete)) &&
    (!complete || (!!d.authorName.trim() && !!(d.titleVi.trim() || d.titleEn.trim()) && !!(d.summaryVi.trim() || d.summaryEn.trim())))
}
export function validBlog(b: Blog): boolean {
  return validDraft(b) && ['pending', 'approved', 'rejected'].includes(b.status) && typeof b.authorUid === 'string' &&
    typeof b.createdAt?.toDate === 'function' && typeof b.createdAt?.toMillis === 'function' &&
    typeof b.updatedAt?.toDate === 'function' && (b.approvedAt === null || typeof b.approvedAt?.toDate === 'function')
}
export function localized(vi: string, en: string, lang: string) { return (lang === 'vi' ? vi : en) || vi || en }
export function regionName(region: string, vi: boolean) {
  const i = regions.indexOf(region as Draft['region'])
  return (vi ? ['Biển đảo', 'Đồng bằng – đô thị', 'Núi rừng', 'Ẩm thực'] : ['Coast & islands', 'Plains & cities', 'Highlands', 'Food'])[i] ?? region
}
export function statusName(status: Status, vi: boolean) {
  return ({ pending: vi ? 'Đang chờ Admin duyệt' : 'Awaiting approval', approved: vi ? 'Đã duyệt' : 'Published', rejected: vi ? 'Từ chối' : 'Rejected' })[status]
}