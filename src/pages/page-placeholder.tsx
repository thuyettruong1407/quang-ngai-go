import { useLocale } from '../lib/locale'
import type { LucideIcon } from 'lucide-react'

type Props = { eyebrow: string; title: string; description: string; icon: LucideIcon }

export function PagePlaceholder({ eyebrow, title, description, icon: PageIcon }: Props) {
  const { t } = useLocale()

  return <section className="placeholder-page container"><div className="placeholder-icon"><PageIcon size={34} strokeWidth={1.5} /></div><p className="eyebrow">{eyebrow}</p><h1>{t(title)}</h1><p>{description}</p><span className="coming-soon">{t("Đang được chuẩn bị cho bạn")} <span>✦</span></span></section>
}