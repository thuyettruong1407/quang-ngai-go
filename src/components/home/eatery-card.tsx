import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { ArrowUpRight, Beef, CookingPot, Fish, Flame, MapPin, Soup, Utensils, Wheat } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Partner } from '../../lib/catalog'
import { dishKinds, tiers } from '../../data/eateries'
import { ratingLabel, type Review } from '../../lib/food-feedback'

const icons = {
  'hai-san': Fish,
  'mon-ca': Fish,
  'mon-ga': Beef,
  'dac-san-dia-phuong': Wheat,
  'bun-pho': Soup,
  lau: CookingPot,
  'do-nuong': Flame,
  'com-xoi': CookingPot,
  fallback: Utensils,
}
export function EateryCard({ eatery, reviews }: { eatery: Partner; reviews?: Review[] }) {
  const { t } = useLocale()

  const Icon = icons[eatery.kind] ?? icons.fallback
  const [failed, setFailed] = useState(false)
  return <article className="eatery-card"><Link to={`/an-gi/${eatery.id}`}>
    <div className="eatery-image">{eatery.imageUrl && !failed ? <img onError={() => setFailed(true)} width="560" height="350" loading="lazy" src={eatery.imageUrl} alt="" /> : <Icon size={42} strokeWidth={1.3} aria-hidden="true" />}
      {eatery.sponsored && <strong>{t("✦ Tài trợ")}</strong>}</div>
    <div className="eatery-info"><div><small className="eatery-kicker">{t(dishKinds[eatery.kind])} · {t(tiers[eatery.priceTier])}</small><h3>{eatery.name}</h3><p className="eatery-area"><MapPin size={13} /> {eatery.area}</p><p className="eatery-dish">{t(eatery.dish)}</p><small className="eatery-score">{reviews ? ratingLabel(reviews) : eatery.webReviewCount && eatery.webRatingAvg != null ? t("{} ★ ({} đánh giá)", eatery.webRatingAvg, eatery.webReviewCount) : t("Chưa có đánh giá cộng đồng")}</small></div><ArrowUpRight size={17} aria-hidden="true" /></div>
  </Link></article>
}