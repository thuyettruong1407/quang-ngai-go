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
      <p>{vi ? 'Bản quyền© 2026 QUẢNG NGÃI GO. Bảo lưu mọi quyền.' : 'Copyright© 2026 QUẢNG NGÃI GO. All rights reserved.'}</p>
      <p>{vi ? 'Nội dung và hình ảnh của bên thứ ba thuộc quyền sở hữu của chủ sở hữu tương ứng. Vui lòng kiểm tra quyền sử dụng và ghi nguồn đầy đủ trước khi chia sẻ hoặc dùng lại.' : 'Third-party content and images belong to their respective owners. Please check usage rights and provide full attribution before sharing or reusing them.'}</p>
    </section>
    <section id="dieu-khoan" className="food-panel">
      <h2>{vi ? 'Điều khoản sử dụng' : 'Terms of use'}</h2>
      <p>{vi ? 'Thông tin du lịch, thời tiết, giá cả và lịch tàu chỉ mang tính tham khảo và có thể thay đổi. Bạn nên kiểm tra lại với đơn vị cung cấp trước khi đặt dịch vụ hoặc khởi hành. Chỉ đăng nội dung bạn có quyền sử dụng và tôn trọng quyền riêng tư của người khác, không chia sẻ thông tin cá nhân của họ khi chưa được phép.' : 'Travel information, weather, prices and ferry schedules are for reference only and may change. You should check with the provider before booking a service or departing. Only post content you have the right to use and respect other people’s privacy; do not share their personal information without permission.'}</p>
    </section>
    <section id="bao-mat" className="food-panel">
      <h2>{vi ? 'Chính sách bảo mật' : 'Privacy policy'}</h2>
      <PrivacyNote onReset={() => window.location.reload()} />
    </section>
  </article>
}