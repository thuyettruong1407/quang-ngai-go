# Quảng Ngãi GO

Nền tảng khám phá điểm đến, ẩm thực và trải nghiệm Quảng Ngãi.

**Firebase và dashboard:** xem [hướng dẫn cấu hình Auth, Firestore, Cloudinary, emulator, admin đầu tiên và thanh toán QR](./FIREBASE.md). Các ghi chú “demo trên máy” dưới đây áp dụng cho chế độ không cấu hình Firebase.

## Chạy local

Khuyến nghị Node.js 22.12+ hoặc Node.js 24.

```bash
npm install
npm run dev
```

Mở URL Vite hiển thị trong terminal (thường là `http://localhost:5173`).

## M11 · PWA và đăng bản chính

1. Chạy `npm ci`, `npm run lint`, `npm run build`. Build kiểm tra ngân sách ảnh trước khi tạo `dist/manifest.json`, icon và `dist/sw.js`. Không sửa trực tiếp `dist`.
2. Chạy `npm run preview`, mở URL localhost. Trong tab **Tôi**, đợi **Gói ngoại tuyến đã sẵn sàng**, ngắt mạng rồi tải lại một URL chi tiết chưa mở, phát và tua MP3, duyệt ảnh và mở Ăn gì. Thiết bị thật cần HTTPS; cài bằng nút trong tab Tôi hoặc menu Chia sẻ của Safari. Bản dev không đăng ký SW.
3. Deploy preview trên Vercel/Netlify với output `dist`. Kiểm tra manifest, icon và SW trả đúng loại file, không phải HTML của rewrite SPA. Với subpath, đặt `VITE_BASE` khi build, host toàn bộ output dưới đường dẫn tương ứng và rewrite điều hướng về `index.html` ở đó.
4. Thử nâng cấp trên **cùng origin**: giữ một tab bản A, deploy bản B có thay đổi; chuyển sang tab khác rồi quay lại để kiểm tra cập nhật. Bản A phải còn dùng được. Đóng các tab app khác, tạm dừng âm thanh rồi chọn **Tải lại bản mới**. Kiểm tra lại offline và nhận xét sau reload. Chỉ promote production khi đạt; nếu lỗi, redeploy nguyên bộ artifact của bản tốt gần nhất (kể cả SW).

**Cache:** Workbox lưu sẵn HTML, tất cả chunk JS/CSS (kể cả bản đồ tải trễ), icon và toàn bộ MP3/WebP theo revision. Điều hướng dùng shell cùng phiên bản SW, không lấy HTML mới trong khi worker cũ còn chạy. MP3 đọc cache trước, hỗ trợ byte range khi tua. Không tự reload để cập nhật hay xóa localStorage. Nếu trình duyệt dọn dữ liệu trang, mở lại online để tải gói. Không tải trước ô bản đồ hoặc lưu dự báo cũ dưới dạng dự báo mới. Font dùng fallback hệ thống khi offline.

**Ảnh:** giữ bản gốc ngoài `public`. Cài Pillow nếu cần (`python -m pip install Pillow`), chạy `python tools/compress-image.py photo.jpg public/guides/new-image.webp`, kiểm tra bằng mắt rồi cập nhật tham chiếu. Script không ghi đè, không phóng to; đầu ra tối đa 1280 px và 80 KiB. Không nén lại ảnh đã đạt. `node tools/check-media.mjs` kiểm tra riêng; `python tools/pwa-icons.py` tái tạo bộ icon.

**Phạm vi:** Bản chạy thử lưu nhật ký, đánh giá, ảnh và quyền Premium trên thiết bị. Miễn phí có lịch mẫu Rừng – Biển – Đảo; Premium demo có sổ tay từng ngày, chi phí, xuất lịch và Recap. QR mẫu không đổi được tiền hay hàng hóa. Chưa kết nối thanh toán, đối soát nhà bán hoặc đặt chỗ.

**Dữ liệu địa lý:** `src/data/admin-units.ts` là snapshot [Vietnam Provinces API v2, mã tỉnh 51](https://provinces.open-api.vn/api/v2/p/51?depth=2). POI là dữ liệu mẫu riêng, không phải mỗi xã đều có điểm du lịch. Khi thêm điểm, dùng mã xã mới và ghi bí danh cũ vào dữ liệu tìm kiếm. Thời gian di chuyển là ước tính, không phải lịch tàu hay chỉ đường trực tiếp. Bản đồ nền, chỉ đường và dự báo mới cần mạng.

## Kiểm tra trước khi commit

```bash
npm run lint
npm run build
npm run preview
```

## Đẩy lên GitHub

Tạo một repository rỗng trên GitHub, sau đó chạy tại thư mục dự án:

```bash
git add .
git commit -m "chore: initialize Quang Ngai GO M0"
git branch -M main
git remote add origin https://github.com/<username>/quang-ngai-go.git
git push -u origin main
```

Không commit `.env`; dùng `.env.example` để chia sẻ tên biến môi trường.

### Worker thuyết minh đa ngôn ngữ (local)

Worker tại `tools/narration_worker.py` đọc các mục `places` có
`narration_status=pending`, dịch `vi_text` sang `en_text` qua Gemini API native,
sinh hai MP3 bằng `edge-tts`, rồi upload signed lên Cloudinary. API mặc định là
`https://generativelanguage.googleapis.com/v1beta`; key Google AI Studio chỉ
được đặt ở môi trường local của worker, tuyệt đối không dùng tiền tố `VITE_`.

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -r requirements.txt
Copy-Item .env.example .env.worker
# Điền GEMINI_API_KEY từ Google AI Studio, Firebase service-account và Cloudinary credentials trong .env.worker
py tools/narration_worker.py --once --limit 1
```

Các biến Gemini chính: `GEMINI_API_KEY`, `GEMINI_BASE_URL` và `GEMINI_MODEL`.
Worker retry tối đa 3 lần cho lỗi mạng,
HTTP 429 và 5xx; khi thất bại sẽ lưu thông báo vào `error_msg` của Firestore.

Chạy liên tục để xử lý các nội dung được lưu sau đó:
`py tools/narration_worker.py --poll-seconds 15`.
Sau khi sửa cấu hình, chạy lại mục lỗi bằng nút **Chạy lại thuyết minh** trên
admin hoặc `py tools/narration_worker.py --once --retry-errors --limit 1`.
Worker local phải đang chạy thì mục `pending` mới được xử lý; `npm run dev`
không tự khởi động worker Python.

## Deploy bản chạy thử trên Vercel

1. Vào [vercel.com](https://vercel.com), chọn **Add New → Project**.
2. Import repository `quang-ngai-go`.
3. Framework preset chọn **Vite**; Build command `npm run build`; Output directory `dist`.
4. Nếu deploy ở domain gốc, giữ `VITE_BASE=/`. Nếu chạy dưới subpath, đặt `VITE_BASE=/ten-repo/`.
5. Bấm **Deploy**. `vercel.json` đã có rewrite để refresh SPA không bị 404.

### Bảng giờ tàu trên Vercel

- Deploy **từ thư mục gốc repository**, chứa `package.json`, `api/`, `server/`, `src/` và `vercel.json`; không chỉ upload `dist`. Vite dev/preview dùng `server/ferry-handler.ts`; production dùng Vercel Function `api/ferry-schedule.js` **đã bundle** (không còn import nội bộ `.ts`). Chọn Node.js 22.12+ / 24 theo yêu cầu dependency. `npm run build` tạo lại entry JS; phải commit entry này cùng mã nguồn, và chạy `node tools/build-ferry-function.mjs --check` trước khi deploy.
- Kiểm tra Deployment → Functions có `/api/ferry-schedule`. Mở `/api/ferry-schedule` trên domain đang dùng: phải trả JSON với `day` theo giờ Việt Nam, `routes`, `sourceType` và `schedules`. Nếu trả HTML hoặc 404, kiểm tra Root Directory, thư mục `api` đã commit và rewrites; nếu 500/504, xem Runtime Logs của Function để tìm lỗi cụ thể. Nếu log là `ERR_MODULE_NOT_FOUND: server/ferry-tiers.ts`, deploy chưa chứa entry JS mới: commit `api/ferry-schedule.js`, `server/ferry-handler.ts`, build script và `vercel.json` cùng một lần, rồi redeploy. Không sửa cấu hình bằng cách đoán từ mỗi thông báo trên giao diện.
- `GROQ_API_KEY` / `GEMINI_API_KEY` chỉ cấu hình phía server trong Vercel Environment Variables (đúng môi trường Preview/Production), **không dùng tiền tố `VITE_` cho khóa bí mật**. Các khóa này phục vụ nguồn bổ sung; thiếu khóa không được làm bảng biến mất. `CRON_SECRET` dùng cho tác vụ làm mới tự động. Redeploy sau khi thay đổi biến môi trường.
- Khi API lỗi HTTP, không trả JSON, sai ngày, mất mạng hoặc quá 20 giây, giao diện ghi rõ lỗi và hiển thị **lịch mẫu tham khảo, chưa xác nhận với cảng**, kèm nút **Thử lại** và liên kết cảng. Không coi giờ mẫu là chuyến thực tế. Nếu cảng đã trả kết quả hợp lệ nhưng chưa có chuyến, hiển thị trạng thái chưa công bố, không thay bằng lịch mẫu. Nếu có dữ liệu đã tải trong ngày, giữ dữ liệu đó và cảnh báo chưa xác nhận cập nhật mới.
- Với PWA đã cài, đóng các tab khác và chọn **Tải lại bản mới**. Có thể dùng cửa sổ ẩn danh để so sánh bản deploy mà không xóa bản nháp/localStorage của người dùng. Service worker không xử lý điều hướng `/api/*`.
- Kiểm thử lỗi và độ tương phản trên production build: `python -X utf8 tools/ferry-ui-check.py dist` (cần Playwright Python và Chrome). Bài thử giả lập API, không truy vấn lịch thật; `npm run build` không thay thế việc kiểm tra Function trên Vercel.

### Deploy nhanh bằng CLI

```bash
npm i -g vercel
vercel login
vercel
vercel --prod
```

## Deploy Netlify

Import repository, đặt Build command `npm run build`, Publish directory `dist`. File `public/_redirects` đã cấu hình fallback SPA.

## Quy ước M0

- Token màu nằm ở `src/styles/tokens.css`: xanh lá `#3DBE8B`, xanh pastel `#CFF2E1`, trắng `#FFFFFF`, vàng `#FFE08A`, cam `#FFA36C`.
- Font: Be Vietnam Pro, fallback Segoe UI/system-ui.
- Bo góc: 8 / 16 / 24 / 32px (`sm` / `md` / `lg` / `xl`).
- Icon: Lucide React, nét mảnh `strokeWidth={1.5}`.
- Mỗi module tương lai đặt trong `src/features/<module>`; không rải màu hex trực tiếp trong component.

## Cấu trúc module

`src/features/` dành cho M1 Home, M2 Destinations, M3 Food, M4 Culture, M5 Events, M6 Map, M7 Search, M8 Account, M9 Admin. M10 SEO/analytics và M11 deploy được quản lý qua `index.html`, `vite.config.ts`, cấu hình hosting và CI.