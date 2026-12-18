# Thiết kế: xử lý thuyết minh đa ngôn ngữ bằng Gemini và edge-tts

## Mục tiêu

Khi quản lý nhập hoặc cập nhật `vi_text` của một địa điểm trong Firestore
`places/{id}`, thao tác lưu chỉ ghi dữ liệu và xếp mục vào hàng đợi. Một worker
Python chạy local sẽ tự động tạo đủ bản dịch tiếng Anh, MP3 tiếng Việt và MP3
tiếng Anh, sau đó lưu URL Cloudinary và trạng thái xử lý vào chính document đó.

## Phạm vi và tương thích

- Áp dụng cho collection `places`, không thay đổi luồng blog, eateries hoặc
  các API Gemini hiện có.
- Trường mới là nguồn dữ liệu chính: `vi_text`, `en_text`, `vi_audio`,
  `en_audio`.
- Giữ đồng bộ alias cũ để frontend hiện tại không bị gãy:
  `transcript` = `vi_text`, `transcriptEn` = `en_text`, `audioUrl` =
  `vi_audio`, `audioUrlEn` = `en_audio`.
- Dữ liệu mẫu tĩnh trong `src/data/destinations.ts` vẫn hoạt động khi chưa có
  Firestore; không tự động gọi Gemini trong trình duyệt.

## Schema bổ sung trong `places/{id}`

```text
vi_text: string
en_text: string
vi_audio: string | null
en_audio: string | null
vi_voice: string
en_voice: string
gemini_model: string
content_hash: string
en_content_hash: string
narration_status: "pending" | "processing" | "done" | "error"
error_msg: string
attempt_count: number
queued_at: timestamp/string
processed_at: timestamp/string | null
processing_started_at: timestamp/string | null
```

`content_hash` là SHA-256 của chuỗi có phân tách rõ ràng gồm `vi_text`,
`vi_voice`, `en_voice`, `gemini_model`. `en_content_hash` là SHA-256 của
`en_text` và `en_voice`. Worker chỉ bỏ qua một bước khi hash tương ứng trùng
và URL MP3 tương ứng vẫn tồn tại theo giá trị đã lưu. Hash không được tính từ
API key hoặc secret.

## Luồng lưu admin

`src/features/admin/editor.tsx` sẽ hiển thị `vi_text` và `en_text` cho
`places`. Khi lưu:

1. Chuẩn hóa `vi_text` từ `transcript` cũ và `en_text` từ `transcriptEn` cũ
   nếu document chưa có trường mới.
2. Không cho frontend ghi URL audio tự sinh hoặc trạng thái `processing`.
3. Nếu `vi_text` thay đổi, đặt `narration_status: "pending"`, xóa lỗi cũ và
   giữ URL/hash cũ để worker quyết định lại từng bước.
4. Nếu chỉ sửa `en_text`, vẫn đặt `pending`; worker bỏ qua Gemini và MP3 Việt
   theo hash, chỉ tạo lại MP3 Anh nếu cần.
5. Nút “xếp lại” cho mục `error` sẽ đặt lại `pending` mà không xóa nội dung.

Thao tác lưu Firestore không chờ Gemini, edge-tts hoặc upload Cloudinary.

## Worker local

File chính: `tools/narration_worker.py`.

- Dùng `google-cloud-firestore` với `GOOGLE_APPLICATION_CREDENTIALS` hoặc
  thông tin service account được cấu hình trong môi trường; không đặt credential
  vào frontend hoặc commit vào repository.
- Đọc các biến `GEMINI_API_KEY`, `GEMINI_MODEL`, `EDGE_TTS_VI_VOICE`,
  `EDGE_TTS_EN_VOICE`, `AUDIO_OUTPUT_DIR`, cùng credential Cloudinary server-side.
- Poll tuần tự các mục `pending`; tùy chọn `--once`, `--limit`,
  `--retry-errors` để test local hoặc chạy lặp bằng Task Scheduler.
- Claim document bằng transaction: chỉ chuyển `pending` hoặc `error` sang
  `processing` nếu chưa có worker khác claim; worker thu hồi mục `processing`
  quá hạn bằng timeout cấu hình.
- Dịch bằng Gemini API native của Google tại `GEMINI_BASE_URL`, mặc định
  `https://generativelanguage.googleapis.com/v1beta`, với API key Google AI Studio.
  Gọi `POST /models/{model}:generateContent`, header `x-goog-api-key`, body
  `systemInstruction`, `contents`, `generationConfig`. Đọc bản dịch từ
  `candidates[0].content.parts`, từ chối `finishReason=MAX_TOKENS` và các phản hồi
  bị chặn. Model mặc định là `gemini-3.5-flash-lite`; document có thể chọn model riêng.
  Prompt yêu cầu văn phong audioguide tiếng Anh tự nhiên, câu mạch lạc, giữ tên
  riêng/địa danh/đặc sản tiếng Việt. Không đưa API key vào URL hoặc log.
- Sinh hai MP3 bằng `edge-tts` subprocess/module với voice từ env.
- Upload signed lên Cloudinary resource type `video`, folder cấu hình riêng;
  chỉ ghi URL HTTPS sau khi upload thành công.
- Mỗi bước retry tối đa 3 lần cho timeout, HTTP 429/5xx và lỗi TTS tạm thời,
  với delay tăng dần. Lỗi không tạm thời dừng mục và ghi `error_msg`.
- File tạm dùng tên an toàn theo document ID/hash, đặt trong
  `AUDIO_OUTPUT_DIR`, luôn xóa trong `finally` sau cả thành công và thất bại.
- Sau khi đủ ba đầu ra, worker cập nhật `done`, hash, `processed_at` và alias
  legacy. Nếu lỗi, giữ nội dung đã có, đặt `error`, tăng `attempt_count` và
  ghi thông báo ngắn có thể đọc trong dashboard.

## Cloudinary và lưu trữ

Frontend tiếp tục dùng Cloudinary unsigned cho upload thủ công hiện có. Worker
dùng signed upload bằng `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` và
`CLOUDINARY_API_SECRET` chỉ trong môi trường local. MP3 không được lưu vào
`public/` hoặc filesystem deploy; URL Cloudinary là nguồn phát production.

## Frontend đọc dữ liệu

`src/types/destination.ts`, `src/features/destinations/pages.tsx` và script
English sẽ ưu tiên trường mới, sau đó fallback về alias cũ. Khi đang `pending`,
frontend vẫn hiển thị bản chữ hiện có và thông báo chưa có audio mới; khi
`error`, không che audio cũ nếu nó vẫn tồn tại.

## Rules, tài liệu và kiểm thử

- Firestore rules phải cho phép admin ghi các trường mới trong matcher `places`
  hiện có; worker server-side dùng Admin SDK nên không phụ thuộc client rules.
- `.env.example` chỉ thêm tên biến, không thêm secret. `requirements.txt`
  khóa các package cần thiết cho worker.
- Bổ sung README/FIREBASE hướng dẫn tạo service account local, Cloudinary
  signed credentials, cài `edge-tts`, seed 1–2 document test và chạy worker.
- Có test unit cho hash, quyết định bỏ qua/tạo lại, và chuẩn hóa field legacy;
  chạy `npm run lint`, `npm run build` cùng các test worker bằng Python khi môi
  trường có đủ dependency. Test API thật là tùy chọn, không dùng secret trong
  repository.

## Ngoài phạm vi

- Không tạo worker thường trú trên Vercel.
- Không tự dịch toàn bộ `eateries` hoặc blog.
- Không xóa MP3 cũ trên Cloudinary khi nội dung thay đổi; dọn asset cũ là
  tác vụ vận hành riêng để tránh làm hỏng URL đang được cache/offline.