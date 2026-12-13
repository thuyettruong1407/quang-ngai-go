import { useEffect, useState } from 'react'
import {
  collection,
  onSnapshot,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { db, storage } from './firebase'
import { compress } from '../features/journal/photos'

const empty: never[] = []
export function useRows<
  T extends { id: string } = DocumentData & { id: string },
>(
  name: string,
  fallback: T[] = empty,
  field = '',
  value: string | boolean = true,
) {
  const key = JSON.stringify([name, field, value])
  const [state, set] = useState<{ key: string; rows: T[]; error: string }>()
  useEffect(() => {
    if (!db || !name) return
    const c = collection(db, name)
    return onSnapshot(
      field ? query(c, where(field, '==', value)) : c,
      (snap) =>
        set({
          key,
          rows: snap.docs.map((d) => ({ ...d.data(), id: d.id }) as T),
          error: '',
        }),
      (err) => set({ key, rows: [], error: err.message }),
    )
  }, [name, field, value, key])
  return {
    rows: !db ? fallback : state?.key === key ? state.rows : empty,
    loading: !!db && !!name && key !== state?.key,
    error: state?.key === key ? state.error : '',
  }
}
export async function upload(file: File, folder: string, audio = false) {
  if (!storage) throw Error('Chưa cấu hình Storage.')
  if (audio) {
    const allowed = ['audio/mpeg', 'audio/mp4', 'audio/ogg']
    if (!allowed.includes(file.type) || file.size > 24 * 1024 ** 2) throw Error('Định dạng hoặc dung lượng tệp không hợp lệ.')
    const target = ref(storage, folder + '/' + crypto.randomUUID())
    await uploadBytes(target, file)
    return getDownloadURL(target)
  }
  const blob = await compress(file)
  const packed = new File([blob], 'photo.jpg', { type: 'image/jpeg' })
  const target = ref(storage, folder + '/' + crypto.randomUUID() + '.jpg')
  await uploadBytes(target, packed)
  return getDownloadURL(target)
}
