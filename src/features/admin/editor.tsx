import { useState } from 'react'
import { doc, writeBatch, deleteDoc, type DocumentData } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { upload, useRows } from '../../lib/cloud'
import { adminUnits } from '../../data/admin-units'
import { destinations } from '../../data/destinations'
import { partners, safeLink } from '../../lib/catalog'
import { categoryLabels } from '../../data/map-catalog'
import { itineraries } from '../../data/itineraries'
import { vouchers } from '../../data/vouchers'
import { dishKinds } from '../../data/eateries'

const templates: Record<string, DocumentData> = {
  places: {
    ...destinations[0],
    audioUrl: destinations[0].audioUrl ?? '',
    formerNames: destinations[0].formerNames ?? [],
  },
  eateries: {
    ...partners[0],
    googleRating: null,
    googleReviewCount: null,
    googleMapsUrl: '',
    affiliate: '',
  },
  itineraries: itineraries[0],
  vouchers: { ...vouchers[0], code:'', quantity: 10, discount: '' },
  alerts: { title: 'Khuyến nghị vùng', body: '', region: 'bien-dao' },
  siteConfig: {
    id: 'premiumBanner',
    title: 'Đi như người Quảng',
    body: '',
    color: '#FACC15',
    enabled: true,
    imageUrl: '',
  },
}
const labels: Record<string, string> = {
  name: 'Tên',
  visible: 'Công khai',
  adminUnitId: 'Địa chỉ hành chính',
  region: 'Vùng',
  coordinates: 'Vĩ độ / kinh độ',
  sponsored: 'Tài trợ',
  category: 'Danh mục',
  hours: 'Giờ mở cửa',
  menu: 'Thực đơn',
  priceVnd: 'Giá (đồng)',
  dish: 'Món nổi bật',
  imageUrl: 'Ảnh',
  audioUrl: 'File thuyết minh',
  coverUrl: 'Ảnh bìa',
  atSec: 'Mốc (giây)',
  cues: 'Ảnh theo đoạn',
  sources: 'Nguồn thông tin',
  transcript: 'Bản chữ',
  formerNames: 'Tên địa danh cũ',
  mountainPass: 'Đường đèo',
  title: 'Tiêu đề',
  body: 'Nội dung',
  quantity: 'Số lượng',
  expires: 'Hạn dùng',
  discount: 'Mức giảm',
  area: 'Khu vực',
  enabled: 'Bật banner',
  days: 'Ngày',
  stops: 'Điểm dừng',
  costs: 'Chi phí',
  premium: 'Độc quyền Premium',
}
const examples: Record<string, unknown> = {
  menu: { id: 'mon', name: '', priceVnd: 0 },
  cues: { atSec: 0, caption: '', imageUrl: '' },
  sources: { kind: 'official', label: '', url: '', note: '' },
  formerNames: '',
  tags: '',
  days: itineraries[0].days[0],
  stops: itineraries[0].days[0].stops[0],
}
function StopPicker({stop,change}:{stop:DocumentData;change:(next:unknown)=>void}){
  const places=useRows('places'),food=useRows('eateries')
  return <select aria-label="Chọn điểm dừng" value={`${stop.route}:${stop.id}`} onChange={e=>{const [route,id]=e.target.value.split(':');change({...stop,id,route})}}>{[...places.rows.map(r=>({key:`diem-den:${r.id}`,name:r.name})),...food.rows.map(r=>({key:`an-gi:${r.id}`,name:r.name}))].map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select>
}
function Field({
  k,
  v,
  change,
  table,
}: {
  k: string
  v: unknown
  change: (v: unknown) => void
  table: string
}) {
  const [message, status] = useState('')
  const title = labels[k] ?? k
  if (k === 'adminUnitId')
    return (
      <label>
        {title}
        <select value={String(v)} onChange={(e) => change(e.target.value)}>
          {adminUnits.map((u) => (
            <option key={u.code} value={u.code}>
              {u.name}
            </option>
          ))}
        </select>
      </label>
    )
  const choices =
    k === 'region'
      ? ['bien-dao', 'dong-bang-do-thi', 'nui-rung']
      : k === 'category'
        ? Object.keys(categoryLabels)
        : k === 'kind' && table === 'eateries'
          ? Object.keys(dishKinds)
          : null
  if (choices)
    return (
      <label>
        {title}
        <select value={String(v)} onChange={(e) => change(e.target.value)}>
          {choices.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    )
  if (typeof v === 'boolean')
    return (
      <label>
        <input
          type="checkbox"
          checked={v}
          onChange={(e) => change(e.target.checked)}
        />{' '}
        {title}
      </label>
    )
  if (Array.isArray(v))
    return (
      <fieldset>
        <legend>{title}</legend>
        {v.map((item, i) => (
          <div key={i}>
            <Field
              k={k === 'coordinates' ? ['lat', 'lng'][i] : String(i + 1)}
              v={item}
              table={table}
              change={(next) => change(v.map((x, j) => (j === i ? next : x)))}
            />
            {k !== 'coordinates' && k !== 'budget' && (
              <button
                type="button"
                onClick={() => change(v.filter((_, j) => j !== i))}
              >
                Bỏ dòng {i + 1}
              </button>
            )}
          </div>
        ))}
        {k !== 'coordinates' && k !== 'budget' && (
          <button
            type="button"
            onClick={() =>
              change([...v, structuredClone(examples[k] ?? v[0] ?? '')])
            }
          >
            + Thêm dòng
          </button>
        )}
      </fieldset>
    )
  if (v && typeof v === 'object')
    return (
      <fieldset>
        <legend>{title}</legend>
        {'route' in v && 'id' in v && <StopPicker stop={v} change={change}/>}
        {Object.entries(v).filter(([key])=>!('route' in v && ['route','id'].includes(key))).map(([key, val]) => (
          <Field
            key={key}
            k={key}
            v={val}
            table={table}
            change={(next) => change({ ...v, [key]: next })}
          />
        ))}
      </fieldset>
    )
  const numeric =
      typeof v === 'number' ||
      ['googleRating', 'googleReviewCount', 'priceVnd'].includes(k),
    media = ['audioUrl', 'coverUrl', 'imageUrl'].includes(k)
  return (
    <label>
      {title}
      {['body', 'transcript', 'blurb', 'activity'].includes(k) ? (
        <textarea
          value={String(v ?? '')}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <input
          type={
            numeric
              ? 'number'
              : k === 'color'
                ? 'color'
                : k === 'expires'
                  ? 'date'
                  : 'text'
          }
          step="any"
          value={String(v ?? '')}
          onChange={(e) =>
            change(
              numeric
                ? e.target.value === ''
                  ? null
                  : Number(e.target.value)
                : e.target.value,
            )
          }
        />
      )}{' '}
      {media && (
        <input
          aria-label={`Tải ${title}`}
          type="file"
          accept={k === 'audioUrl' ? 'audio/*' : 'image/*'}
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              status('Đang tải…')
              change(await upload(f, `catalog/${table}`, k === 'audioUrl'))
              status('Đã tải tệp.')
            } catch (e) {
              status((e as Error).message)
            }
          }}
        />
      )}{' '}
      {message}
    </label>
  )
}
export function Editor({ table, initial }: { table: string; initial?:DocumentData }) {
  const { rows, error } = useRows(table),
    [draft, set] = useState<DocumentData | null>(()=>initial?{...templates[table],...initial}:null),
    [msg, status] = useState('')
  const template = templates[table]
  function open(row?: DocumentData) {
    set(
      structuredClone({
        ...template,
        visible: true,
        ...(table==='vouchers' && !row ? {code:crypto.randomUUID()} : {}),
        ...row,
        id:
          row?.id ??
          (table === 'siteConfig' ? 'premiumBanner' : crypto.randomUUID()),
      }),
    )
    status('')
  }
  async function save() {
    if (!draft || !db) return
    try {
      const d = { ...draft }
      if (d.adminUnitId)
        d.area = adminUnits.find((u) => String(u.code) === d.adminUnitId)?.name
      if (
        d.coordinates &&
        (!Array.isArray(d.coordinates) ||
          d.coordinates.length !== 2 ||
          !d.coordinates.every(Number.isFinite) ||
          Math.abs(d.coordinates[0]) > 90 ||
          Math.abs(d.coordinates[1]) > 180)
      )
        throw Error('GPS không hợp lệ.')
      if (d.googleRating != null && (d.googleRating < 1 || d.googleRating > 5))
        throw Error('Điểm Google phải từ 1 đến 5.')
      if (
        d.googleReviewCount != null &&
        (!Number.isInteger(d.googleReviewCount) || d.googleReviewCount < 0)
      )
        throw Error('Số đánh giá không hợp lệ.')
      for (const k of ['googleMapsUrl', 'affiliate'])
        if (d[k] && !safeLink(d[k])) throw Error('Liên kết phải dùng HTTPS.')
      if (
        table === 'itineraries' &&
        (!d.days.length ||
          d.days.some((day: { stops: unknown[] }) => !day.stops.length))
      )
        throw Error('Mỗi ngày cần có điểm dừng.')
      if (
        table === 'vouchers' &&
        (!Number.isInteger(d.quantity) || d.quantity < 0 || !d.expires)
      )
        throw Error('Kiểm tra số lượng và hạn dùng.')
      if (table === 'places')
        d.cues.sort(
          (a: { atSec: number }, b: { atSec: number }) => a.atSec - b.atSec,
        )
      if (!(d.name || d.title)?.trim()) throw Error('Cần tên hoặc tiêu đề.')
      const batch=writeBatch(db)
      if (table === 'vouchers') {
        if(d.code)batch.set(doc(db, 'voucherCodes', d.id), {code:d.code})
        delete d.code
      }
      batch.set(doc(db, table, d.id), d);await batch.commit()
      set(null)
      status('Đã lưu.')
    } catch (e) {
      status((e as Error).message)
    }
  }
  return (
    <section className="cloud-form">
      <button onClick={() => open()}>+ Thêm mới</button>
      <p role="status">{error || msg}</p>
      {rows.map((r) => (
        <div className="admin-row" key={r.id}>
          <span>
            {r.name || r.title || r.id} · {r.visible ? 'Hiện' : 'Ẩn'}
          </span>
          <button onClick={() => open(r)}>Sửa</button>
          <button
            onClick={async () => {
              if (confirm('Xóa bản ghi này?'))
                try {
                  await deleteDoc(doc(db!, table, r.id))
                } catch (e) {
                  status((e as Error).message)
                }
            }}
          >
            Xóa
          </button>
        </div>
      ))}
      {draft && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <h3>Biên tập · {draft.name || draft.title}</h3>
          {Object.entries(draft)
            .filter(([k]) => k !== 'id')
            .map(([k, v]) => (
              <Field
                key={k}
                k={k}
                v={v}
                table={table}
                change={(val) => set((prev) => ({ ...prev, [k]: val }))}
              />
            ))}
          <button>Lưu thay đổi</button>
          <button type="button" onClick={() => set(null)}>
            Hủy
          </button>
        </form>
      )}
    </section>
  )
}
