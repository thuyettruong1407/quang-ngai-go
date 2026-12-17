export type OfflinePlace = {
  id: string
  name: string
  area: string
  category: string
  region: string
  coordinates: [number, number]
  ticket?: { label: string }
  tags?: string[]
  kind?: string
  hours?: string
  tip?: string
}

export type OfflinePackage = {
  uid: string
  version: 1
  updatedAt: string
  places: OfflinePlace[]
  itineraries: unknown[]
  savedPlaces: string[]
  checkedIn: string[]
}

export type OfflineMutation = {
  id: string
  uid: string
  type: 'check-in' | 'itinerary'
  payload: Record<string, unknown>
  createdAt: string
}

const DB_NAME = 'qngo-offline-v1'
const DB_VERSION = 1
const PACKAGE_STORE = 'packages'
const MUTATION_STORE = 'mutations'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB không khả dụng'))
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(PACKAGE_STORE)) db.createObjectStore(PACKAGE_STORE, { keyPath: 'uid' })
      if (!db.objectStoreNames.contains(MUTATION_STORE)) db.createObjectStore(MUTATION_STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Không mở được bộ nhớ offline'))
  })
}

async function transaction<T>(store: string, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const request = work(tx.objectStore(store))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    tx.oncomplete = () => db.close()
    tx.onerror = () => reject(tx.error)
  })
}

export const readOfflinePackage = (uid: string) => transaction<OfflinePackage | undefined>(PACKAGE_STORE, 'readonly', s => s.get(uid))
export const writeOfflinePackage = (value: OfflinePackage) => transaction(PACKAGE_STORE, 'readwrite', s => s.put(value))
export const addOfflineMutation = (value: OfflineMutation) => transaction(MUTATION_STORE, 'readwrite', s => s.put(value))
export const readOfflineMutations = (uid: string) => transaction<OfflineMutation[]>(MUTATION_STORE, 'readonly', s => s.getAll()).then(rows => rows.filter(row => row.uid === uid))
export const removeOfflineMutation = (id: string) => transaction(MUTATION_STORE, 'readwrite', s => s.delete(id))
