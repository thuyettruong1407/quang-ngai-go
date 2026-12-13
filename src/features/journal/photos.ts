export function fileIssue(file: File) {
  if (!file.type.startsWith('image/')) return 'Hãy chọn một tệp ảnh.'
  if (file.size > 8 * 1024 ** 2) return 'Ảnh vượt 8 MB. Hãy chọn ảnh nhỏ hơn hoặc bỏ ảnh.'
  return ''
}
export async function compress(file: File): Promise<Blob> {
  const issue = fileIssue(file)
  if (issue) throw new Error(issue)
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.src = url
    try { await img.decode() } catch { throw new Error('Không đọc được ảnh. Hãy thử JPEG hoặc PNG.') }
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Trình duyệt không hỗ trợ nén ảnh.')
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.72))
    if (!blob || blob.size > 400 * 1024) throw new Error('Ảnh sau nén vượt giới hạn hoặc không đọc được. Hãy chọn ảnh khác.')
    return blob
  } finally { URL.revokeObjectURL(url) }
}
async function photoRequest(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<unknown> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('qngo-journal', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('photos')
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error)
  })
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('photos', mode), req = action(tx.objectStore('photos'))
      tx.oncomplete = () => resolve(req.result); tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}
export const putPhoto = (id: string, blob: Blob) => photoRequest('readwrite', s => s.add(blob, id))
export const removePhoto = (id: string) => photoRequest('readwrite', s => s.delete(id))
export const getPhoto = (id: string) => photoRequest('readonly', s => s.get(id))
export const clearPhotos = () => photoRequest('readwrite', s => s.clear())