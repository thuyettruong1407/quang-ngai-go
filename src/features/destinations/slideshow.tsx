import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import type { Destination, SlideshowImage } from '../../types/destination'
import { slideshowImages } from '../../lib/slideshow'
import { useLocale } from '../../lib/locale'

export function DestinationSlideshow({ place }: { place: Destination }) {
  const images = useMemo(() => slideshowImages(place), [place])
  // Reset only when the gallery changes, never on audio time updates.
  return <Slides key={JSON.stringify([place.id, images, place.slideshowEnabled])}
    images={images} enabled={place.slideshowEnabled !== false} name={place.name} />
}

function Slides({ images, enabled, name }: { images: SlideshowImage[]; enabled: boolean; name: string }) {
  const { lang, t } = useLocale()
  const vi = lang === 'vi'
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState<string[]>([])
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [requested, setRequested] = useState<boolean | null>(null)
  const [visible, setVisible] = useState(() => !document.hidden)
  const [focused, setFocused] = useState(false)
  const usable = images.filter(image => !failed.includes(image.url))
  const position = usable.length ? index % usable.length : 0
  const image = usable[position]
  const playing = requested ?? (enabled && !reduced)
  const running = playing && visible && !focused && usable.length > 1

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => { setReduced(media.matches); setRequested(null) }
    const visibility = () => setVisible(!document.hidden)
    media.addEventListener('change', motion)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      media.removeEventListener('change', motion)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])

  useEffect(() => {
    if (!running || !image) return
    const timer = window.setTimeout(() => setIndex(i => (i + 1) % usable.length), image.durationSec * 1000)
    return () => window.clearTimeout(timer)
  }, [running, image, index, usable.length])

  return <figure className="destination-slideshow" aria-label={vi ? `Ảnh minh họa ${name}` : `Images of ${name}`}
    onFocusCapture={() => setFocused(true)} onBlurCapture={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
    }}>
    <div className="guide-frame" aria-live={running ? 'off' : 'polite'}>
      {image ? <img key={image.url} width="720" height="405" src={image.url} alt={t(image.caption || name)}
        onError={() => setFailed(previous => [...previous, image.url])} /> : <span>{t('Chưa có ảnh')}</span>}
    </div>
    <figcaption>{t(image?.caption || name)} {t('· Tranh minh họa')}</figcaption>
    {usable.length > 1 && <div className="slideshow-controls" role="group" aria-label={vi ? 'Điều khiển ảnh' : 'Image controls'}>
      <button type="button" aria-label={vi ? 'Ảnh trước' : 'Previous image'} onClick={() => setIndex((position + usable.length - 1) % usable.length)}><ChevronLeft size={20} /></button>
      <span aria-live={running ? 'off' : 'polite'}>{position + 1} / {usable.length}</span>
      <button type="button" aria-label={vi ? 'Ảnh sau' : 'Next image'} onClick={() => setIndex((position + 1) % usable.length)}><ChevronRight size={20} /></button>
      <button type="button" onClick={() => { setRequested(!playing); setFocused(false) }}>
        {playing ? <Pause size={17} /> : <Play size={17} />}
        {playing ? (vi ? 'Tạm dừng ảnh' : 'Pause slideshow') : (vi ? 'Tự chạy ảnh' : 'Play slideshow')}
      </button>
    </div>}
  </figure>
}