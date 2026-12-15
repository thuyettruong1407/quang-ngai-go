import { useEffect, useState } from 'react'
import {
  collection,
  onSnapshot,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore'
import { db } from './firebase'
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
export async function upload(file: File, folder: string, kind: boolean | 'video' = false) {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim()
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim()
  if (!cloudName || !preset) throw Error('Thiếu cấu hình Cloudinary. Hãy điền VITE_CLOUDINARY_CLOUD_NAME và VITE_CLOUDINARY_UPLOAD_PRESET.')
  const form = new FormData()
  if (kind === 'video') {
    if (!['video/mp4', 'video/webm'].includes(file.type) || file.size > 50 * 1024 ** 2)
      throw Error('Chọn video MP4 hoặc WebM tối đa 50 MB.')
    form.append('file', file)
  } else if (kind) {
    const allowed = ['audio/mpeg', 'audio/mp4', 'audio/ogg']
    if (!allowed.includes(file.type) || file.size > 24 * 1024 ** 2) throw Error('Định dạng hoặc dung lượng tệp không hợp lệ.')
    form.append('file', file)
  } else {
    if (file.size > 5 * 1024 ** 2) throw Error('Ảnh vượt 5 MB. Hãy chọn ảnh nhỏ hơn.')
    form.append('file', await compress(file), 'photo.jpg')
  }
  form.append('upload_preset', preset)
  form.append('folder', folder)
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${kind ? 'video' : 'image'}/upload`
  let response: Response
  try {
    response = await fetch(endpoint, { method: 'POST', body: form })
  } catch {
    throw Error('Không kết nối được với Cloudinary. Hãy kiểm tra mạng và thử lại.')
  }
  if (!response.ok) throw Error(`Cloudinary từ chối tải tệp (HTTP ${response.status}). Hãy kiểm tra cấu hình unsigned preset và thử lại.`)
  const data = await response.json().catch(() => null)
  if (typeof data?.secure_url !== 'string' || !data.secure_url.startsWith('https://')) throw Error('Cloudinary không trả về liên kết HTTPS hợp lệ. Hãy thử lại.')
  return data.secure_url as string
}
