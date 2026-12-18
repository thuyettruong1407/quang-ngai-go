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
- **Worker thuyết minh local:** sao chép `.env.example` thành file môi trường worker, tạo API key trong Google AI Studio và điền `GEMINI_API_KEY`, `GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta`, `GEMINI_MODEL=gemini-3.5-flash-lite`. Worker gọi API native `POST /v1beta/models/{model}:generateContent` bằng header `x-goog-api-key`, không dùng biến `VITE_*` và không dùng gateway Anthropic. Cấu hình thêm `FIREBASE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, credential Cloudinary server-side, hai voice `EDGE_TTS_*` và `AUDIO_OUTPUT_DIR`. Cài `py -m pip install -r requirements.txt`, rồi chạy `py tools/narration_worker.py --once --limit 1`; lỗi Gemini (HTTP status và nội dung response giới hạn) được ghi vào `places/{id}.error_msg` sau tối đa 3 lần thử.
- Build lại sau khi thay đổi biến môi trường. Chạy `npm run lint && npm run build`, rồi kiểm tra bằng `npm run preview`. Dùng HTTPS trên thiết bị thật để thử GPS, OAuth và cài PWA.

## Ảnh minh họa địa điểm

- Trong `/admin` → **2. Địa điểm & thuyết minh** → **Sửa**, dùng nhóm **Ảnh minh họa & trình chiếu** để tải nhiều ảnh hoặc thêm URL HTTPS, nhập chú thích, đổi thứ tự bằng Lên/Xuống và đặt thời lượng riêng **2–30 giây/ảnh** (mặc định 5 giây).
- Bật/tắt **Tự động chuyển ảnh** riêng cho từng địa điểm rồi chọn **Lưu thay đổi**. File được tải lên Cloudinary ngay khi chọn; lưu địa điểm mới công bố danh sách. Không thể lưu/hủy/chuyển bản ghi trong khi upload ảnh trình chiếu.
- `places.slideshowImages` lưu `{ url, caption, durationSec }`; `slideshowEnabled` điều khiển tự chạy. Không cần chạy lại seed hoặc thay đổi rules hiện tại: chỉ admin được ghi catalog. Bản ghi cũ dùng `cues` với 5 giây/ảnh, sau đó dùng `coverUrl` nếu không có ảnh; danh sách mới rỗng dùng ảnh bìa, không khôi phục cues đã bỏ.
- Slideshow độc lập với audio và gói tài khoản. Một ảnh hiển thị tĩnh; có nút trước/sau, tạm dừng/tiếp tục. Tạm dừng khi tab bị ẩn; thiết bị bật giảm chuyển động cần chủ động nhấn tự chạy. Media Cloudinary chưa tải vẫn cần mạng.
- Kiểm thử local: `node tools/slideshow-check.mjs` và `python -X utf8 tools/slideshow-ui-check.py` (Playwright Python, Chrome, cổng 4196). Bài UI giả lập upload, không ghi Firestore/Cloudinary thật.

## Quản lý Quảng cáo

- Triển khai `firestore.rules` như trên. Trong `/admin` → **Quản lý Quảng cáo**, thêm ảnh/video, chạy thử rồi **Lưu thay đổi**. Một lần lưu thay thế tài liệu `settings/ads_config` gồm các cài đặt và mảng `items` theo `order` (tối đa 100 mục). Tài liệu đọc công khai, kể cả mục tắt; chỉ admin đang hoạt động được tạo/cập nhật. Không đưa dữ liệu riêng tư vào quảng cáo.
- Dùng URL HTTPS hoặc preset Cloudinary hiện có. Cho phép JPEG (ảnh nén từ tệp tối đa 5 MB), MP4 và WebM (video tối đa 50 MB). Tải tệp lên ngay khi chọn; chạy thử không ghi Firestore. Video ngắn tự lặp cho đủ số giây, trừ khi chọn phát hết video.
- Trang chủ Free dùng banner cũ nếu chưa có tài liệu. Sau lần lưu đầu, tắt hệ thống sẽ ẩn cả hai. Chọn `inline` để có banner trên mọi kích thước; khung lề chỉ hiện từ 1440 px nếu đủ chỗ. Cấu hình có bản sao localStorage theo project; Firestore lưu hàng đợi ghi khi offline. Media từ xa chưa tải vẫn cần mạng.

## Blog Du lịch có kiểm duyệt

- `/blog` đọc bài đã duyệt; `/blog/viet-bai` yêu cầu tài khoản không bị khóa; `/blog/bai-cua-toi` xem bài và ghi chú của chính tác giả. `/admin` → **Duyệt Blog Du lịch** xem trước, phê duyệt, từ chối (phải có lý do), gỡ về chờ duyệt hoặc xóa bài. Bài của admin cũng đi qua quy trình duyệt.
- Document `travel_blogs/{id}` chứa trạng thái, tác giả, tiêu đề/tóm tắt VI/EN, khu vực, `contentBlocks` và timestamp máy chủ. Bài mới luôn `pending`; tác giả không được tự duyệt hoặc sửa nội dung sau khi gửi. Admin chỉ thay đổi trạng thái và thời gian; muốn sửa nội dung, tạo bài mới để duyệt lại.
- Mỗi khối được ghi kèm tại `travel_blogs/{id}/blocks/{0..7}` trong cùng transaction. Rules kiểm tra định dạng từng khối và đối chiếu bản sao với mảng trong bài, tránh vượt ngân sách biểu thức. Các bản kiểm tra không đọc công khai và được xóa cùng bài.
- **Riêng tư:** Firestore không che riêng từng trường khi đọc document. Vì vậy `authorEmail` và `adminNote` trong document bài luôn là `null` / chuỗi rỗng; thông tin thật lưu tại `travel_blogs/{id}/private/review`, chỉ tác giả và admin đọc được. Chỉ bài `approved` đọc được công khai, kể cả khi biết URL/ID của bài chưa duyệt.
- Tối đa **8 khối/bài**, mỗi ngôn ngữ trong một khối chữ tối đa 5.000 ký tự, tóm tắt 400, tiêu đề 140. Giới hạn khối bảo đảm Firestore Rules kiểm tra được toàn bộ nội dung trong ngân sách biểu thức. Hỗ trợ text/heading/quote/bullet/image/video; định dạng theo khối, không nhận HTML thô. VI/EN có thể nhập một hoặc cả hai, thiếu bản dịch thì dùng nội dung có sẵn. Font sans và display dùng font hiện tại, serif/mono dùng font hệ thống.
- Bản nháp tự lưu localStorage riêng theo project và UID, không công khai. Media dùng Cloudinary hiện tại (ảnh ≤5 MB, MP4/WebM ≤50 MB) hoặc URL HTTPS. YouTube chỉ chấp nhận ID video từ các hostname xác định và render bằng `youtube-nocookie.com`. Media được upload ngay khi chọn, có URL công khai dù bài còn chờ duyệt; không tải thông tin riêng tư lên đó.
- Gửi/duyệt dùng transaction: khi offline không thông báo thành công, giữ bản nháp để thử lại. Các trang đọc chỉ hiện snapshot được máy chủ xác nhận để tránh dùng bản cache của bài đã bị gỡ. Tìm kiếm/lọc trong các bài đã tải; dùng **Tải thêm** để tiếp tục tìm trong danh sách lớn. Không cần composite index bổ sung.
- Trước khi dùng production, triển khai rules bằng lệnh ở phần kết nối project thật. Chưa tự triển khai rules hoặc sửa dữ liệu production.

## Kiểm thử không dùng project thật

```
firebase emulators:exec --project demo-quangngai --only auth,firestore "node tools/firebase-check.mjs"
firebase emulators:exec --project demo-quangngai --only auth,firestore "python -X utf8 tools/firebase-ui-check.py"
firebase emulators:exec --project demo-quangngai --only auth,firestore "python -X utf8 tools/ads-check.py"
firebase emulators:exec --project demo-quangngai --only auth,firestore "node tools/blog-rules-check.mjs && python -X utf8 tools/blog-ui-check.py"
```

Bài UI cần Playwright Python, Google Chrome và cổng 4179 trống. Bài quảng cáo dùng cổng 4186, Blog dùng 4188; cả hai dùng FFmpeg tạo video thử và giả lập phản hồi Cloudinary. Bài kiểm thử chỉ dùng quyền seed đặc biệt của **emulator**. Không đưa quyền này vào frontend. Khi phát hành, thử riêng Google popup, gửi ảnh từ điện thoại, lỗi mạng và xác nhận đúng tài khoản nhận tiền.

## Dữ liệu và quyền

### Kho voucher

- `vouchers.premium` hiện có là nguồn phân loại: `false` = `free`, `true` = `premium`. Không thêm hệ thống Premium hoặc migration dữ liệu. Voucher thiếu kiểu boolean hợp lệ bị từ chối cho người dùng.
- Kho dùng truy vấn `visible == true` và `premium == false` cho Free; Premium truy vấn `premium in [false, true]`. Security Rules kiểm tra hồ sơ `plan`, `premiumExpireAt`, `locked` theo giờ máy chủ cho mọi truy vấn/đọc theo ID. Không có REST API voucher riêng.
- Mã nằm riêng ở `voucherCodes/{id}`. Lấy mã yêu cầu đăng nhập, tài khoản không khóa, quyền tương ứng, còn lượt và còn hạn theo ngày Việt Nam. Kho không dùng phiếu mẫu hoặc snapshot cache để hiển thị phiếu/mã.
- Đổi tại quầy vẫn do admin xác nhận bằng transaction. Cần **UID khách hàng** xuất trình trong kho, ngoài mã phiếu; giữ hai lịch sử `redemptions`, `voucherRedemptions` và bổ sung `uid` cho lượt mới. Thêm `users/{uid}/voucherUses/{voucherId}` với `voucher`, `uid`, `createdAt` để đánh dấu đã sử dụng cho tài khoản; bản ghi bất biến và Rules kiểm tra Premium của khách, hạn dùng và giảm số lượng trong cùng transaction. Một tài khoản không đổi lại cùng phiếu đã ghi nhận. Lịch sử cũ không có UID được giữ nguyên, không suy diễn người đã dùng.
- Giao diện Premium có lọc Tất cả / Voucher thường / Voucher Premium. Free chỉ thấy voucher thường và giới thiệu gói. Khi hạ gói/đổi tài khoản, đóng QR và loại dữ liệu Premium khỏi kho hiện tại.
- **Phát hành:** triển khai frontend và `firestore.rules` cùng đợt. Chưa triển khai Rules thì database đang chạy chưa có chính sách mới. Không cần chạy seed/migration hoặc thay đổi project thật để kiểm thử.

```powershell
firebase emulators:exec --project demo-quangngai --only 'auth,firestore' 'node tools/voucher-rules-check.mjs'
firebase emulators:exec --project demo-quangngai --only 'auth,firestore' 'python -X utf8 tools/voucher-ui-check.py'
```

Các bài trên chỉ tạo dữ liệu trong emulator. UI dùng Playwright Python và Microsoft Edge, cổng 4192. Bài `m9-offers-check.py` cũ kiểm tra phiếu demo trước đây; không dùng cho kho bảo mật mới.

Catalog công khai dùng `visible == true`; dashboard đọc cả bản ẩn. Mã voucher nằm riêng ở `voucherCodes`; policy kiểm gói và thời hạn Premium theo giờ máy chủ. Một người viết một review cho một ghim. Điểm QN GO tính từ review hiện còn, không phụ thuộc tài trợ. Check-in của thiết bị là **yêu cầu xác nhận**, không là bằng chứng chống giả GPS; chỉ admin phê duyệt vào hồ sơ. Khóa trong dashboard là khóa quyền ghi của ứng dụng, không phải xóa danh tính Firebase Authentication.

Ảnh và âm thanh công khai có thể được tải về. Ẩn một điểm không thu hồi các bản sao đã tải. Ảnh nhật ký cá nhân của bản trước vẫn ở thiết bị; không tự động tải dữ liệu cá nhân cũ lên Firebase. Recap là trang chia sẻ, không dựng video. Gói PWA cũ vẫn cache bốn bài MP3 mẫu; media mới từ Cloudinary cần mạng nếu chưa tải riêng.