import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import { parseConfig, type AdsConfig } from './model'

const target = db && doc(db, 'settings', 'ads_config')
const key = `qngo:ads:v1:${db?.app.options.projectId ?? 'demo'}`

function cached() {
  try { return parseConfig(JSON.parse(localStorage.getItem(key) ?? 'null')) }
  catch { return null }
}

function cache(config: AdsConfig | null) {
  try {
    if (config) localStorage.setItem(key, JSON.stringify(config))
    else localStorage.removeItem(key)
    return true
  } catch { return false }
}

export function useAds() {
  const [config, setConfig] = useState(cached)
  const [source, setSource] = useState<'loading' | 'cache' | 'server' | 'error'>(target ? 'loading' : 'cache')
  useEffect(() => {
    if (!target) return
    return onSnapshot(target, { includeMetadataChanges: true }, snap => {
      const local = snap.metadata.fromCache || snap.metadata.hasPendingWrites
      if (snap.exists() || !local) {
        const next = snap.exists() ? parseConfig(snap.data()) : null
        if (snap.exists() && !next) {
          setSource('error')
          return
        }
        cache(next)
        setConfig(next)
      }
      setSource(local ? 'cache' : 'server')
    }, () => setSource('error'))
  }, [])
  return { config, source }
}

// The SDK queues writes in its persistent cache. Its promise can stay pending offline.
export async function saveAds(config: AdsConfig) {
  const data = parseConfig(config)
  if (!data) throw Error('Invalid playlist')
  if (!target) {
    if (!cache(data)) throw Error('Storage unavailable')
    return 'local'
  }
  let timeout: number | undefined
  try {
    const write = setDoc(target, data).then(() => 'saved' as const)
    const pending = new Promise<'pending'>(resolve => {
      timeout = window.setTimeout(() => resolve('pending'), navigator.onLine ? 6000 : 0)
    })
    const result = await Promise.race([write, pending])
    cache(data)
    return result
  } finally { clearTimeout(timeout) }
}