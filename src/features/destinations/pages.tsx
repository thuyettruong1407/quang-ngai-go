import { useLocale } from '../../lib/locale'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Clock, Search, Headphones, Ticket } from 'lucide-react'
import { usePlaces } from '../../lib/catalog'
import type { Destination } from '../../types/destination'
import { DestinationSlideshow } from './slideshow'
import { NotFoundPage } from '../../pages/not-found'
import './guide.css'
import { ReportWrongInfo } from '../food/feedback'
import { DetailActions } from '../../components/home/detail-actions'
import { usePlan } from '../../lib/plan'
import { englishScript } from './scripts'
import { Narrator } from './narrator'
import type { Language } from '../../lib/locale'

const categories = {all:'Tất cả',nature:'Thiên nhiên',culture:'Văn hóa',island:'Đảo',urban:'Đô thị'}

function Picture({src,alt,lazy}:{src:string|null;alt:string;lazy?:boolean}) {
  const { t } = useLocale()

  const [broken,setBroken] = useState(false)
  return src && !broken ? <img loading={lazy ? 'lazy' : 'eager'} width="720" height="405" src={src} alt={alt} onError={() => setBroken(true)} /> : <span>{t("Chưa có ảnh")}</span>
}

export function DestinationListPage() {
  const { t } = useLocale()

  const {rows:destinations}=usePlaces()
  const [params,setParams] = useSearchParams()
  const kind = params.get('loai') || 'all'
  const [region, setRegion] = useState('')
  const places = destinations.filter(p => (!region || p.region === region) && (kind==='all' || p.kind===kind))
  return <section className="guide container">
    <header className="guide-heading"><div><p className="eyebrow">QUẢNG NGÃI GO</p><h1>{t("Địa điểm & thuyết minh")}</h1></div>
      <Link to="/#home-search" className="button button-soft"><Search size={18} />{t('Tìm kiếm')}</Link>
    </header>
    <div className="guide-tools">
    <label>{t("Vùng khám phá")} <select value={region} onChange={e => setRegion(e.target.value)}><option value="">{t("Cả tỉnh")}</option><option value="bien-dao">{t("Biển đảo")}</option><option value="dong-bang-do-thi">{t("Đồng bằng – đô thị")}</option><option value="nui-rung">{t("Núi rừng")}</option></select></label>
    <div className="guide-filters" role="group" aria-label={t("Danh mục")}>
      {Object.entries(categories).map(([key,label]) => <button key={key} aria-pressed={kind===key}
        onClick={() => setParams(key==='all'? {} : {loai:key})}>{t(label)}</button>)}
    </div>
    </div>
    {!places.length && <p role="status">{t("Chưa có địa điểm trong danh mục này.")} <Link to="/diem-den">{t("Xem tất cả")}</Link></p>}
    <div className="guide-list">{places.map(p => <Link key={p.id} to={`/diem-den/${p.id}`} state={{kind}}>
      <div className="guide-frame"><Picture lazy src={p.coverUrl} alt={p.name}/></div>
      <h2>{t(p.name)}</h2><p>{p.area} · {t(p.ticket.label)}</p>
    </Link>)}</div>
  </section>
}

function AudioGuide({place}:{place:Destination}) {
  const { t, lang } = useLocale()
  const [view, setView] = useState<Language | 'both'>(lang)
  const [voice, setVoice] = useState(lang)
  const texts = { vi: place.vi_text?.trim() || place.transcript, en: englishScript(place) }
  const audioUrls = { vi: place.vi_audio || place.audioUrl, en: place.en_audio || place.audioUrlEn }
  const order: Language[] = view === 'both' ? [lang, lang === 'vi' ? 'en' : 'vi'] : [view]

  const tier = usePlan()
  const ref = useRef<HTMLAudioElement>(null)
  const [failed,setFailed] = useState(false)
  const [playing, setPlaying] = useState(false), [elapsed,setElapsed] = useState(0), [duration,setDuration] = useState(0)
  useEffect(() => {
    const audio = ref.current
    // Autoplay can be denied on mobile. The play button remains available.
    if (audio) void audio.play().catch(() => {})
    return () => audio?.pause()
  },[place.vi_audio, place.en_audio, place.audioUrl, place.audioUrlEn, voice, tier])
  function sync() {
    if (ref.current) setElapsed(ref.current.currentTime)
  }
  return <section className="guide-listen">
    <DestinationSlideshow place={place} />
    <div className="guide-filters" role="group" aria-label={lang === 'vi' ? 'Thuyết minh' : 'Narration'}>
      {(['vi','en','both'] as const).map(v => <button key={v} aria-pressed={view === v}
        onClick={() => { setView(v); setFailed(false); setPlaying(false); setElapsed(0); setDuration(0); if (v !== 'both') setVoice(v) }}>
        {v === 'vi' ? 'Tiếng Việt' : v === 'en' ? 'English' : lang === 'vi' ? 'Cả hai' : 'Both'}
      </button>)}
    </div>
    {tier !== 'premium' ? <p role="status">{t("Bản nghe là tiện ích Premium. Bạn vẫn có thể đọc bản chữ đầy đủ bên dưới.")}</p> : audioUrls[voice] && !failed ? <div className="guide-player"><audio key={voice} lang={voice === 'vi' ? 'vi-VN' : 'en-US'} crossOrigin="anonymous" preload="metadata" ref={ref} src={audioUrls[voice] ?? undefined}
      aria-label={t("Thuyết minh {}", place.name)} onLoadedMetadata={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} onTimeUpdate={sync} onSeeking={sync} onSeeked={sync} onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)}
      onError={() => setFailed(true)} /><button onClick={() => { const a=ref.current; if (a?.paused) void a.play().catch(() => setFailed(true)); else a?.pause() }}>{playing ? t("Tạm dừng") : t("Phát thuyết minh")}</button><input type="range" aria-label={t("Tua thuyết minh")} min={0} max={duration || 1} disabled={!duration} step="0.1" value={elapsed} onChange={e => { if (ref.current) ref.current.currentTime=Number(e.target.value) }} /><small>{Math.floor(elapsed)} / {Math.ceil(duration)} {t("giây")}</small></div> : texts[voice] && <Narrator key={voice} text={texts[voice]} language={voice} />}
    {tier === 'premium' && audioUrls[voice] && !failed && <label>{t("Tốc độ đọc")} <select defaultValue="1" onChange={e => { if (ref.current) ref.current.playbackRate = Number(e.target.value) }}>{[0.75,1,1.25,1.5,2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}</select></label>}
    <div className="scripts">{order.map(code => <section key={code}>
      <h2 lang={code}><Headphones size={20}/>{code === 'vi' ? 'Thuyết minh Tiếng Việt' : 'English Narration'}</h2>
      {view === 'both' && tier === 'premium' && texts[code] && <button aria-pressed={voice === code} onClick={() => setVoice(code)}>{code === 'vi' ? 'Chọn giọng Việt' : 'Select English voice'}</button>}
      {texts[code] ? <p lang={code} className="guide-text">{texts[code]}</p> : <p role="status">{lang === 'vi' ? 'Chưa có bản chữ cho ngôn ngữ này.' : 'No transcript in this language yet.'}</p>}
    </section>)}</div>
    {place.sources?.length ? <section className="guide-sources" aria-labelledby="guide-sources-title">
      <h2 id="guide-sources-title">{t("Nguồn tham khảo")}</h2>
      <ul>
        {place.sources.map((source, index) => <li key={`${source.label}-${index}`}>
          <strong>{source.kind === 'local' ? t("Địa phương") : t("Chính thức")}: </strong>
          {source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a> : source.label}
          {source.note && <small> · {source.note}</small>}
        </li>)}
      </ul>
    </section> : null}
  </section>
}

export function DestinationDetailPage() {
  const { t, lang } = useLocale()

  const {rows:destinations,loading,error}=usePlaces()
  const {id} = useParams()
  const place = destinations.find(p => p.id===id)
  useEffect(() => {
    window.scrollTo({top:0,behavior:'instant'})
  },[id])
  if(loading||error)return <p role="status">{error||t("Đang tải…")}</p>
  if (!place) return <NotFoundPage/>
  return <article className="guide container">
    <Link to="/diem-den"><ArrowLeft size={18}/> {t("Tất cả địa điểm")}</Link>
    <header className="guide-heading">
      <div><p className="guide-location"><MapPin size={17}/>{place.area}{t(", tỉnh Quảng Ngãi")}</p><h1>{t(place.name)}</h1></div>
      <DetailActions key={place.id} kind="place" id={place.id} title={t(place.name)} />
      <Link className="button button-soft" to={`/ban-do?place=${encodeURIComponent(place.id)}`}>{t('Chỉ đường')}</Link>
    </header>
    <div className="guide-meta"><span><Ticket size={18}/> {t("Giá vé:")} {t(place.ticket.label)}</span>
      <span><Clock size={18}/> {t("Giờ mở cửa:")} {t(place.hours.label)}</span></div>
    <small>{t("Giá vé và giờ mở cửa là dữ liệu mẫu, chưa xác minh.")}</small>
    <AudioGuide key={`${place.id}-${lang}`} place={place}/>
    <ReportWrongInfo key={place.id} id={place.id} />
  </article>
}