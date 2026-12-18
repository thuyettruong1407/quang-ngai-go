import { useLocale } from '../../lib/locale'
import { Search, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

export function HomeSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useLocale()

  const input = useRef<HTMLInputElement>(null)
  const location = useLocation()
  useEffect(() => {
    if (location.hash === '#home-search') input.current?.focus()
  }, [location])

  return <div className="home-search-wrap">
    <div role="search" className="home-search">
      <Search size={20} />
      <input name="search" autoComplete="off" ref={input} id="home-search" value={value} onChange={(event) => onChange(event.target.value)}
        placeholder={t("Tìm biển, núi, quán ngon...")} aria-label={t("Tìm kiếm địa điểm và quán ăn")} />
      {value && <button type="button" onClick={() => { onChange(''); input.current?.focus() }} aria-label={t("Xóa tìm kiếm")}><X size={17} /></button>}
    </div>
  </div>
}