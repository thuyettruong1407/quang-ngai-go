import { useState } from 'react'
import { ArrowRight, Settings2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { safeLink } from '../../lib/catalog'
import { useLocale } from '../../lib/locale'

const key = 'qngo:promotion:v1'
const defaults = {
  enabled: true, compact: true, image: '', href: '',
  titleVi: 'Một ngày bên biển Mỹ Khê', titleEn: 'A day at Mỹ Khê Beach',
  bodyVi: 'Đi dạo dưới hàng dương, đón bình minh cùng thuyền chài.',
  bodyEn: 'Walk beneath the casuarinas and watch the fishing boats at sunrise.',
}
type Ad = typeof defaults
const limits = { titleVi: 80, titleEn: 80, bodyVi: 240, bodyEn: 240, image: 2048, href: 2048 }
const fields = Object.keys(limits) as (keyof typeof limits)[]

function valid(ad: Ad) {
  return ad && typeof ad.enabled === 'boolean' && typeof ad.compact === 'boolean' &&
    fields.every(k => typeof ad[k] === 'string' && ad[k].length <= limits[k] &&
      (k === 'image' || k === 'href' ? !ad[k] || !!safeLink(ad[k]) : !!ad[k].trim()))
}
function load(): Ad {
  try {
    const ad = JSON.parse(localStorage.getItem(key) || 'null')
    if (valid(ad)) return ad
  } catch { /* Use defaults when the entry is corrupt or storage is unavailable. */ }
  return defaults
}

function Preview({ ad }: { ad: Ad }) {
  const { lang } = useLocale()
  const vi = lang === 'vi'
  const fallback = `${import.meta.env.BASE_URL}guides/my-khe-0.webp`
  const [failed, setFailed] = useState('')
  const image = safeLink(ad.image)
  const href = safeLink(ad.href)
  const content = <>
    <div className="ad-media">
      <img key={image} src={image && image !== failed ? image : fallback} loading="lazy" referrerPolicy="no-referrer"
        alt="" width="200" height="132" onError={() => setFailed(image || '')} />
      <small className="ad-badge">{vi ? 'Tài trợ' : 'Sponsored'}</small>
    </div>
    <div className="ad-copy">
      <strong>{vi ? ad.titleVi : ad.titleEn}</strong>
      <span className="ad-description">{vi ? ad.bodyVi : ad.bodyEn}</span>
      <span className="ad-cta">{vi ? 'Khám phá ngay' : 'Explore'} <ArrowRight aria-hidden="true" /></span>
    </div>
  </>
  const style = ad.compact ? 'promotion ad-card compact' : 'promotion ad-card'
  return href ? <a className={style} data-position="inline" href={href} target="_blank" rel="sponsored noopener noreferrer">{content}</a>
    : <Link className={style} data-position="inline" to="/diem-den/my-khe">{content}</Link>
}

export function Promotion() {
  const { lang, t } = useLocale()
  const vi = lang === 'vi'
  const [ad, setAd] = useState(load)
  const [draft, setDraft] = useState(ad)
  const [status, setStatus] = useState<'' | 'invalid' | 'local' | 'saved'>('')
  const labels = {
    titleVi: `${t('Tiêu đề')} (VI)`, titleEn: `${t('Tiêu đề')} (EN)`,
    bodyVi: `${t('Nội dung')} (VI)`, bodyEn: `${t('Nội dung')} (EN)`,
    image: vi ? 'URL ảnh (HTTPS)' : 'Image URL (HTTPS)', href: vi ? 'Liên kết (HTTPS)' : 'Link (HTTPS)',
  }
  function save(next: Ad) {
    if (!valid(next)) { setStatus('invalid'); return }
    setAd(next)
    setDraft(next)
    try { localStorage.setItem(key, JSON.stringify(next)); setStatus('saved') }
    catch { setStatus('local') }
  }
  const messages = {
    invalid: vi ? 'Nhập đủ hai ngôn ngữ và chỉ dùng URL HTTPS.' : 'Fill in both languages and use HTTPS URLs only.',
    local: vi ? 'Không lưu được. Chỉ áp dụng đến khi tải lại.' : 'Storage unavailable. Changes last until reload.',
    saved: t('Đã lưu.'),
  }
  return <aside className="container ad-section" aria-label={t('Quảng cáo')}>
    {ad.enabled && <Preview ad={ad} />}
    <details className="cloud-form">
      <summary><Settings2 size={16} />{vi ? 'Tùy chỉnh quảng cáo' : 'Ad settings'}</summary>
      <form onChange={() => setStatus('')} onSubmit={e => { e.preventDefault(); save(draft) }}>
        <p>{vi ? 'Chỉ lưu trên trình duyệt này. Để trống URL để dùng ảnh và liên kết Mỹ Khê.' : 'Saved in this browser only. Leave URLs blank for the Mỹ Khê image and link.'}</p>
        <label><input type="checkbox" checked={draft.enabled} onChange={e => setDraft({...draft, enabled: e.target.checked})} />{vi ? 'Hiện quảng cáo' : 'Show ad'}</label>
        <label><input type="checkbox" checked={draft.compact} onChange={e => setDraft({...draft, compact: e.target.checked})} />{vi ? 'Kiểu thu gọn' : 'Compact layout'}</label>
        {fields.map(k => <label key={k}>{labels[k]}
          <input name={k} type={k === 'image' || k === 'href' ? 'url' : 'text'} maxLength={limits[k]} value={draft[k]} onChange={e => setDraft({...draft, [k]: e.target.value})} />
        </label>)}
        {draft.enabled && valid(draft) && <Preview ad={draft} />}
        <div><button type="submit">{t('Lưu thay đổi')}</button>
          <button type="button" onClick={() => save(defaults)}>{vi ? 'Khôi phục mặc định' : 'Restore defaults'}</button></div>
        <p role="status">{status && messages[status]}</p>
      </form>
    </details>
  </aside>
}