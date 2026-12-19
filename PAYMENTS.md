# Premium · vận hành Vercel + Firebase

Node 24, `npm ci`. Dùng hai Firebase project riêng và hai bộ biến môi trường Vercel riêng. Không sao chép khóa giữa Preview và Production. Không gửi khóa qua chat hoặc đặt trong `VITE_*`. Vite chạy local đọc các biến server từ môi trường **tiến trình**. Không chạy dev server với khóa Live.

## Cấu hình

- `FIREBASE_PROJECT_ID`: trùng `VITE_FIREBASE_PROJECT_ID` của môi trường. `PAYMENT_LIVE_PROJECT`: luôn là ID Firebase production, cả ở Preview. `PAYMENT_MODE=test` chỉ cho project khác production, `live` chỉ cho production. Vercel bật system environment variables (`VERCEL_ENV`).
- `FIREBASE_SERVICE_ACCOUNT_JSON`: toàn bộ JSON service account của đúng project, lưu dạng secret. Cần quyền Firestore đọc/ghi và Firebase Auth đọc user để kiểm tra token thu hồi. Không dùng khóa worker hoặc gán Owner. Không đặt `FIRESTORE_EMULATOR_HOST` hay `FIREBASE_AUTH_EMULATOR_HOST` trên Vercel.
- `PAYMENT_BANK`: short name mà VietQR hỗ trợ, phải trùng chính xác `gateway` từ SePay. `PAYMENT_ACCOUNT`: chuỗi số tài khoản gốc, giữ số 0 đầu. `PAYMENT_HOLDER`: tên thụ hưởng xác nhận với ngân hàng. Chỉ hỗ trợ **tài khoản trực tiếp không VA**, không bật với ngân hàng yêu cầu VA. VietinBank dùng tiền tố SEVQR. Kiểm tra [quy định QR từng ngân hàng](https://developer.sepay.vn/vi/tien-ich-khac/tao-qr-code) và xác minh tên thụ hưởng khi quét trước khi mở bán.
- `SEPAY_WEBHOOK_KEY`: khóa ngẫu nhiên riêng cho webhook, tối thiểu 16 ký tự, nên dùng 32 byte ngẫu nhiên. Không phải token truy vấn API ngân hàng. Đặt giá trị khóa, không kèm `Apikey `. Không ghi header vào log. Xóa biến VITE_BANK cũ.

## SePay

1. Đăng ký tại https://my.sepay.vn, xác minh tài khoản và liên kết ngân hàng theo hướng dẫn của SePay. Bắt đầu ở [Test mode](https://developer.sepay.vn/vi/tien-ich-khac/test-mode), tạo tài khoản thử, không cần chuyển tiền thật.
2. Công ty → Cấu hình chung → [Cấu trúc mã thanh toán](https://developer.sepay.vn/vi/sepay-webhooks/cau-hinh-ma-thanh-toan): bật nhận diện `QNG`, hậu tố **16–16**, số và chữ. Tránh mẫu xung đột. Cấu hình riêng cho Live.
3. Tạo webhook tiền vào tài khoản này. HTTPS POST JSON tới `https://<domain>/api/payments?action=webhook` (không redirect, không bị chặn bởi đăng nhập Vercel). Chọn [API Key](https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc) để SePay gửi `Authorization: Apikey <khóa>`. Không lọc bỏ giao dịch thiếu mã nếu muốn đối soát chúng. Nên dùng tài khoản chuyên thu vì quản trị xem được payload ngân hàng.
4. Đăng nhập tài khoản thử tại `/uu-dai/mua-goi`, chọn gói. Test mode cố ý không xuất QR chuyển tiền thật. Dùng Mô phỏng giao dịch trong Dashboard, chọn tiền vào, đúng tài khoản, số tiền, nội dung, thời gian hiện tại Việt Nam. Kiểm tra `code`, `gateway`, `accountNumber` và `subAccount` rỗng. Đơn có hạn 15 phút; trang kiểm tra mỗi 5 giây. Kiểm tra cả sai tiền, hết hạn, phát lại log và mua nối tiếp. Không cấu hình Test mode trỏ vào Live.
5. [Phản hồi](https://developer.sepay.vn/vi/sepay-webhooks/tich-hop-webhook): HTTP 200 `{"success":true}` sau commit, kể cả bản lặp hoặc giao dịch đã lưu chờ xử lý. Lỗi xác thực/schema/DB không ACK thành công. Theo dõi [retry](https://developer.sepay.vn/vi/sepay-webhooks/xu-ly-loi), đối soát sao kê và replay khi cần. Callback đến sau hạn, sai tài khoản/tiền, mã không rõ, tài khoản khóa, đơn đã đóng: kiểm tra REVIEW, không tự cộng tiền hoặc tự cấp gói. Admin ghi cách xử lý/hoàn tiền bên ngoài, đóng hồ sơ không thay đổi doanh thu; cộng ngày độc lập cần lý do, kiểm tra audit trước khi thử lại nếu mất kết nối.

## Dữ liệu và triển khai

Giá cố định trong `server/membership.ts`. `paymentOrders/{code}` lưu giá và thời hạn tại lúc tạo. `paymentTransactions/sepay_{id}` là khóa duy nhất. `userPremium/{code}` lưu kỳ được cấp, `users/{uid}` giữ quyền tổng hợp. `active` chỉ có hiệu lực trước hạn (từng kỳ tính thêm điều kiện bắt đầu); không cần cron. `paymentLimits` giới hạn 5 đơn/phút/UID. `auditLogs` ghi thao tác thủ công. Không cho phép ghi các collection này qua Web SDK. Payload chứa dữ liệu tài chính, hạn chế quyền quản trị và quyền IAM. Báo cáo lọc theo ngày tạo giờ Việt Nam; doanh thu là đơn PAID, không bao gồm lịch sử duyệt tay chưa có chứng từ.

1. Trước khi chuyển đổi: ngưng nhận yêu cầu cũ, xuất bản sao Firestore (Managed Export đến bucket bảo mật, kiểm tra khôi phục trên staging). Kiểm tra `users`, `premiumRequests` chờ duyệt, `siteConfig/premiumBanner` có giá cũ. Không biến yêu cầu cũ thành giao dịch đã thanh toán. Đối soát thủ công, giữ nguyên chứng từ. Kiểm tra các hồ sơ bất thường thiếu hạn/status trước khi bật bán.
2. Chạy emulator trước:

```powershell
firebase emulators:exec --project demo-quangngai --only 'auth,firestore' 'node tools/payments-check.mjs && node tools/firebase-check.mjs && node tools/voucher-rules-check.mjs && python -X utf8 tools/voucher-ui-check.py'
npm run lint
npm run build
```

3. Trên staging rồi production: chọn đúng project và cấu hình biến server trong shell bảo mật. Không chạy script production từ máy có emulator. `node tools/migrate-premium.mjs` chỉ kiểm kê. Sau khi kiểm tra backup và project: `node tools/migrate-premium.mjs --apply PROJECT_ID`. Chạy lại dry-run kiểm tra số bản ghi. Migration chỉ thêm trạng thái và kỳ legacy cho Trip/Year có timestamp hợp lệ, không đoán ngày bắt đầu hoặc payment ID, không đổi hạn, bỏ qua hồ sơ đã xử lý. Yêu cầu cũ chỉ đọc; gói cũ không bán nữa.
4. `firebase deploy --only 'firestore:rules,firestore:indexes' --project PROJECT_ID`. Deploy toàn bộ repo trên Vercel, không chỉ `dist`. Bật webhook đúng môi trường, kiểm tra endpoint, polling, QR, quyền và đối soát trước khi công bố. Cập nhật PWA ở máy cũ. Không dùng chung credentials hay dữ liệu Test và Live.
5. Nếu có lỗi: ngưng tạo đơn mới, giữ webhook và ledger, đối soát giao dịch đang chờ. Không khôi phục rules cho phép client ghi Premium, không xóa dữ liệu hoặc ghi đè backup lên giao dịch mới. Không thay tài khoản nhận hoặc giá khi còn đơn đang chờ.