import { installApp, usePwa } from '../lib/pwa'
import { Journal } from '../features/journal/journal'
import { Link } from 'react-router-dom'
import { planLabels, usePlan } from '../lib/plan'
import { useState } from 'react'
import { AboutTeam, FavoriteList, PrivacyNote, ProfileName } from '../features/profile/sections'

export function MePage() {
  const pwa = usePwa()
  const tier = usePlan()
  const [revision, refresh] = useState(0)
  return <section className="container food-page"><header className="food-heading profile-heading"><ProfileName key={revision} /><Link className="food-link" to="/uu-dai">Gói {planLabels[tier]} · Ưu đãi & Premium →</Link></header><FavoriteList /><h2 className="food-count">Nhật ký chuyến đi</h2><Journal key={revision} />
    <section className="food-panel"><h2>Thêm ra màn hình chính</h2>{pwa.installed ? <p>Ứng dụng đang ở chế độ đã cài.</p> : pwa.install ? <button className="button button-primary" onClick={installApp}>Cài Quảng Ngãi GO</button> : <p>Trên iPhone, mở Safari → Chia sẻ → Thêm vào Màn hình chính. Trên Android hoặc máy tính, chọn Cài ứng dụng trong menu trình duyệt nếu có.</p>}</section>
    <section className="food-panel"><h2>Nghe khi mất sóng</h2><p role="status">{pwa.ready ? 'Gói ngoại tuyến đã sẵn sàng.' : pwa.message || 'Mở bản chính qua HTTPS hoặc localhost khi có mạng và chờ gói ngoại tuyến sẵn sàng.'}</p><p>Bốn bài MP3 và ảnh thuyết minh được tải trước, không cần mở từng điểm. Dự báo mới, nền bản đồ và chỉ đường vẫn cần mạng.</p></section><AboutTeam /><PrivacyNote onReset={() => refresh(n => n + 1)} /></section>
}