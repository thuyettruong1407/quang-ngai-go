import { useSession } from '../lib/session'
import { useLocale } from '../lib/locale'
import { installApp, usePwa } from '../lib/pwa'
import { Journal } from '../features/journal/journal'
import { Link } from 'react-router-dom'
import { planLabels, usePlan } from '../lib/plan'
import { useState } from 'react'
import { AboutTeam, FavoriteList, PrivacyNote, ProfileName } from '../features/profile/sections'
import { VoucherShelf } from '../features/offers/pages'

export function MePage() {
  const { t } = useLocale()

  const pwa = usePwa()
  const tier = usePlan()
  const until = useSession().profile?.premiumExpireAt
  const [revision, refresh] = useState(0)
  return <section className="container food-page passport"><header className="food-heading profile-heading"><div><ProfileName key={revision} /></div><Link className="food-link" to="/uu-dai">{t("Gói")} {t(planLabels[tier])} {t("· Ưu đãi & Premium →")}</Link></header>
    {tier === 'premium' && until && <p>Premium đến {until.toDate().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</p>}
    <nav className="passport-nav" aria-label={t('Tôi')}>
      <a href="#journal">{t('Nhật ký chuyến đi')}</a>
      <a href="#favorites">{t('Danh sách yêu thích')}</a>
      <a href="#vouchers">{t('Kho voucher')}</a>
    </nav>
    <div className="passport-sections">
    <section id="vouchers" className="food-panel offers profile-vouchers"><VoucherShelf tier={tier} /></section>
    <div id="favorites"><FavoriteList /></div></div>
    <h2 id="journal" className="food-count">{t("Nhật ký chuyến đi")}</h2><Journal key={revision} />
    <div className="passport-settings"><section className="food-panel"><h2>{t("Thêm ra màn hình chính")}</h2>{pwa.installed ? <p>{t("Ứng dụng đang ở chế độ đã cài.")}</p> : pwa.install ? <button className="button button-primary" onClick={installApp}>{t("Cài Quảng Ngãi GO")}</button> : <p>{t("Trên iPhone, mở Safari → Chia sẻ → Thêm vào Màn hình chính. Trên Android hoặc máy tính, chọn Cài ứng dụng trong menu trình duyệt nếu có.")}</p>}</section>
    <AboutTeam /><PrivacyNote onReset={() => refresh(n => n + 1)} /></div></section>
}