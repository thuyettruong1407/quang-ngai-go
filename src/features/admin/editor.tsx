import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { doc, writeBatch, deleteDoc, updateDoc, serverTimestamp, type DocumentData } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { upload, useRows } from '../../lib/cloud'
import { adminUnits } from '../../data/admin-units'
import { destinations } from '../../data/destinations'
import { partners, safeLink } from '../../lib/catalog'
import { categoryLabels } from '../../data/map-catalog'
import { itineraries } from '../../data/itineraries'
import { vouchers } from '../../data/vouchers'
import { dishKinds } from '../../data/eateries'
import { parseSpecialFestival } from '../../lib/festivals'
import { editableSlideshowImages, validateSlideshow } from '../../lib/slideshow'
import { SlideshowEditor } from './slideshow-editor'
import type { SlideshowImage } from '../../types/destination'

// Keep existing destination data while removing these fields from manual editing.
const hiddenPlaceFields = new Set([
  'ticket',
  'hours',
  'formerNames',
  'blurb',
  'audioUrl',
  'audioUrlEn',
  'transcript',
  'transcriptEn',
  'vi_audio',
  'en_audio',
  'vi_voice',
  'en_voice',
  'gemini_model',
  'content_hash',
  'vi_audio_hash',
  'translation_hash',
  'en_content_hash',
  'en_text_source',
  'narration_status',
  'error_msg',
  'attempt_count',
  'queued_at',
  'processed_at',
  'processing_started_at',
  'cues',
  'slideshowEnabled',
  'slideshowImages',
])

const templates: Record<string, DocumentData> = {
  festivals: { name: '', location: 'Quảng Ngãi', startDate: '', endDate: '' },
  places: {
    ...Object.fromEntries(Object.entries(destinations[0]).filter(([key]) => key !== 'cues' && key !== 'sources')),
    audioUrl: destinations[0].audioUrl ?? '',
    audioUrlEn: destinations[0].audioUrlEn ?? '',
    transcriptEn: '',
    vi_text: destinations[0].transcript ?? '',
    en_text: '',
    formerNames: destinations[0].formerNames ?? [],
    sources: [],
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
  location: 'Địa điểm / phạm vi',
  startDate: 'Ngày bắt đầu (YYYY-MM-DD)',
  endDate: 'Ngày kết thúc (YYYY-MM-DD)',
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
  audioUrlEn: 'File thuyết minh (English)',
  coverUrl: 'Ảnh bìa',
  transcript: 'Bản chữ',
  transcriptEn: 'English Narration',
  vi_text: 'Nội dung thuyết minh tiếng Việt',
  en_text: 'Nội dung thuyết minh tiếng Anh (tùy chọn)',
  formerNames: 'Tên địa danh cũ',
  sources: 'Nguồn tham khảo',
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
  formerNames: '',
  tags: '',
  days: itineraries[0].days[0],
  stops: itineraries[0].days[0].stops[0],
}
function StopPicker({stop,change}:{stop:DocumentData;change:(next:unknown)=>void}){
  const { t } = useLocale()

  const places=useRows('places'),food=useRows('eateries')
  return <select aria-label={t("Chọn điểm dừng")} value={`${stop.route}:${stop.id}`} onChange={e=>{const [route,id]=e.target.value.split(':');change({...stop,id,route})}}>{[...places.rows.map(r=>({key:`diem-den:${r.id}`,name:r.name})),...food.rows.map(r=>({key:`an-gi:${r.id}`,name:r.name}))].map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select>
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
  const { t } = useLocale()

  const [message, status] = useState('')
  const title = labels[k] ?? k
  if (k === 'adminUnitId')
    return (
      <label>
        {t(title)}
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
        {t(title)}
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
        {t(title)}
      </label>
    )
  if (Array.isArray(v))
    if (k === 'sources')
      return (
        <fieldset>
          <legend>{t(title)}</legend>
          {(v as Array<{ kind?: string; label?: string; url?: string; note?: string }>).map((source, i) => (
            <fieldset key={i}>
              <legend>{t("Nguồn {}", String(i + 1))}</legend>
              <label>
                {t("Loại nguồn")}
                <select
                  value={source.kind === 'local' ? 'local' : 'official'}
                  onChange={(e) => change(v.map((item, j) => j === i ? { ...source, kind: e.target.value } : item))}
                >
                  <option value="official">{t("Chính thức")}</option>
                  <option value="local">{t("Địa phương")}</option>
                </select>
              </label>
              <label>
                {t("Tên nguồn")}
                <input
                  value={String(source.label ?? '')}
                  onChange={(e) => change(v.map((item, j) => j === i ? { ...source, label: e.target.value } : item))}
                />
              </label>
              <label>
                {t("Liên kết nguồn (HTTPS, tùy chọn)")}
                <input
                  type="url"
                  value={String(source.url ?? '')}
                  onChange={(e) => change(v.map((item, j) => j === i ? { ...source, url: e.target.value } : item))}
                />
              </label>
              <label>
                {t("Ghi chú nguồn (tùy chọn)")}
                <textarea
                  value={String(source.note ?? '')}
                  onChange={(e) => change(v.map((item, j) => j === i ? { ...source, note: e.target.value } : item))}
                />
              </label>
              <button type="button" onClick={() => change(v.filter((_, j) => j !== i))}>{t("Bỏ nguồn")}</button>
            </fieldset>
          ))}
          <button type="button" onClick={() => change([...v, { kind: 'official', label: '', url: '', note: '' }])}>
            {t("+ Thêm nguồn")}
          </button>
        </fieldset>
      )
    else
    return (
      <fieldset>
        <legend>{t(title)}</legend>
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
              >{t("Bỏ dòng")} {i + 1}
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
          >{t("+ Thêm dòng")}</button>
        )}
      </fieldset>
    )
  if (v && typeof v === 'object')
    return (
      <fieldset>
        <legend>{t(title)}</legend>
        {'route' in v && 'id' in v && <StopPicker stop={v} change={change}/>}
        {Object.entries(v).filter(([key])=>!('route' in v && ['route','id'].includes(key)) && !(table === 'places' && hiddenPlaceFields.has(key))).map(([key, val]) => (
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
    media = ['audioUrl', 'audioUrlEn', 'coverUrl', 'imageUrl'].includes(k)
  return (
    <label>
      {t(title)}
      {['body', 'transcript', 'transcriptEn', 'vi_text', 'en_text', 'blurb', 'activity'].includes(k) ? (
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
          aria-label={t("Tải {}", title)}
          type="file"
          accept={k === 'audioUrl' || k === 'audioUrlEn' ? 'audio/*' : 'image/*'}
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              status('Đang tải…')
              change(await upload(f, `catalog/${table}`, k === 'audioUrl' || k === 'audioUrlEn'))
              status('Đã tải tệp.')
            } catch (e) {
              status((e as Error).message)
            }
          }}
        />
      )}{' '}
      {t(message)}
    </label>
  )
}
export function Editor({ table, initial }: { table: string; initial?:DocumentData }) {
  const { t } = useLocale()

  const { rows, error } = useRows(table),
    [draft, set] = useState<DocumentData | null>(()=>initial?{...templates[table],...initial,
      ...(table === 'places' ? {
        vi_text: initial.vi_text ?? initial.transcript ?? templates.places.vi_text,
        en_text: initial.en_text ?? initial.transcriptEn ?? '',
      } : {}),
      ...(table === 'places' ? { slideshowEnabled: initial.slideshowEnabled !== false, slideshowImages: editableSlideshowImages(initial) } : {})}:null),
    [uploadingSlides, setUploadingSlides] = useState(false),
    [msg, status] = useState('')
  const template = templates[table]
  function open(row?: DocumentData) {
    set(
      structuredClone({
        ...template,
        visible: true,
        ...(table==='vouchers' && !row ? {code:crypto.randomUUID()} : {}),
        ...row,
        ...(table === 'places' ? {
          vi_text: row?.vi_text ?? row?.transcript ?? templates.places.vi_text,
          en_text: row?.en_text ?? row?.transcriptEn ?? '',
        } : {}),
        ...(table === 'places' ? { slideshowEnabled: row?.slideshowEnabled !== false, slideshowImages: row ? editableSlideshowImages(row) : [] } : {}),
        id:
          row?.id ??
          (table === 'siteConfig' ? 'premiumBanner' : crypto.randomUUID()),
      }),
    )
    status('')
  }
  async function save() {
    if (!draft || !db || uploadingSlides) return
    try {
      const d = { ...draft }
      if (table === 'places') {
        d.slideshowImages = validateSlideshow(d.slideshowImages)
        d.slideshowEnabled = d.slideshowEnabled !== false
        d.vi_text = String(d.vi_text ?? d.transcript ?? '').trim()
        d.en_text = String(d.en_text ?? d.transcriptEn ?? '').trim()
        if (!d.vi_text) throw Error('Cần nhập nội dung thuyết minh tiếng Việt.')
        d.sources = (Array.isArray(d.sources) ? d.sources : []).map((source: DocumentData) => ({
          kind: source.kind === 'local' ? 'local' : 'official',
          label: String(source.label ?? '').trim(),
          ...(String(source.url ?? '').trim() ? { url: String(source.url).trim() } : {}),
          ...(String(source.note ?? '').trim() ? { note: String(source.note).trim() } : {}),
        }))
        if (d.sources.some((source: DocumentData) => !source.label))
          throw Error('Mỗi nguồn cần có tên.')
        if (d.sources.some((source: DocumentData) => source.url && !safeLink(source.url)))
          throw Error('Liên kết nguồn phải dùng HTTPS.')
        const saved = rows.find((row) => row.id === d.id)
        const savedVi = String(saved?.vi_text ?? saved?.transcript ?? '').trim()
        const savedEn = String(saved?.en_text ?? saved?.transcriptEn ?? '').trim()
        const viChanged = !saved || d.vi_text !== savedVi
        const enChanged = !saved || d.en_text !== savedEn
        d.transcript = d.vi_text
        d.transcriptEn = d.en_text
        if (viChanged || enChanged) {
          d.narration_status = 'pending'
          d.error_msg = ''
          d.queued_at = serverTimestamp()
          d.en_text_source = enChanged && d.en_text ? 'manual' : 'generated'
        }
      }
      if (table === 'festivals' && !parseSpecialFestival(d))
        throw Error('Cần tên, địa điểm và ngày hợp lệ dạng YYYY-MM-DD; ngày kết thúc phải từ ngày bắt đầu trở đi.')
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
      <button disabled={uploadingSlides} onClick={() => open()}>{t("+ Thêm mới")}</button>
      <p role="status">{t(error || msg)}</p>
      {rows.map((r) => (
        <div className="admin-row" key={r.id}>
          <span>
            {r.name || r.title || r.id} · {r.visible ? t("Hiện") : t("Ẩn")}
            {table === 'places' && r.narration_status ? ` · ${r.narration_status}` : ''}
          </span>
          <button disabled={uploadingSlides} onClick={() => open(r)}>{t("Sửa")}</button>
          {table === 'places' && r.narration_status === 'error' && <button
            disabled={uploadingSlides}
            onClick={async () => {
              try {
                await updateDoc(doc(db!, 'places', r.id), {
                  narration_status: 'pending',
                  error_msg: '',
                  queued_at: serverTimestamp(),
                })
                status('Đã xếp lại thuyết minh.')
              } catch (e) {
                status((e as Error).message)
              }
            }}
          >{t("Chạy lại thuyết minh")}</button>}
          <button
            disabled={uploadingSlides}
            onClick={async () => {
              if (confirm(t("Xóa bản ghi này?")))
                try {
                  await deleteDoc(doc(db!, table, r.id))
                } catch (e) {
                  status((e as Error).message)
                }
            }}
          >{t("Xóa")}</button>
        </div>
      ))}
      {draft && (
        <form className="record-editor"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <h3>{t("Biên tập ·")} {draft.name || draft.title}</h3>
          {Object.entries(draft)
            .filter(([k]) => k !== 'id' && !(table === 'places' && (hiddenPlaceFields.has(k) || (draft.id === 'ly-son' && k === 'area'))))
            .map(([k, v]) => (
              <Field
                key={k}
                k={k}
                v={v}
                table={table}
                change={(val) => set((prev) => ({ ...prev, [k]: val }))}
              />
            ))}
          {table === 'places' && <SlideshowEditor key={draft.id} images={draft.slideshowImages} enabled={draft.slideshowEnabled !== false}
            busy={uploadingSlides} setBusy={setUploadingSlides}
            toggle={enabled => set(previous => previous ? { ...previous, slideshowEnabled: enabled } : null)}
            change={update => set(previous => previous ? { ...previous, slideshowImages: update(previous.slideshowImages as SlideshowImage[]) } : null)} />}
          <div className="record-actions">
            <button type="submit" disabled={uploadingSlides}>{t("Lưu thay đổi")}</button>
            <button type="button" disabled={uploadingSlides} onClick={() => set(null)}>{t("Hủy")}</button>
          </div>
        </form>
      )}
    </section>
  )
}
