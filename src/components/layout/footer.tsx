import logo from '../../assets/brand/logo.png'
import { Download, Check } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../lib/locale'
import { installApp, usePwa } from '../../lib/pwa'
import './footer.css'

interface FooterProps {
  /** Set to the published APK URL to download Android builds instead of installing the PWA. */
  apkUrl?: string
}

export function Footer({ apkUrl }: FooterProps) {
  const { lang } = useLocale()
  const vi = lang === 'vi'
  const pwa = usePwa()
  const [showHelp, setShowHelp] = useState(false)
  const label = vi ? 'Tải ứng dụng' : 'Download App'

  return <footer className="site-footer">
    <div className="site-footer-inner">
      <div className="site-footer-top">
        <div className="site-footer-brand">
          <Link to="/" className="site-footer-logo"><img src={logo} width="40" height="40" alt="" /> QUẢNG NGÃI GO</Link>
          <p>{vi ? 'Cẩm nang khám phá du lịch & ẩm thực Quảng Ngãi.' : 'Your guide to travel & local food in Quảng Ngãi.'}</p>
          {apkUrl ? <a className="site-footer-download" href={apkUrl} download><Download size={18} aria-hidden="true" />{label}</a>
            : <button type="button" className="site-footer-download" disabled={pwa.installed}
              aria-expanded={pwa.installed ? undefined : showHelp} aria-controls="footer-install-help"
              onClick={() => { if (pwa.install) { setShowHelp(false); void installApp() } else setShowHelp(value => !value) }}>
              {pwa.installed ? <Check size={18} aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}
              {pwa.installed ? (vi ? 'Đã cài ứng dụng' : 'App installed') : label}
            </button>}
          <p id="footer-install-help" className="site-footer-help" hidden={!showHelp || !!apkUrl || pwa.installed}>
            {vi ? 'Trên iPhone: mở bằng Safari → Chia sẻ → Thêm vào Màn hình chính. Trên Android hoặc máy tính: chọn Cài ứng dụng trong menu trình duyệt nếu có.' : 'On iPhone: open in Safari → Share → Add to Home Screen. On Android or desktop: choose Install app in the browser menu when available.'}
          </p>
        </div>
        <nav className="site-footer-links" aria-label={vi ? 'Thông tin pháp lý' : 'Legal information'}>
          <Link to="/phap-ly#ban-quyen">{vi ? 'Bản quyền' : 'Copyright'}</Link>
          <Link to="/phap-ly#dieu-khoan">{vi ? 'Điều khoản sử dụng' : 'Terms of use'}</Link>
          <Link to="/phap-ly#bao-mat">{vi ? 'Chính sách bảo mật' : 'Privacy policy'}</Link>
        </nav>
      </div>
      <div className="site-footer-bottom">Bản quyền© 2026 QUẢNG NGÃI GO. Bảo lưu mọi quyền.</div>
    </div>
  </footer>
}