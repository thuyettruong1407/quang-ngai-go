import { useLocale } from '../lib/locale'
import { Home, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

export function NotFoundPage() {
  const { t } = useLocale()

  return <section className="not-found-page container"><span className="not-found-number">404</span><div className="not-found-pin"><MapPin size={30} strokeWidth={1.5} /></div><h1>{t("Hình như mình đi lạc rồi.")}</h1><p>{t("Trang này không có trong hành trình. Mình quay về Quảng Ngãi GO nhé?")}</p><Link className="button button-primary" to="/"><Home size={17} /> {t("Về trang chủ")}</Link></section>
}