import { useState } from 'react'
import { arrayUnion, doc, writeBatch } from 'firebase/firestore'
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
  const key = `qngo:trip:v2:${uid ?? 'guest'}`
  const { rows, error } = useRows(uid ? `users/${uid}/notebooks` : '')
  const [local, setLocal] = useState(() => restore(read(key)))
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
    save,
    saving,
    error: error ? 'Không đọc được sổ trên đám mây. Bạn vẫn có thể dùng bản trên máy.' : '',
  }
}
