import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from './firebase'
import { destinations } from '../data/destinations'
import { partners } from './catalog'
import { itineraries } from '../data/itineraries'
import { vouchers } from '../data/vouchers'

function clone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T }

export async function seedInitialDataToFirestore() {
  if (!db) throw Error('Chưa cấu hình Firestore.')
  const store = db
  const now = new Date().toISOString()
  const places = destinations.map((d) => ({ ...clone(d), visible: true, newAddress: d.area, oldAddress: (d.formerNames ?? []).join(' '), lat: d.coordinates[0], lng: d.coordinates[1], mountainPassWarning: !!d.mountainPass, syncedPhotos: d.cues.map((c) => ({ timestamp: c.atSec, url: c.imageUrl, caption: c.caption })), isFeatured: d.id === 'ly-son' || d.id === 'mang-den', webRatingAvg: 0, webReviewCount: 0, createdAt: now, updatedAt: now }))
  const eateries = partners.map((e) => ({ ...clone(e), visible: true, newAddress: e.area, oldAddress: (e.formerNames ?? []).join(' '), lat: e.coordinates[0], lng: e.coordinates[1], openHours: e.hours, isSponsored: e.sponsored, photos: e.imageUrl ? [e.imageUrl] : [], webRatingAvg: 0, webReviewCount: 0, createdAt: now, updatedAt: now }))
  const trips = itineraries.map((t) => ({ ...clone(t), visible: true, kind: 'template' }))
  const tickets = vouchers.map((v) => { const rest = { ...v } as Record<string, unknown>; delete rest.code; return { ...rest, visible: true, quantity: 20 } })
  for (const [name, list] of Object.entries({ places, eateries, itineraries: trips, vouchers: tickets })) {
    for (const row of list) await setDoc(doc(store, name, (row as { id: string }).id), row, { merge: true })
  }
  for (const v of vouchers) { const ref = doc(store, 'voucherCodes', v.id); if (!(await getDoc(ref)).exists()) await setDoc(ref, { code: v.code }) }
  await setDoc(doc(store, 'siteConfig', 'premiumBanner'), { id: 'premiumBanner', title: 'Đi như người Quảng', body: 'Lịch trình riêng, sổ chi tiêu và voucher độc quyền.', color: '#FACC15', enabled: true, imageUrl: '', visible: true }, { merge: true })
  await setDoc(doc(store, 'alerts', 'sample-sea'), { title: 'Kiểm tra lịch tàu Lý Sơn', body: 'Biển động có thể làm tạm ngưng tàu Sa Kỳ. Xác nhận giờ chạy trước khi đi đảo.', region: 'bien-dao', visible: true, createdAt: serverTimestamp() }, { merge: true })
}
