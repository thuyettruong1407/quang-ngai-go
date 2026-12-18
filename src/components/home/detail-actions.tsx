import { useState } from 'react'
import { Share2 } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import { FavoriteButton } from '../../features/profile/favorite-button'
import type { FavKind } from '../../lib/favorites'

export function DetailActions({ kind, id, title }: { kind: FavKind; id: string; title: string }) {
  const { lang } = useLocale()
  const [message, setMessage] = useState('')
  const vi = lang === 'vi'

  async function shareLink() {
    setMessage('')
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ url, title })
      } else {
        await navigator.clipboard.writeText(url)
        setMessage(vi ? 'Đã sao chép liên kết.' : 'Link copied.')
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setMessage(vi ? 'Hãy sao chép liên kết trên thanh địa chỉ.' : 'Copy the link from the address bar.')
    }
  }

  return <div className="detail-actions">
    <FavoriteButton kind={kind} id={id} />
    <button type="button" className="button button-soft" onClick={shareLink}>
      <Share2 size={17} aria-hidden="true" />{vi ? 'Chia sẻ' : 'Share'}
    </button>
    <small role="status">{message}</small>
  </div>
}