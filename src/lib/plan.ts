import { useCallback, useSyncExternalStore } from 'react'
import { useSession } from './session'

export type Tier = 'free' | 'premium'
export const planLabels = { free: 'Miễn phí', premium: 'Premium' }
export function activePlan(u: Record<string,unknown>, now:number) {
  const legacy = u.plan === 'premium_trip' || u.plan === 'premium_year'
  const end = u.premiumExpireAt as {toMillis?:()=>number} | null
  return u.locked === false && (legacy || u.plan === 'premium_week' || u.plan === 'premium_month') &&
    (u.premiumStatus === 'active' || (legacy && u.premiumStatus === undefined)) && (end?.toMillis?.() ?? 0) > now
}
export function usePlan():Tier {
  const { profile } = useSession()
  const expiry = profile?.premiumExpireAt?.toMillis() ?? 0
  const subscribe = useCallback((notify:()=>void) => {
    let timer:number
    const refresh = () => {
      clearTimeout(timer)
      notify()
      const ms = expiry-Date.now()
      if (ms > 0) timer = window.setTimeout(refresh,Math.min(ms,2147483647))
    }
    refresh()
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus',refresh)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[expiry])
  return useSyncExternalStore(subscribe,()=>profile && activePlan({...profile},Date.now()) ? 'premium':'free')
}