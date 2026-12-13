import { useSession } from './session'
import { db } from './firebase'
import { useSyncExternalStore } from 'react'

export type Tier = 'free' | 'premium'
export const planLabels: Record<Tier, string> = { free: 'Miễn phí', premium: db ? 'Premium' : 'Premium (demo)' }
const key = 'qngo:plan:v1'
const changed = new EventTarget()

function readPlan(): Tier {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null')
    return value?.v === 1 && value.tier === 'premium' && Number.isFinite(value.until) && value.until > Date.now() ? 'premium' : 'free'
  } catch { return 'free' }
}
function subscribe(notify: () => void) {
  const onStorage = (e: StorageEvent) => { if (!e.key || e.key === key) notify() }
  window.addEventListener('storage', onStorage)
  changed.addEventListener('change', notify)
  const timer = window.setInterval(notify, 30000)
  return () => { clearInterval(timer); window.removeEventListener('storage', onStorage); changed.removeEventListener('change', notify) }
}
export function usePlan():Tier { const {profile}=useSession(); const local=useSyncExternalStore(subscribe,readPlan); const expires=profile?.premiumExpireAt?.toMillis()??0; const paid=useSyncExternalStore(subscribe,()=>expires>Date.now());return db ? profile && !profile.locked && profile.plan!=='free' && paid ? 'premium':'free' : local }
export function savePlan(tier: Tier, days: 7 | 365 = 7) {
  if (db) return false
  if (readPlan() === tier) return true
  try { localStorage.setItem(key, JSON.stringify({ v: 1, tier, until: tier === 'premium' ? Date.now()+days*86400000 : 0 })) } catch { return false }
  changed.dispatchEvent(new Event('change'))
  return true
}