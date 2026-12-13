import { useState } from 'react'
import { Heart } from 'lucide-react'
import { setFavorite, useFavorites, type FavKind } from '../../lib/favorites'

export function FavoriteButton({ kind, id }: { kind: FavKind; id: string }) {
  const saved = useFavorites().some(f => f.kind === kind && f.id === id)
  const [error, setError] = useState(false)
  return <div><button className="button" aria-pressed={saved} onClick={() => setError(!setFavorite(kind, id, !saved))}><Heart size={18} fill={saved ? 'currentColor' : 'none'} />{saved ? 'Đã yêu thích' : 'Thêm vào yêu thích'}</button>{error && <p role="alert">Không lưu được thay đổi trên máy này.</p>}</div>
}