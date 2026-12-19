import { useCallback, useEffect, useState } from 'react'
import { arrayUnion, doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { mapCatalog } from '../data/map-catalog'
import { itineraries } from '../data/itineraries'
import type { Profile } from '../lib/session'
import { addOfflineMutation, readOfflineMutations, readOfflinePackage, removeOfflineMutation, writeOfflinePackage, type OfflinePackage } from '../lib/offline-db'

import { usePlan } from '../lib/plan'

export function useOfflineSync(profile: Profile | null) {
  const uid = profile?.uid
  const [online, setOnline] = useState(() => navigator.onLine)
  const [cached, setCached] = useState<OfflinePackage | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [message, setMessage] = useState('')
  const canUseOffline = usePlan() === 'premium'

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    addEventListener('online', update); addEventListener('offline', update)
    return () => { removeEventListener('online', update); removeEventListener('offline', update) }
  }, [])
  useEffect(() => {
    if (!uid) return
    void readOfflinePackage(uid).then(value => setCached(value ?? null)).catch(() => setCached(null))
  }, [uid])

  const download = useCallback(async (savedPlaces: string[] = [], checkedIn: string[] = [], savedItineraries: unknown[] = []) => {
    if (!uid || !canUseOffline || !navigator.onLine) return false
    setSyncing(true); setMessage('Đang đóng gói dữ liệu Quảng Ngãi…')
    try {
      const value: OfflinePackage = { uid, version: 1, updatedAt: new Date().toISOString(), places: mapCatalog, itineraries: savedItineraries.length ? savedItineraries : itineraries, savedPlaces, checkedIn }
      await writeOfflinePackage(value); setCached(value); setMessage('Đã lưu gói offline trên thiết bị.'); return true
    } catch { setMessage('Chưa lưu được gói offline. Hãy kiểm tra dung lượng thiết bị.'); return false }
    finally { setSyncing(false) }
  }, [uid, canUseOffline])

  const queueCheckIn = useCallback(async (point: string) => {
    if (!uid) return
    const packageValue = cached ?? { uid, version: 1 as const, updatedAt: new Date().toISOString(), places: mapCatalog, itineraries, savedPlaces: [], checkedIn: [] }
    const next = { ...packageValue, checkedIn: [...new Set([...packageValue.checkedIn, point])] }
    await writeOfflinePackage(next); setCached(next)
    await addOfflineMutation({ id: `check-in:${point}`, uid, type: 'check-in', payload: { point }, createdAt: new Date().toISOString() })
  }, [uid, cached])

  const sync = useCallback(async () => {
    if (!uid || !db || !navigator.onLine) return
    setSyncing(true); setMessage('Đã có mạng trở lại — Đang đồng bộ thay đổi…')
    try {
      const mutations = await readOfflineMutations(uid)
      for (const mutation of mutations) {
        if (mutation.type === 'check-in') await updateDoc(doc(db, 'users', uid), { visitedPlaces: arrayUnion(mutation.payload.point) })
        await removeOfflineMutation(mutation.id)
      }
      setMessage(mutations.length ? 'Đã đồng bộ thay đổi.' : '')
    } catch { setMessage('Chưa đồng bộ được. Thay đổi vẫn được giữ trên máy.') }
    finally { setSyncing(false) }
  }, [uid])
  useEffect(() => { if (online) queueMicrotask(() => void sync()) }, [online, sync])

  return { online, premium: canUseOffline, package: cached, syncing, message, download, queueCheckIn, sync }
}
