import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { db } from './firebase'
import { usePlan } from './plan'
import { useSession } from './session'
import type { Voucher } from '../data/vouchers'

// Voucher data and codes must never fall back to bundled demo data or offline cache.
export function useVouchers() {
  const tier = usePlan()
  const { user, loading: sessionLoading } = useSession()
  const key = `${user?.uid ?? 'guest'}:${tier}`
  const [state, set] = useState<{ key: string; rows: Voucher[]; used: string[]; error: string; loading: boolean }>()
  useEffect(() => {
    if (!db || sessionLoading) return
    const store = db
    const base = collection(store, 'vouchers')
    const source = tier === 'premium'
      ? query(base, where('visible', '==', true), where('premium', 'in', [false, true]))
      : query(base, where('visible', '==', true), where('premium', '==', false))
    let generation = 0
    let stopUses = () => {}
    const stop = onSnapshot(source, { includeMetadataChanges: true }, snap => {
      const current = ++generation
      stopUses()
      if (snap.metadata.fromCache) {
        set({ key, rows: [], used: [], error: 'Cần kết nối máy chủ để tải kho voucher.', loading: true })
        return
      }
      const rows = snap.docs.map(d => ({ ...d.data(), id: d.id, code: '' }) as Voucher)
      if (!user || !rows.length) {
        set({ key, rows, used: [], error: '', loading: false })
        return
      }
      // One document read per visible voucher avoids a history query exposing old Premium vouchers.
      const pending = new Set(rows.map(v => v.id))
      const used = new Set<string>()
      const stops = rows.map(v => onSnapshot(
        // Existing records are immutable; updates arrive after the counter transaction commits.
        doc(store, 'users', user.uid, 'voucherUses', v.id), { includeMetadataChanges: true }, use => {
          if (generation !== current || use.metadata.fromCache) return
          pending.delete(v.id)
          if (use.exists()) used.add(v.id)
          else used.delete(v.id)
          if (!pending.size) set({ key, rows, used: [...used], error: '', loading: false })
        }, () => {
          if (generation === current) set({ key, rows: [], used: [], error: 'Không xác minh được quyền và lịch sử voucher.', loading: false })
        },
      ))
      stopUses = () => stops.forEach(fn => fn())
    }, () => set({ key, rows: [], used: [], error: 'Không tải được voucher. Vui lòng kiểm tra kết nối và đăng nhập lại.', loading: false }))
    return () => { generation++; stop(); stopUses() }
  }, [key, tier, user, sessionLoading])
  const current = state?.key === key ? state : undefined
  return { rows: current?.rows ?? [], used: current?.used ?? [], loading: !!db && (sessionLoading || !current || current.loading), error: !db ? 'Kho voucher cần kết nối Firebase. Không có phiếu mẫu để sử dụng.' : current?.error ?? '' }
}
