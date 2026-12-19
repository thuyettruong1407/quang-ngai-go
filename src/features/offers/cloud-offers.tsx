import { useLocale } from '../../lib/locale'
import { Link } from 'react-router-dom'
import { useRows } from '../../lib/cloud'
import { usePlan } from '../../lib/plan'

export function PremiumBanner() {
  const { t } = useLocale()

  const { rows } = useRows<
      import('firebase/firestore').DocumentData & { id: string }
    >('siteConfig'),
    config = rows.find((r) => r.id === 'premiumBanner'),
    tier = usePlan()
  if (tier === 'premium' || config?.enabled === false) return null
  return (
    <aside
      className="container premium-strip"
      style={{ borderColor: config?.color || '#F59E0B' }}
    >
      <div className="premium-copy">
        {config?.imageUrl && <img width="120" src={config.imageUrl} alt="" />}
        <small>QUẢNG NGÃI GO · PREMIUM</small>
        <h2>{config?.title || t("Đi trọn rừng – biển – đảo, không quảng cáo")}</h2>
        <p>
          {config?.body ||
            t("Lên lịch theo thời tiết, quản lý chi phí và nhận voucher độc quyền.")}
        </p>
      </div>
      <Link className="cloud-action" to="/uu-dai">{t("Nâng cấp Premium →")}</Link>
    </aside>
  )
}
export function Alerts() {
  const { rows } = useRows<
    import('firebase/firestore').DocumentData & { id: string }
  >('alerts', [], 'visible')
  return (
    <>
      {rows.map((r) => (
        <aside className="container wx-alert" key={r.id}>
          <strong>{r.title}</strong>
          <p>{r.body}</p>
        </aside>
      ))}
    </>
  )
}
