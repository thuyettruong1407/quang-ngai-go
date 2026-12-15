import { useState } from 'react'
import { useLocale } from '../../lib/locale'
import { arrayRemove, arrayUnion, doc, runTransaction, writeBatch } from 'firebase/firestore'
import type { Itinerary } from '../../data/itineraries'
import { db } from '../../lib/firebase'
import { useRows } from '../../lib/cloud'
import { readRaw, writeLocal } from '../../lib/profile'
import { amount, refresh, restore, type Trip, type Notify } from './model'

function read(key: string): unknown {
  try {
    return JSON.parse(readRaw(key) ?? 'null')
  } catch {
    return null
  }
}
type OldDay = { title: string; spent: number }
function migrate(template: Trip, days: unknown) {
  if (
    !Array.isArray(days) ||
    days.length !== template.dayCount ||
    !days.every((d) => typeof d?.title === 'string' && d.title.trim() && amount(d.spent))
  )
    return []
  return [
    refresh({
      ...template,
      days: template.days.map((d, i) => {
        const old: OldDay = days[i]
        const activities = [...d.activities]
        if (old.spent)
          activities.push({
            name: 'Chi phí sổ cũ',
            slot: 'Tối',
            description: 'Tổng thực chi trước đây của ngày',
            location: '',
            done: true,
            estimated: 0,
            spent: old.spent,
          })
        return { ...d, title: old.title, activities }
      }),
    }),
  ]
}
export function useNotebook(
  uid: string | undefined,
  templates: Itinerary[],
  choices: Trip[],
  notify: Notify,
) {
  const { lang } = useLocale()
  const key = `qngo:trip:v2:${uid ?? 'guest'}`
  const { rows, error } = useRows(uid ? `users/${uid}/notebooks` : '')
  const [local, setLocal] = useState(() => restore(read(key)))
  const [deleting, setDeleting] = useState(false)
  const [edited, setEdited] = useState(false),
    [saving, setSaving] = useState(false)
  const cloud = restore(rows.find((r) => r.id === 'current'))
  const trip = !edited && cloud && (!local || cloud.updatedAt > local.updatedAt) ? cloud : local
  const legacy = templates.flatMap((t, i) =>
    migrate(choices[i], uid ? rows.find((r) => r.id === t.id)?.days : read(`qngo:trip:${t.id}`)),
  )
  function change(t: Trip) {
    setEdited(true)
    setLocal(t)
  }
  function choose(t: Trip) {
    const next = refresh(structuredClone(t))
    change(next)
    if (writeLocal(key, next)) notify('Đã chốt lịch trình và lưu bản nháp trên máy.', 'success')
    else notify('Đã chốt nhưng không thể lưu trên máy. Hãy tải tệp dự phòng.', 'warning')
  }
  async function remove() {
    if (!trip || saving || deleting) return
    const target = cloud ? ` và bản lưu “${cloud.name}” trong tài khoản` : ''
    if (
      !window.confirm(
        lang === 'en'
          ? `Delete “${trip.name}” on this device${cloud ? ` and “${cloud.name}” in your account` : ''}? All activities and expenses will be permanently deleted.`
          : `Xóa lịch trình “${trip.name}” trên máy${target}? Toàn bộ hoạt động và chi phí sẽ bị xóa. Không thể hoàn tác.`,
      )
    ) {
      return notify('Đã hủy xóa và giữ nguyên lịch trình.')
    }
    const original = readRaw(key)
    setDeleting(true)
    notify('Đang xóa lịch trình…')
    try {
      if (uid && db) {
        const ref = doc(db, 'users', uid, 'notebooks', 'current')
        const profile = doc(db, 'users', uid)
        const conflict = new Error('changed')
        try {
          await runTransaction(db, async (tx) => {
            const snapshot = await tx.get(ref)
            if (!snapshot.exists()) return
            if (!cloud || snapshot.get('updatedAt') !== cloud.updatedAt) throw conflict
            tx.delete(ref)
            tx.update(profile, { savedItineraries: arrayRemove('current') })
          })
        } catch (error) {
          return error === conflict
            ? notify('Bản lưu đã thay đổi. Hãy kiểm tra lại trước khi xóa.', 'warning')
            : notify('Chưa xóa được lịch trình. Hãy kiểm tra kết nối và thử lại.', 'error')
        }
      }
      try {
        if (localStorage.getItem(key) !== original)
          return notify('Bản trên máy vừa thay đổi nên được giữ lại. Hãy tải lại trang.', 'warning')
        localStorage.removeItem(key)
      } catch {
        return notify('Không xóa được bản trên máy. Hãy kiểm tra quyền lưu trữ.', 'error')
      }
      setEdited(true)
      setLocal(null)
      notify('Đã xóa lịch trình và toàn bộ chi phí.', 'success')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setDeleting(false)
    }
  }
  async function save() {
    if (!trip) return
    const next = restore(refresh(trip))
    if (!next) return notify('Kiểm tra tên chuyến đi, tiêu đề từng ngày và chi phí.', 'warning')
    change(next)
    const saved = writeLocal(key, next)
    if (!uid || !db)
      return saved
        ? notify('Đã lưu thay đổi trên máy.', 'success')
        : notify('Không thể lưu trên máy. Hãy tải bản ngoại tuyến.', 'error')
    setSaving(true)
    notify(saved ? 'Đã lưu trên máy. Đang đồng bộ…' : 'Đang lưu vào tài khoản…')
    let timer: number | undefined
    try {
      const batch = writeBatch(db)
      batch.set(doc(db, 'users', uid, 'notebooks', 'current'), next)
      batch.update(doc(db, 'users', uid), { savedItineraries: arrayUnion('current') })
      await Promise.race([
        batch.commit(),
        new Promise<never>((_, reject) => {
          timer = window.setTimeout(reject, 12000)
        }),
      ])
      if (saved) notify('Đã lưu trên máy và đồng bộ vào tài khoản.', 'success')
      else notify('Đã lưu vào tài khoản nhưng bộ nhớ máy không khả dụng.', 'warning')
    } catch {
      if (saved)
        notify('Đã lưu trên máy. Chưa xác nhận đồng bộ, hãy kiểm tra mạng và thử lại.', 'warning')
      else notify('Chưa lưu được lịch trình. Hãy tải bản ngoại tuyến.', 'error')
    } finally {
      clearTimeout(timer)
      setSaving(false)
    }
  }
  return {
    trip,
    legacy,
    change,
    choose,
    remove,
    deleting,
    save,
    saving,
    error: error ? 'Không đọc được sổ trên đám mây. Bạn vẫn có thể dùng bản trên máy.' : '',
  }
}
