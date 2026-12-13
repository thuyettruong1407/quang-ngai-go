import { useState } from 'react'
import { Download, Plus, Save, Trash2 } from 'lucide-react'
import {
  amount,
  metadata,
  money,
  offline,
  refresh,
  slots,
  type Activity,
  type Day,
  type Notify,
  type Trip,
} from './model'
import { Receipt } from './trip-view'

function ActivityForm({ add, notify }: { add: (a: Activity) => void; notify: Notify }) {
  return (
    <form
      className="grid gap-3 rounded-2xl bg-teal-50 p-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget)
        const field = (k: string) => String(fields.get(k) ?? '').trim()
        const name = field('name'),
          estimated = Number(field('estimated')),
          spent = Number(field('spent'))
        if (!name) return notify('Nhập tên hoạt động, địa điểm hoặc món ăn.', 'warning')
        if (!e.currentTarget.checkValidity() || !amount(estimated) || !amount(spent))
          return notify('Chi phí phải là số nguyên không âm.', 'warning')
        add({
          name,
          slot: field('slot') as Activity['slot'],
          location: field('location') || name,
          description: field('note'),
          estimated,
          spent,
          done: false,
        })
      }}
    >
      <label>
        Khung giờ
        <select name="slot">
          {slots.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Tên hoạt động, địa điểm hoặc món ăn
        <input name="name" maxLength={160} required />
      </label>
      <label>
        Địa điểm
        <input name="location" maxLength={200} />
      </label>
      <label>
        Ghi chú
        <input name="note" maxLength={600} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {['estimated', 'spent'].map((k) => (
          <label key={k}>
            {k === 'spent' ? 'Đã chi' : 'Dự kiến'} (đồng)
            <input name={k} type="number" min="0" step="1" placeholder="0" />
          </label>
        ))}
      </div>
      <button className="button button-primary">Thêm vào ngày này</button>
    </form>
  )
}

type Props = {
  trip: Trip
  change: (trip: Trip) => void
  save: () => void
  saving: boolean
  notify: Notify
}
export function TripNotebook({ trip, change, save, saving, notify }: Props) {
  const [index, select] = useState(0),
    [adding, setAdding] = useState(false)
  const day = trip.days[index]
  function update(patch: Partial<Day>) {
    change(refresh({ ...trip, days: trip.days.map((d, i) => (i === index ? { ...d, ...patch } : d)) }))
  }
  function edit(i: number, patch: Partial<Activity>) {
    update({ activities: day.activities.map((a, j) => (i === j ? { ...a, ...patch } : a)) })
  }
  function download() {
    let url = ''
    try {
      url = URL.createObjectURL(new Blob([offline(trip)], { type: 'text/plain;charset=utf-8' }))
      const link = document.createElement('a')
      link.download = 'lich-trinh-quang-ngai.txt'
      link.href = url
      document.body.append(link)
      try {
        link.click()
      } finally {
        link.remove()
      }
      notify('Đã tạo tệp lịch trình ngoại tuyến.', 'success')
    } catch {
      notify('Không tạo được tệp. Hãy thử lại trên trình duyệt khác.', 'error')
    } finally {
      if (url) setTimeout(() => URL.revokeObjectURL(url), 1500)
    }
  }
  return (
    <div className="trip-editor">
      <p className="my-3">{metadata(trip)}</p>
      <div className="trip-picker flex flex-wrap gap-2" aria-label="Chọn ngày">
        {trip.days.map((d, i) => (
          <button
            key={i}
            aria-pressed={i === index}
            onClick={() => {
              if (i !== index) setAdding(false)
              select(i)
              notify(`Ngày ${i + 1} · ${d.title}`)
            }}
          >
            Ngày {i + 1}
          </button>
        ))}
      </div>
      <div className="trip-columns">
        <section className="trip-day grid gap-3">
          <label>
            Tên chuyến đi
            <input
              maxLength={160}
              value={trip.name}
              onChange={(e) => change(refresh({ ...trip, name: e.target.value }))}
            />
          </label>
          <label>
            Kế hoạch ngày {index + 1}
            <input
              maxLength={160}
              value={day.title}
              onChange={(e) => update({ title: e.target.value })}
            />
          </label>
          <label>
            Ghi chú thời tiết
            <input
              maxLength={600}
              value={day.weather}
              placeholder="Ví dụ: kiểm tra giờ tàu khi gió mạnh"
              onChange={(e) => update({ weather: e.target.value })}
            />
          </label>
          {!day.activities.length ? (
            <p>Ngày này chưa có hoạt động.</p>
          ) : (
            <ol>
              {day.activities.map((a, i) => (
                <li key={i}>
                  <small>{a.slot}</small>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={a.done}
                      aria-label={`Hoàn thành ${a.name}`}
                      onChange={(e) => {
                        edit(i, { done: e.target.checked })
                        notify(e.target.checked ? 'Đã đánh dấu hoàn thành.' : 'Đã bỏ dấu hoàn thành.')
                      }}
                    />
                    <strong className={a.done ? 'line-through' : ''}>{a.name}</strong>
                  </label>
                  {a.name !== a.location && <p>{a.location}</p>}
                  <p>{a.description}</p>
                  <p>Dự kiến {money(a.estimated)}</p>
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="min-w-0 flex-1">
                      Đã chi (đồng)
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={a.spent || ''}
                        onChange={(e) => {
                          const n = Number(e.target.value)
                          if (amount(n) && !e.target.validity.badInput) edit(i, { spent: n })
                          else notify('Nhập số tiền nguyên không âm.', 'warning')
                        }}
                        onBlur={() => notify(`Đã chi ${money(a.spent)} cho ${a.name}`)}
                      />
                    </label>
                    <button
                      className="button text-red-800"
                      aria-label={`Xóa ${a.name}`}
                      onClick={() => {
                        update({ activities: day.activities.filter((_, j) => i !== j) })
                        notify(`Đã xóa ${a.name}.`, 'warning')
                      }}
                    >
                      <Trash2 size={16} /> Xóa
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <button
            className="button"
            aria-expanded={adding}
            onClick={() => {
              setAdding(!adding)
              notify(adding ? 'Đã đóng biểu mẫu.' : `Thêm hoạt động cho ngày ${index + 1}.`)
            }}
          >
            <Plus size={16} />
            {adding ? 'Hủy thêm' : 'Thêm hoạt động'}
          </button>
          {adding && (
            <ActivityForm
              notify={notify}
              add={(a) => {
                update({ activities: [...day.activities, a] })
                setAdding(false)
                notify(`Đã thêm ${a.name} vào ngày ${index + 1}.`, 'success')
              }}
            />
          )}
        </section>
        <div className="grid gap-3">
          <Receipt trip={trip} />
          <button className="button button-primary" disabled={saving} onClick={save}>
            <Save size={16} />
            {saving ? 'Đang đồng bộ…' : 'Lưu thay đổi'}
          </button>
          <button className="button" onClick={download}>
            <Download size={16} /> Tải lịch trình dùng ngoại tuyến (.txt)
          </button>
        </div>
      </div>
    </div>
  )
}
