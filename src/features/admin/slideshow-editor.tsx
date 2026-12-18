import { useState } from 'react'
import { upload } from '../../lib/cloud'
import { DEFAULT_SLIDE_SECONDS, slideUrl } from '../../lib/slideshow'
import type { SlideshowImage } from '../../types/destination'

export function SlideshowEditor({ images, enabled, busy, setBusy, change, toggle }: {
  images: SlideshowImage[]
  enabled: boolean
  busy: boolean
  setBusy: (busy: boolean) => void
  change: (update: (images: SlideshowImage[]) => SlideshowImage[]) => void
  toggle: (enabled: boolean) => void
}) {
  const [message, setMessage] = useState('')
  function edit(index: number, patch: Partial<SlideshowImage>) {
    change(current => current.map((image, i) => i === index ? { ...image, ...patch } : image))
  }
  function move(index: number, direction: number) {
    change(current => {
      const next = [...current]
      ;[next[index], next[index + direction]] = [next[index + direction], next[index]]
      return next
    })
  }
  async function uploadImages(files: File[], index?: number) {
    if (!files.length || busy) return
    setBusy(true)
    let completed = 0
    try {
      for (const file of files) {
        setMessage(`Đang tải ảnh ${completed + 1}/${files.length}…`)
        if (!file.type.startsWith('image/')) throw Error('Vui lòng chọn tệp ảnh.')
        const url = await upload(file, 'catalog/places')
        if (index === undefined) change(current => [...current, { url, caption: '', durationSec: DEFAULT_SLIDE_SECONDS }])
        else edit(index, { url })
        completed++
      }
      setMessage(`Đã tải ${completed} ảnh. Chọn “Lưu thay đổi” để lưu địa điểm.`)
    } catch (error) {
      setMessage(`Đã tải ${completed}/${files.length} ảnh. ${error instanceof Error ? error.message : 'Không tải được ảnh.'}`)
    } finally { setBusy(false) }
  }
  return <fieldset className="slideshow-editor" disabled={busy}>
    <legend>Ảnh minh họa & trình chiếu</legend>
    <label className="slideshow-toggle"><input type="checkbox" checked={enabled} onChange={event => toggle(event.target.checked)} />Tự động chuyển ảnh</label>
    <p>Ảnh chạy độc lập với thuyết minh, theo thứ tự bên dưới. Mỗi ảnh có thời lượng riêng từ 2–30 giây.</p>
    {!images.length && <p>Chưa có ảnh trong danh sách. Trang khách sẽ dùng ảnh bìa nếu có.</p>}
    {images.map((image, index) => <fieldset key={index} className="slideshow-editor-item">
      <legend>Ảnh {index + 1}</legend>
      {slideUrl(image.url) && <img key={image.url} className="slideshow-preview" src={slideUrl(image.url)!} alt={`Xem trước ảnh ${index + 1}`} loading="lazy" />}
      <label>URL ảnh {index + 1}<input required value={image.url} maxLength={2048} onChange={event => edit(index, { url: event.target.value })} /></label>
      <label>Thay ảnh {index + 1}<input type="file" accept="image/*" onChange={event => {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ''
        void uploadImages(files, index)
      }} /></label>
      <label>Chú thích ảnh {index + 1}<input value={image.caption} maxLength={500} onChange={event => edit(index, { caption: event.target.value })} /></label>
      <label>Thời lượng ảnh {index + 1} (giây)<input type="number" required min={2} max={30} step="any"
        value={Number.isFinite(image.durationSec) ? image.durationSec : ''}
        onChange={event => edit(index, { durationSec: event.target.valueAsNumber })} /></label>
      <div className="slideshow-editor-actions">
        <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Đưa ảnh ${index + 1} lên`}>Lên</button>
        <button type="button" disabled={index === images.length - 1} onClick={() => move(index, 1)} aria-label={`Đưa ảnh ${index + 1} xuống`}>Xuống</button>
        <button type="button" onClick={() => change(current => current.filter((_, i) => i !== index))}>Xóa ảnh {index + 1}</button>
      </div>
    </fieldset>)}
    <button type="button" onClick={() => change(current => [...current, { url: '', caption: '', durationSec: DEFAULT_SLIDE_SECONDS }])}>+ Thêm ảnh bằng URL</button>
    <label>Tải nhiều ảnh<input type="file" accept="image/*" multiple onChange={event => {
      const files = Array.from(event.target.files ?? [])
      event.target.value = ''
      void uploadImages(files)
    }} /></label>
    <small>Ảnh tối đa 5 MB/tệp, được tải lên ngay khi chọn. Lưu thay đổi để công bố danh sách ảnh.</small>
    <p role="status">{message}</p>
  </fieldset>
}