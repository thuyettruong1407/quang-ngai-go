import type { Tier } from '../lib/plan'

export type Voucher = { id: string; title: string; area: string; code: string; premium: boolean; expires: string }
export const vouchers: Voucher[] = [
  { id: 'don-10', title: 'Giảm 10% một tô don', area: 'Don Cô Lũy', code: 'QNGO-DON-10', premium: false, expires: '2026-12-31' },
  { id: 'ram-5', title: 'Bớt 5.000 ₫ phần ram bắp', area: 'Ram bắp mang về', code: 'QNGO-RAM-05', premium: false, expires: '2026-12-31' },
  { id: 'lyson-cafe', title: 'Một ly nước mời', area: 'Gần cảng Lý Sơn', code: 'QNGO-LS-DRINK', premium: true, expires: '2027-03-31' },
  { id: 'homestay-demo', title: 'Giảm 10% một đêm nghỉ', area: 'Homestay mẫu', code: 'QNGO-STAY-01', premium: true, expires: '2027-03-31' },
  { id: 'xe-demo', title: 'Bớt 20.000 ₫ tiền thuê xe', area: 'Thuê xe trong ngày', code: 'QNGO-XE-01', premium: true, expires: '2027-03-31' },
]

// A voucher is valid through the end of its displayed date in local time.
export function voucherStatus(v: Voucher, tier: Tier, now = new Date()) {
  const [year, month, day] = v.expires.split('-').map(Number)
  if (now >= new Date(year, month - 1, day + 1)) return 'expired'
  return v.premium && tier !== 'premium' ? 'locked' : 'available'
}