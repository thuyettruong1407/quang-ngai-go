# Chạy Quảng Ngãi GO với Firebase

Không có cấu hình: `npm ci` rồi `npm run dev` để xem sổ tay mẫu. Đánh giá cộng đồng và quản trị không hoạt động ở chế độ này. Gói thử trên thiết bị **không chuyển thành quyền Premium** khi kết nối Firebase.

## Môi trường thử nghiệm riêng

1. Cài Firebase CLI và Java 21+. Sao chép `.env.example` thành `.env.local`; điền `VITE_FIREBASE_PROJECT_ID=demo-quangngai`, `VITE_FIREBASE_API_KEY=demo-only`, `VITE_FIREBASE_AUTH_DOMAIN=demo-quangngai.firebaseapp.com`, `VITE_FIREBASE_APP_ID=demo-app`, `VITE_FIREBASE_EMULATORS=true`.
2. `firebase emulators:start --project demo-quangngai`. Chạy `npm run dev` ở terminal khác. Cấu hình emulator chỉ có hiệu lực ở bản dev.
3. Đăng ký tài khoản. Trong Emulator UI, mở Firestore → `users/{uid}` và đặt `role` thành `admin` cho **đúng tài khoản thử**. Không sửa rules để bootstrap admin.
4. Vào **Quản trị → Tổng quan → Đẩy dữ liệu mẫu lên Firebase**. Lệnh dùng `setDoc(..., { merge: true })` theo ID cố định, không tạo bản ghi trùng. Các ghim và thực đơn mẫu chưa được xác minh; không có số sao Google dựng sẵn. Nhập điểm Google, số lượt và liên kết sau khi đối chiếu. Để thử Premium tức thì: ở tab Người dùng, chọn `premium_trip` hoặc `premium_year` cho tài khoản thử.

## Kết nối project thật

- Tạo Firebase Web App. Bật Email/Password và Google trong Authentication, cấu hình authorized domains cho origin deploy. Tạo Firestore **(default)**; kiểm tra yêu cầu billing và quota của project.
- Trong Cloudinary → Settings → Upload, tạo upload preset ở chế độ **Unsigned**. Điền `VITE_CLOUDINARY_CLOUD_NAME` và `VITE_CLOUDINARY_UPLOAD_PRESET` vào `.env.local` và môi trường build trên hosting. Preset dùng cho ảnh JPEG sau nén và âm thanh MP3/M4A/OGG của dashboard. Preset unsigned công khai, hãy giới hạn định dạng và quota trên Cloudinary.
- Điền Web SDK config vào các biến `VITE_FIREBASE_*` trên máy hoặc hosting. Không để `VITE_FIREBASE_EMULATORS=true`. Các biến `VITE_*` là công khai: **không bao giờ đặt service-account JSON, private key hoặc thông tin đăng nhập ngân hàng vào đó**.
- Đăng nhập Firebase CLI với tài khoản triển khai. Kiểm tra project ID rồi chạy `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID`. Bootstrap admin đầu tiên bằng Firebase Console như bước 3. Nên nhập catalog đã kiểm chứng thay vì công khai seed mẫu.
- `VITE_BANK_BIN` là mã BIN ngân hàng 6 chữ số; `VITE_BANK_ACCOUNT` là số tài khoản nhận tiền. Giá và nội dung chuyển khoản theo UID được gửi tới **img.vietqr.io** để tạo ảnh QR. Chưa cấu hình thì checkout không nhận yêu cầu chuyển khoản. Admin phải **đối chiếu sao kê** trước khi duyệt. Không có webhook thanh toán.
- Build lại sau khi thay đổi biến môi trường. Chạy `npm run lint && npm run build`, rồi kiểm tra bằng `npm run preview`. Dùng HTTPS trên thiết bị thật để thử GPS, OAuth và cài PWA.

## Kiểm thử không dùng project thật

```
firebase emulators:exec --project demo-quangngai --only auth,firestore "node tools/firebase-check.mjs"
firebase emulators:exec --project demo-quangngai --only auth,firestore "python -X utf8 tools/firebase-ui-check.py"
```

Bài UI cần Playwright Python, Google Chrome và cổng 4179 trống. Bài kiểm thử chỉ dùng quyền seed đặc biệt của **emulator**. Không đưa quyền này vào frontend. Khi phát hành, thử riêng Google popup, gửi ảnh từ điện thoại, lỗi mạng và xác nhận đúng tài khoản nhận tiền.

## Dữ liệu và quyền

Catalog công khai dùng `visible == true`; dashboard đọc cả bản ẩn. Mã voucher nằm riêng ở `voucherCodes`; policy kiểm gói và thời hạn Premium theo giờ máy chủ. Một người viết một review cho một ghim. Điểm QN GO tính từ review hiện còn, không phụ thuộc tài trợ. Check-in của thiết bị là **yêu cầu xác nhận**, không là bằng chứng chống giả GPS; chỉ admin phê duyệt vào hồ sơ. Khóa trong dashboard là khóa quyền ghi của ứng dụng, không phải xóa danh tính Firebase Authentication.

Ảnh và âm thanh công khai có thể được tải về. Ẩn một điểm không thu hồi các bản sao đã tải. Ảnh nhật ký cá nhân của bản trước vẫn ở thiết bị; không tự động tải dữ liệu cá nhân cũ lên Firebase. Recap là trang chia sẻ, không dựng video. Gói PWA cũ vẫn cache bốn bài MP3 mẫu; media mới từ Cloudinary cần mạng nếu chưa tải riêng.