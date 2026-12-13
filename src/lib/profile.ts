import { useSyncExternalStore } from 'react'

export const profileKey = 'qngo:profile:v1'
export const defaultName = 'Bạn ghé Quảng Ngãi'

// Subscribe to the raw string: identical storage contents are a stable React snapshot.
export function readRaw(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}
export function useLocalValue(key: string) {
  return useSyncExternalStore(subscribe, () => readRaw(key))
}
function subscribe(notify: () => void) {
  window.addEventListener('storage', notify)
  return () => window.removeEventListener('storage', notify)
}
export function writeLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { return false }
  // Native storage events notify other tabs, not the tab performing the write.
  window.dispatchEvent(new StorageEvent('storage', { key }))
  return true
}
export function useProfileName() {
  const raw = useLocalValue(profileKey)
  try {
    const data = JSON.parse(raw ?? 'null')
    const name = typeof data?.name === 'string' ? data.name.trim() : ''
    return data?.v === 1 && name && name.length <= 40 ? name as string : defaultName
  } catch { return defaultName }
}
export function saveName(input: string) {
  const name = input.trim()
  return !!name && name.length <= 40 && writeLocal(profileKey, { v: 1, name })
}