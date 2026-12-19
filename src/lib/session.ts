import { useSyncExternalStore } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import {
  doc,
  getDocFromCache,
  onSnapshot,
  runTransaction,
  type Timestamp,
} from 'firebase/firestore'
import { auth, db } from './firebase'

export interface Profile {
  uid: string
  email: string
  displayName: string
  avatar: string
  role: 'admin' | 'user'
  locked: boolean
  plan: 'free' | 'premium_trip' | 'premium_year' | 'premium_week' | 'premium_month'
  premiumStatus?: 'active' | 'expired'
  premiumExpireAt: Timestamp | null
  visitedPlaces: string[]
  badges: string[]
  savedItineraries: string[]
}
type Session = {
  user: User | null
  profile: Profile | null
  loading: boolean
  error: string
}
let session: Session = { user: null, profile: null, loading: !!auth, error: '' }
const listeners = new Set<() => void>()
function publish(next: Session) {
  session = next
  listeners.forEach((fn) => fn())
}
if (auth && db) {
  const store = db
  let stop = () => {},
    generation = 0
  onAuthStateChanged(auth, async (user) => {
    const token = ++generation
    stop()
    publish({ user, profile: null, loading: !!user, error: '' })
    if (!user) return
    const target = doc(store, 'users', user.uid)
    const fail = (e: Error) => {
      if (generation === token)
        publish({ user, profile: null, loading: false, error: e.message })
    }
    try {
      // An existing user's cached profile can be observed offline; only bootstrap new profiles online.
      const cached = await getDocFromCache(target).catch(() => null)
      if (token !== generation) return
      if (!cached?.exists()) await runTransaction(store, async (tx) => {
        if (!(await tx.get(target)).exists())
          tx.set(target, {
            uid: user.uid,
            email: user.email ?? '',
            displayName: user.displayName ?? '',
            avatar: user.photoURL ?? '',
            role: 'user',
            plan: 'free',
            premiumExpireAt: null,
            locked: false,
            visitedPlaces: [],
            badges: [],
            savedItineraries: [],
          })
      })
      if (token !== generation) return
      stop = onSnapshot(
        target,
        { includeMetadataChanges: true },
        (s) => {
          if (s.metadata.hasPendingWrites || token !== generation) return
          publish({
            user,
            profile: s.exists() ? (s.data() as Profile) : null,
            loading: false,
            error: '',
          })
        },
        fail,
      )
    } catch (e) {
      fail(e as Error)
    }
  })
}
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export function useSession() {
  return useSyncExternalStore(subscribe, () => session)
}
