import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Film, Image, ListVideo, Play, Plus, Save, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import { upload } from '../../lib/cloud'
import { AdPlaylistPlayer } from './AdPlaylistPlayer'
import { defaults, limits, maxItems, newAd, ordered, parseConfig, validAd, type Ad, type AdsConfig } from './model'
import { saveAds, useAds } from './store'
import './admin.css'

type Status = 'invalid' | 'saving' | 'saved' | 'pending' | 'local' | 'error' | 'upload' | 'uploadError'

export function AdsAdmin() {
  const { lang, t } = useLocale()
  const vi = lang === 'vi'
  const { config, source } = useAds()
  const [draft, setDraft] = useState<AdsConfig>()
  const data = draft ?? config ?? defaults
  const [editing, edit] = useState('')
  const [run, setRun] = useState(0)
  const [status, report] = useState<Status>()
  const synced = status === 'pending' && source === 'server' && JSON.stringify(config) === JSON.stringify(draft)
  const busy = status === 'saving' || status === 'upload'
  const messages = {
    invalid: vi ? 'Kiểm tra URL HTTPS, thời gian và kích thước của các mục.' : 'Check HTTPS URLs, timing and dimensions.',
    saving: vi ? 'Đang lưu…' : 'Saving…',
    saved: vi ? 'Đã lưu trên Firestore.' : 'Saved to Firestore.',
    pending: vi ? 'Chưa có xác nhận từ Firestore. Kiểm tra lại khi có mạng.' : 'Awaiting Firestore confirmation. Check again when online.',
    local: vi ? 'Chỉ lưu trên thiết bị này.' : 'Saved only on this device.',
    error: vi ? 'Không lưu được. Kiểm tra kết nối và quyền quản trị.' : 'Save failed. Check your connection and admin access.',
    upload: vi ? 'Đang tải lên Cloudinary…' : 'Uploading to Cloudinary…',
    uploadError: vi ? 'Tải lên thất bại. Kiểm tra tệp, mạng và preset Cloudinary.' : 'Upload failed. Check file, connection and Cloudinary preset.',
  }
  const sizes = { width: vi ? 'Độ rộng' : 'Width', topOffset: vi ? 'Lề trên' : 'Top offset', offsetX: vi ? 'Lề ngoài' : 'Outer margin' }
  const placements = { both: vi ? 'Hai bên lề' : 'Both sides', left: vi ? 'Chỉ bên trái' : 'Left only', right: vi ? 'Chỉ bên phải' : 'Right only', inline: vi ? 'Banner trong trang' : 'Inline banner' }
  function change(patch: Partial<AdsConfig>) {
    setDraft({ ...data, ...patch })
    report(undefined)
    setRun(0)
  }
  function move(index: number, by: number) {
    const items = data.items.slice()
    items.splice(index + by, 0, ...items.splice(index, 1))
    change({ items: ordered(items) })
  }
  function validate() {
    if (parseConfig(data)) return true
    edit(data.items.find(a => !validAd(a))?.id ?? '')
    report('invalid')
    return false
  }
  async function save() {
    if (!validate()) return
    report('saving')
    try {
      const result = await saveAds(data)
      report(result)
      if (result === 'saved') setDraft(undefined)
    } catch { report('error') }
  }
  const active = data.items.filter(a => a.active).length
  if (source === 'loading' && !config) return <p role="status">{t('Đang tải')}</p>
  return <div className="ads-admin">
    {source !== 'server' && <p role="status">{vi ? 'Đang dùng dữ liệu trên thiết bị. Chưa xác nhận được bản trên máy chủ.' : 'Using device data. Server version not confirmed.'}</p>}
    <fieldset disabled={busy} className="ads-options">
      <h3><SlidersHorizontal />{vi ? 'Cài đặt hiển thị' : 'Display settings'}</h3>
      <div className="ads-line">
        {(['enabled', 'loop', 'showControls'] as const).map((key, i) => <label key={key}>
          <input type="checkbox" role="switch" checked={data[key]} onChange={e => change({ [key]: e.target.checked })} />
          {(vi ? ['Bật quảng cáo', 'Lặp lại', 'Cho chuyển và đóng'] : ['Enable ads', 'Loop', 'Allow navigation and close'])[i]}
        </label>)}
      </div>
      <div className="ads-grid">
        <label>{vi ? 'Vị trí' : 'Placement'}<select value={data.placement} onChange={e => change({ placement: e.target.value as AdsConfig['placement'] })}>
          {Object.entries(placements).map(([k, value]) => <option key={k} value={k}>{value}</option>)}
        </select></label>
        {(Object.keys(sizes) as (keyof typeof sizes)[]).map(k => <label key={k}>{sizes[k]} (px)
          <input type="number" min={limits[k][0]} max={limits[k][1]} disabled={data.placement === 'inline'}
            value={Number.isNaN(data[k]) ? '' : data[k]} onChange={e => change({ [k]: e.target.valueAsNumber })} />
        </label>)}
      </div>
      <p>{vi ? 'Khung lề tự thu gọn từ 1440 px. Chọn banner để hiển thị cả trên điện thoại.' : 'Side ads fit available space from 1440 px. Choose inline for mobile too.'}</p>
    </fieldset>
    <div className="ads-line justify-between">
      <h3><ListVideo />Playlist · {active}/{data.items.length}</h3>
      <button type="button" disabled={busy || data.items.length >= maxItems} onClick={() => {
        const ad = newAd(data.items.length + 1)
        change({ items: [...data.items, ad] })
        edit(ad.id)
      }}><Plus />{vi ? 'Thêm quảng cáo' : 'Add ad'}</button>
    </div>
    {!data.items.length && <p className="ads-empty">{vi ? 'Chưa có quảng cáo. Thêm ảnh hoặc video đầu tiên để chạy thử.' : 'No ads yet. Add an image or video to start a preview.'}</p>}
    {data.items.map((ad, index) => {
      function update(fields: Partial<Ad>) {
        change({ items: data.items.map(a => a.id === ad.id ? { ...a, ...fields } : a) })
      }
      const open = editing === ad.id
      const video = ad.mediaType === 'video'
      const title = (vi ? ad.titleVi : ad.titleEn) || ad.titleVi || ad.titleEn || (video ? 'Video' : vi ? 'Hình ảnh' : 'Image')
      return <fieldset key={ad.id} className="ads-item" disabled={busy}>
        <div className="ads-line">
          <button type="button" className="ads-summary" aria-expanded={open} onClick={() => edit(open ? '' : ad.id)}>
            <b>{ad.order}</b>{video ? <Film /> : <Image />}<span>{title}</span>
            <small>{video && ad.playFullVideo ? (vi ? 'Phát hết' : 'Full') : `${ad.durationSeconds || 0}s`}</small><ChevronDown />
          </button>
          <div className="ads-line ads-tools">
            <input type="checkbox" role="switch" aria-label={`${vi ? 'Hoạt động' : 'Active'} · ${ad.order}`} checked={ad.active} onChange={e => update({ active: e.target.checked })} />
            <button type="button" aria-label={vi ? 'Lên' : 'Move up'} disabled={!index} onClick={() => move(index, -1)}><ArrowUp /></button>
            <button type="button" aria-label={vi ? 'Xuống' : 'Move down'} disabled={index === data.items.length - 1} onClick={() => move(index, 1)}><ArrowDown /></button>
            <button type="button" aria-label={t('Xóa')} onClick={() => {
              if (confirm(vi ? 'Xóa quảng cáo này?' : 'Delete this ad?')) change({ items: ordered(data.items.filter(a => a.id !== ad.id)) })
            }}><Trash2 /></button>
          </div>
        </div>
        {open && <AdFields ad={ad} update={update} report={report} />}
      </fieldset>
    })}
    <div className="ads-preview">
      <div className="ads-line justify-between"><h3>{vi ? 'Xem trước' : 'Live preview'}</h3>
        <button type="button" disabled={!active || busy} onClick={() => { if (validate()) setRun(run + 1) }}><Play />{vi ? 'Chạy thử Playlist' : 'Preview playlist'}</button>
      </div>
      {!!run && <AdPlaylistPlayer key={run} config={data} preview />}
    </div>
    <div className="ads-line justify-between">
      <p role={status === 'invalid' || status === 'error' || status === 'uploadError' ? 'alert' : 'status'}>{status && messages[synced ? 'saved' : status]}</p>
      <button type="button" className="ads-save" disabled={busy} onClick={save}><Save />{t('Lưu thay đổi')}</button>
    </div>
  </div>
}

function AdFields({ ad, update, report }: { ad: Ad; update: (patch: Partial<Ad>) => void; report: (status: Status) => void }) {
  const { lang, t } = useLocale()
  const vi = lang === 'vi'
  const video = ad.mediaType === 'video'
  const fields = { title: t('Tiêu đề'), subtitle: vi ? 'Mô tả ngắn' : 'Subtitle', badge: vi ? 'Nhãn' : 'Badge' }
  return <div className="ads-fields">
    <div className="ads-grid">
      <label>{vi ? 'Loại nội dung' : 'Media type'}<select value={ad.mediaType} onChange={e => update({ mediaType: e.target.value as Ad['mediaType'], mediaUrl: '', playFullVideo: false })}>
        <option value="image">{vi ? 'Hình ảnh' : 'Image'}</option><option value="video">Video</option>
      </select></label>
      <label>{vi ? 'Thời gian (giây)' : 'Duration (seconds)'}<input type="number" min={1} max={86400} disabled={video && ad.playFullVideo}
        value={Number.isNaN(ad.durationSeconds) ? '' : ad.durationSeconds} onChange={e => update({ durationSeconds: e.target.valueAsNumber })} /></label>
      {video && <label><input type="checkbox" checked={ad.playFullVideo} onChange={e => update({ playFullVideo: e.target.checked, durationSeconds: ad.durationSeconds || 5 })} />{vi ? 'Chạy hết thời lượng video' : 'Play full video'}</label>}
    </div>
    <div className="ads-grid">
      <label>{video ? 'Video URL' : vi ? 'URL ảnh' : 'Image URL'} (HTTPS)<input type="url" maxLength={2048} placeholder="https://" value={ad.mediaUrl} onChange={e => update({ mediaUrl: e.target.value.trim() })} /></label>
      <label>Cloudinary · {video ? 'MP4/WebM ≤ 50 MB' : 'JPEG/PNG/WebP ≤ 5 MB'}
        <input type="file" accept={video ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'} onChange={async e => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          report('upload')
          try { update({ mediaUrl: await upload(file, 'ads', video ? 'video' : false) }) }
          catch { report('uploadError') }
        }} />
      </label>
    </div>
    <div className="ads-grid">
      <label>{vi ? 'Link đích (không bắt buộc)' : 'Target URL (optional)'}<input type="url" maxLength={2048} placeholder="https://" value={ad.linkUrl} onChange={e => update({ linkUrl: e.target.value.trim() })} /></label>
      <label><input type="checkbox" checked={ad.openInNewTab} onChange={e => update({ openInNewTab: e.target.checked })} />{vi ? 'Mở tab mới' : 'Open in new tab'}</label>
    </div>
    <div className="ads-grid">
      {(['Vi', 'En'] as const).map(code => <div key={code} className="ads-language">
        {(Object.keys(fields) as (keyof typeof fields)[]).map(field => {
          const k = `${field}${code}` as const
          return <label key={k}>{fields[field]} ({code.toUpperCase()})<input maxLength={field === 'badge' ? 32 : field === 'title' ? 80 : 240} value={ad[k]} onChange={e => update({ [k]: e.target.value })} /></label>
        })}
      </div>)}
    </div>
  </div>
}