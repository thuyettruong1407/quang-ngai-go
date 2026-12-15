import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { ArrowUpRight, Candy, CookingPot, Fish, MapPin, Soup, Wheat } from 'lucide-react'
import { Link } from 'react-router-dom'
import { dishKinds, tiers, type Eatery } from '../../data/eateries'
import { ratingLabel, type Review } from '../../lib/food-feedback'

const icons = { don: Soup, com: CookingPot, 'hai-san': Fish, 'dac-san': Candy, 'an-vat': Wheat }
export function EateryCard({ eatery, reviews }: { eatery: Eatery; reviews?: Review[] }) {
  const { t } = useLocale()

  const Icon = icons[eatery.kind]
  const [failed, setFailed] = useState(false)
  return <article className="eatery-card"><Link to={`/an-gi/${eatery.id}`}>
    <div className="eatery-image">{eatery.imageUrl && !failed ? <img onError={() => setFailed(true)} loading="lazy" src={eatery.imageUrl} alt="" /> : <Icon size={42} strokeWidth={1.3} aria-hidden="true" />}
      {eatery.sponsored && <strong>{t("✦ Tài trợ")}</strong>}</div>
    <div className="eatery-info"><div><small className="eatery-kicker">{t(dishKinds[eatery.kind])} · {t(tiers[eatery.priceTier])}</small><h3>{eatery.name}</h3><p className="eatery-area"><MapPin size={13} /> {eatery.area}</p><p className="eatery-dish">{t(eatery.dish)}</p>{reviews && <small className="eatery-score">{ratingLabel(reviews)}</small>}</div><ArrowUpRight size={17} aria-hidden="true" /></div>
  </Link></article>
}