import { useLocale } from '../../lib/locale'
import { ArrowUpRight } from 'lucide-react'
import { useRef } from 'react'

type Props = { name: string; area: string; detail: string }

export function CardDetails({ name, area, detail }: Props) {
  const { t } = useLocale()

  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button className="round-arrow" aria-label={`Xem ${name}`} aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}>
      <ArrowUpRight size={18} strokeWidth={1.5} />
    </button>
    <dialog className="card-details" ref={dialog} aria-label={name}>
      <div className="eyebrow">{area}</div>
      <h2>{name}</h2>
      <div>{detail || t("Đang cập nhật")}</div>
      <form method="dialog"><button className="button button-soft">{t("Đóng")}</button></form>
    </dialog>
  </>
}