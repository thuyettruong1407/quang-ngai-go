import { useEffect, useState } from 'react'
import { collection, doc, limit, onSnapshot, query, runTransaction, serverTimestamp, where, type QueryConstraint } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { validBlog, validDraft, type Blog, type Draft, type Status } from './model'

export type Scope = 'public' | 'mine' | 'admin'
export function useBlogs(scope: Scope, uid = '', status = 'all', count = 12) {
  const key = JSON.stringify([scope, uid, status, count])
  const [state, set] = useState<{ key: string; rows: Blog[]; error: boolean; more: boolean }>()
  useEffect(() => {
    if (!db || (scope !== 'public' && !uid)) return
    const constraints: QueryConstraint[] = []
    if (scope === 'public') constraints.push(where('status', '==', 'approved'))
    if (scope === 'mine') constraints.push(where('authorUid', '==', uid))
    if (scope === 'admin' && status !== 'all') constraints.push(where('status', '==', status))
    constraints.push(limit(count + 1))
    return onSnapshot(query(collection(db, 'travel_blogs'), ...constraints), { includeMetadataChanges: true }, snap => {
      // Never republish a cached article which may have been withdrawn on the server.
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) {
        set({ key, rows: [], error: true, more: false })
        return
      }
      const all = snap.docs.map(d => ({ ...d.data(), id: d.id }) as Blog)
      const rows = all.slice(0, count).filter(validBlog).sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())
      set({ key, rows, error: rows.length !== Math.min(all.length, count), more: all.length > count })
    }, () => set({ key, rows: [], error: true, more: false }))
  }, [key, scope, uid, status, count])
  return state?.key === key ? { ...state, loading: false } : { rows: [], more: false, error: !db, loading: !!db }
}

export function useBlog(id: string, identity: string) {
  const key = `${id}:${identity}`
  const [state, set] = useState<{ key: string; post?: Blog; error: boolean }>()
  useEffect(() => {
    if (!db || !id) return
    return onSnapshot(doc(db, 'travel_blogs', id), { includeMetadataChanges: true }, snap => {
      const post = snap.exists() ? { ...snap.data(), id } as Blog : undefined
      const ok = !snap.metadata.fromCache && !snap.metadata.hasPendingWrites && post && validBlog(post)
      set({ key, post: ok ? post : undefined, error: !ok })
    }, () => set({ key, error: true }))
  }, [id, identity, key])
  return state?.key === key ? { ...state, loading: false } : { loading: !!db, error: !db, post: undefined }
}

export function useNote(id: string, uid: string) {
  const key = `${id}:${uid}`
  const [state, set] = useState({ key: '', note: '' })
  useEffect(() => {
    if (!db || !uid) return
    return onSnapshot(doc(db, 'travel_blogs', id, 'private', 'review'), snap => {
      const note = snap.data()?.adminNote
      set({ key, note: typeof note === 'string' ? note : '' })
    }, () => set({ key, note: '' }))
  }, [id, uid, key])
  return state.key === key ? state.note : ''
}

export async function submitBlog(id: string, draft: Draft, uid: string, email: string | null) {
  if (!db || !uid || !validDraft(draft)) throw Error('Invalid submission')
  const ref = doc(db, 'travel_blogs', id)
  // Transactions fail promptly offline and cannot silently publish a local-only submission.
  await runTransaction(db, async tx => {
    const previous = await tx.get(ref)
    if (previous.exists()) {
      if (previous.data().authorUid !== uid) throw Error('Invalid owner')
      return // Retry of the same draft must not create a duplicate or overwrite moderation.
    }
    tx.set(ref, { ...draft, id, authorUid: uid, authorEmail: null, adminNote: '', status: 'pending',
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(), approvedAt: null })
    tx.set(doc(ref, 'private', 'review'), { authorEmail: email, adminNote: '' })
    draft.contentBlocks.forEach((content, i) => tx.set(doc(ref, 'blocks', String(i)), { content }))
  })
}

export async function moderateBlog(id: string, status: Status | 'delete', note: string) {
  if (!db || note.length > 500 || (status === 'rejected' && !note.trim())) throw Error('Invalid review')
  const ref = doc(db, 'travel_blogs', id)
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw Error('Post unavailable')
    if (status === 'delete') {
      tx.delete(doc(ref, 'private', 'review'))
      for (let i = 0; i < 8; i++) tx.delete(doc(ref, 'blocks', String(i)))
      tx.delete(ref)
    } else {
      if (!validBlog({ ...snap.data(), id } as Blog)) throw Error('Invalid content')
      tx.update(ref, { status, updatedAt: serverTimestamp(), approvedAt: status === 'approved' ? serverTimestamp() : null })
      tx.set(doc(ref, 'private', 'review'), { adminNote: note.trim() }, { merge: true })
    }
  })
}