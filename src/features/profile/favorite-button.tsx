import { useLocale } from '../../lib/locale'
import { useState } from 'react'
import { Heart } from 'lucide-react'
import { setFavorite, useFavorites, type FavKind } from '../../lib/favorites'

export function FavoriteButton({ kind, id }: { kind: FavKind; id: string }) {
  const { t } = useLocale()

  const saved = useFavorites().some(f => f.kind === kind && f.id === id)
  const [error, setError] = useState(false)
  return <div><button className="button button-soft favorite-toggle" aria-pressed={saved} onClick={() => setError(!setFavorite(kind, id, !saved))}><Heart size={18} fill={saved ? 'currentColor' : 'none'} />{saved ? t("Đã yêu thích") : t("Thêm vào yêu thích")}</button>{error && <p role="alert">{t("Không lưu được thay đổi trên máy này.")}</p>}</div>
}