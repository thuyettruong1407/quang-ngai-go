import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Volume2, VolumeX, X } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import type { Ad, AdsConfig } from './model'
import './player.css'

type Props = { config: AdsConfig; preview?: boolean }
type Position = 'inline' | 'left' | 'right' | 'preview'
const REOPEN_DELAY_MS = 2 * 60 * 1000

function watchSize(notify: () => void) {
  window.addEventListener('resize', notify)
  return () => window.removeEventListener('resize', notify)
}
function screenSize() { return `${document.documentElement.clientWidth}:${window.innerHeight}:${window.innerWidth}` }
function watchTab(notify: () => void) {
  document.addEventListener('visibilitychange', notify)
  return () => document.removeEventListener('visibilitychange', notify)
}

export function AdPlaylistPlayer({ config, preview }: Props) {
  const [width, height, viewport] = useSyncExternalStore(watchSize, screenSize).split(':').map(Number)
  const inline = config.placement === 'inline'
  // Keep the entire 1160px page column clear, including its padding and scrollbar.
  const space = Math.floor((width - 1160) / 2) - config.offsetX - 4
  if (!preview && !inline && (viewport < 1440 || space < 110 || height - config.topOffset < 300)) return null
  const items = config.items.filter(a => a.active === true).sort((a, b) => a.order - b.order)
  if (!items.length) return null
  const positions: Position[] = inline ? ['inline'] : preview ? ['preview'] :
    config.placement === 'both' ? ['left', 'right'] : [config.placement]
  return <Playlist key={JSON.stringify(config)} config={config} items={items} positions={positions}
    width={preview ? config.width : Math.min(config.width, space)} />
}

type Layout = { positions: Position[]; width: number; config: AdsConfig }

function Playlist({ config, items, ...layout }: Layout & { items: Ad[] }) {
  const [step, setStep] = useState(0)
  const [closing, close] = useState(false)
  const [finished, finish] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const hidden = useSyncExternalStore(watchTab, () => document.hidden)
  const failures = useRef(0)
  const index = step % items.length
  const next = useCallback((failed = false) => {
    failures.current = failed ? failures.current + 1 : 0
    if (failures.current >= items.length || (!config.loop && index === items.length - 1)) close(true)
    else setStep(step + 1)
  }, [config.loop, index, items.length, step])
  useEffect(() => {
    if (!closing) return
    const id = setTimeout(() => finish(true), 240)
    return () => clearTimeout(id)
  }, [closing])

  // A manual close is temporary. Keep the player mounted while hidden so it
  // can come back without forcing the page to reload or changing its layout.
  useEffect(() => {
    if (!finished || !dismissed) return
    const id = setTimeout(() => {
      failures.current = 0
      setStep(0)
      close(false)
      setDismissed(false)
      finish(false)
    }, REOPEN_DELAY_MS)
    return () => clearTimeout(id)
  }, [dismissed, finished])

  const dismiss = useCallback(() => {
    setDismissed(true)
    close(true)
  }, [])
  return <Slide {...layout} config={config} ad={items[index]} cycle={step} next={next}
    hidden={hidden} closing={closing} counter={`${index + 1}/${items.length}`}
    dismiss={dismiss} hasNext={items.length > 1}
    previous={items.length > 1 && (config.loop || index > 0) ? () => setStep(step ? step - 1 : items.length - 1) : undefined} />
}

type SlideProps = Layout & {
  ad: Ad; cycle: number; closing: boolean; hidden: boolean; hasNext: boolean; counter: string
  previous?: () => void
  next: (failed?: boolean) => void; dismiss: () => void
}

function Slide({ ad, config, positions, width, cycle, closing, hidden, previous, next, hasNext, dismiss, counter }: SlideProps) {
  const { lang, t } = useLocale()
  const vi = lang === 'vi'
  const video = ad.mediaType === 'video'
  const full = video && ad.playFullVideo
  // A manual transition can remove the hovered DOM node before pointerleave fires.
  const [hover, setHover] = useState(false)
  const paused = hidden || closing || hover
  const [muted, mute] = useState(true)
  const [failed, fail] = useState(false)
  const [ready, loaded] = useState(false)
  const [progress, update] = useState(0)
  const videos = useRef<(HTMLVideoElement | null)[]>([])
  const remaining = useRef(ad.durationSeconds * 1000)
  const title = (vi ? ad.titleVi : ad.titleEn) || ad.titleVi || ad.titleEn
  const subtitle = (vi ? ad.subtitleVi : ad.subtitleEn) || ad.subtitleVi || ad.subtitleEn
  const badge = (vi ? ad.badgeVi : ad.badgeEn) || ad.badgeVi || ad.badgeEn || t('Tài trợ')

  useEffect(() => {
    remaining.current = ad.durationSeconds * 1000
    let active = true
    queueMicrotask(() => {
      if (!active) return
      fail(false)
      loaded(false)
      update(0)
      mute(true)
    })
    return () => { active = false }
  }, [ad.durationSeconds, ad.id, cycle])

  useEffect(() => {
    if (paused) return
    if (failed || !ready) {
      const id = setTimeout(() => next(true), failed ? 500 : 15000)
      return () => clearTimeout(id)
    }
    if (full) return
    const start = performance.now()
    const id = setTimeout(() => next(), remaining.current)
    return () => {
      clearTimeout(id)
      remaining.current -= performance.now() - start
    }
  }, [paused, full, next, failed, ready])

  useEffect(() => {
    let active = true
    videos.current.forEach((element, i) => {
      if (!element) return
      if (paused) element.pause()
      else void element.play().catch(error => {
        if (active && !i && error.name !== 'AbortError') fail(true)
      })
    })
    return () => { active = false }
  }, [paused])

  const controls = config.showControls
  return positions.map((position, i) => {
    const side = position === 'left' || position === 'right'
    const copy = <>
      {badge !== t('Tài trợ') && <small className="ad-category">{badge}</small>}
      {title && <strong>{title}</strong>}
      {subtitle && <span className="ad-description">{subtitle}</span>}
    </>
    return <aside key={position} aria-label={t('Quảng cáo')} data-position={position}
      className={`ad-card ad-player ${closing ? 'ad-leave' : ''}`}
      style={side ? { width, top: config.topOffset, [position]: config.offsetX } : position === 'preview' ? { width } : undefined}
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(true) }} onPointerLeave={() => setHover(false)}>
      <div className="ad-media" style={side ? { maxHeight: `calc(100dvh - ${config.topOffset}px - 220px)` } : undefined}>
        {video ? <video ref={el => { videos.current[i] = el }} src={ad.mediaUrl} autoPlay={!paused}
          muted={muted || i !== 0} playsInline loop={!full} onError={() => !i && fail(true)}
          onLoadedData={() => !i && loaded(true)} onEnded={() => !i && full && next()}
          onWaiting={() => !i && full && loaded(false)} onPlaying={() => !i && loaded(true)}
          onTimeUpdate={({ currentTarget: v }) => {
            if (!i && full && v.duration) update(v.currentTime / v.duration)
          }} /> : <>
          <div className="ad-bleed" aria-hidden="true" style={{ backgroundImage: `url(${JSON.stringify(ad.mediaUrl)})` }} />
          <img src={ad.mediaUrl} alt="" decoding="async" onLoad={() => !i && loaded(true)} onError={() => !i && fail(true)} />
        </>}
        <small className="ad-badge">{t('Tài trợ')}</small>
        {video && <button className="ad-sound" type="button" aria-label={muted ? (vi ? 'Bật tiếng' : 'Unmute') : (vi ? 'Tắt tiếng' : 'Mute')}
          onClick={() => mute(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</button>}
        <div className="ad-progress" aria-hidden="true"><div style={full ? { transform: `scaleX(${progress})` } : {
          animationDuration: `${ad.durationSeconds}s`, animationPlayState: paused || !ready ? 'paused' : 'running',
        }} className={full ? '' : 'ad-timed'} /></div>
      </div>
      <div className="ad-copy">
        {ad.linkUrl ? <a className="ad-face" href={ad.linkUrl} target={ad.openInNewTab ? '_blank' : '_self'}
          rel="sponsored noopener noreferrer">
          {copy}
          <span className="ad-cta">{vi ? 'Khám phá ngay' : 'Explore'} <ArrowRight aria-hidden="true" /></span>
        </a> : <div className="ad-face">{copy}</div>}
        {controls && <div className="ad-actions">
          {hasNext && <>
            <button type="button" disabled={!previous} aria-label={vi ? 'Quảng cáo trước' : 'Previous ad'} onClick={previous}><ChevronLeft /></button>
            <span className="ad-count">{counter}</span>
            <button type="button" aria-label={vi ? 'Quảng cáo tiếp' : 'Next ad'} onClick={() => next()}><ChevronRight /></button>
          </>}
          <button className="ad-close" type="button" aria-label={t('Đóng')} onClick={dismiss}><X /></button>
        </div>}
      </div>
    </aside>
  })
}