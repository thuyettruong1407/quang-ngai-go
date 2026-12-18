import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import type { FeaturedPlace } from '../../types/place'

export function PlaceCard({ place }: { place: FeaturedPlace }) {
  const { t } = useLocale()

  const title = place.name?.trim() || 'Đang cập nhật'
  const area = place.area?.trim() || 'Đang cập nhật'
  const [failed, setFailed] = useState(false)
  return <article className="place-card">
    <Link to={`/diem-den/${place.id}`}>
      <div className={`place-image place-image-${place.kind}`}>
        {place.imageUrl && !failed ? <img onError={() => setFailed(true)} width="600" height="400" loading="lazy" src={place.imageUrl} alt="" /> : <span>{title.charAt(0)}</span>}
      </div>
      <div className="place-card-body"><div><h3>{t(title)}</h3>{place.id !== 'ly-son' && <p className="place-area"><MapPin size={13} /> {area}</p>}</div>
        <div className="place-tags">{place.tags.slice(0,2).map(tag => <span key={tag}>{t(tag)}</span>)}</div>
      </div>
    </Link>
  </article>
}