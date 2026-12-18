import { useLocale } from '../lib/locale'
import { PrivacyNote } from '../features/profile/sections'

export function LegalPage() {
  const { lang } = useLocale()
  const vi = lang === 'vi'
  return <article className="container legal-page">
    <h1>{vi ? 'Thông tin pháp lý' : 'Legal information'}</h1>
    <nav aria-label={vi ? 'Mục lục' : 'Contents'}>
      <a href="#ban-quyen">{vi ? 'Bản quyền' : 'Copyright'}</a>
      <a href="#dieu-khoan">{vi ? 'Điều khoản sử dụng' : 'Terms of use'}</a>
      <a href="#bao-mat">{vi ? 'Chính sách bảo mật' : 'Privacy policy'}</a>
    </nav>
    <section id="ban-quyen" className="food-panel">
      <h2>{vi ? 'Bản quyền' : 'Copyright'}</h2>
      <p>© 2026 QUẢNG NGÃI GO. All Rights Reserved.</p>
      <p>{vi ? 'Nội dung và hình ảnh của bên thứ ba thuộc về chủ sở hữu tương ứng. Khi sử dụng lại nội dung, hãy kiểm tra quyền sử dụng và ghi nguồn phù hợp.' : 'Third-party content and images belong to their respective owners. Check usage rights and provide appropriate attribution before reusing content.'}</p>
    </section>
    <section id="dieu-khoan" className="food-panel">
      <h2>{vi ? 'Điều khoản sử dụng' : 'Terms of use'}</h2>
      <p>{vi ? 'Thông tin du lịch, thời tiết, giá và lịch tàu chỉ dùng để tham khảo và có thể thay đổi. Hãy xác nhận với đơn vị cung cấp trước khi đặt dịch vụ hoặc khởi hành. Chỉ chia sẻ nội dung bạn có quyền sử dụng và không đăng thông tin cá nhân của người khác khi chưa được đồng ý.' : 'Travel information, weather, prices and ferry schedules are provided for reference and may change. Confirm with the provider before booking or departing. Only share content you have permission to use and do not publish other people’s personal information without consent.'}</p>
    </section>
    <section id="bao-mat" className="food-panel">
      <h2>{vi ? 'Chính sách bảo mật' : 'Privacy policy'}</h2>
      <PrivacyNote onReset={() => window.location.reload()} />
    </section>
  </article>
}