import type { Tier } from '../lib/plan'

export type Voucher = { id: string; title: string; area: string; code: string; premium: boolean; expires: string; quantity?: number }
export const vouchers: Voucher[] = [
  { id: 'don-10', title: 'Giảm 10% một tô don', area: 'Don Cô Lũy', code: 'QNGO-DON-10', premium: false, expires: '2026-12-31' },
  { id: 'ram-5', title: 'Bớt 5.000 ₫ phần ram bắp', area: 'Ram bắp mang về', code: 'QNGO-RAM-05', premium: false, expires: '2026-12-31' },
  { id: 'lyson-cafe', title: 'Một ly nước mời', area: 'Gần cảng Lý Sơn', code: 'QNGO-LS-DRINK', premium: true, expires: '2027-03-31' },
  { id: 'homestay-demo', title: 'Giảm 10% một đêm nghỉ', area: 'Homestay mẫu', code: 'QNGO-STAY-01', premium: true, expires: '2027-03-31' },
  { id: 'xe-demo', title: 'Bớt 20.000 ₫ tiền thuê xe', area: 'Thuê xe trong ngày', code: 'QNGO-XE-01', premium: true, expires: '2027-03-31' },
]

// A voucher is valid through the end of its displayed date in local time.
export function voucherStatus(v: Voucher, tier: Tier, now = new Date()) {
  const end = Date.parse(v.expires + 'T23:59:59.999+07:00')
  if (!Number.isFinite(end) || now.getTime() > end) return 'expired'
  return v.premium && tier !== 'premium' ? 'locked' : 'available'
}