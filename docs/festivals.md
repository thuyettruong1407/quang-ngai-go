# Lịch lễ hội

Trang chủ chỉ hiển thị tiêu đề lịch lễ hội Quảng Ngãi và lịch tàu. Bấm vào toàn bộ ô tiêu đề (hoặc dùng Enter/Space khi ô được focus) để mở rộng; nội dung và các tác vụ tải dữ liệu chỉ được khởi tạo khi mở rộng. Bấm lại để thu gọn và dừng các đăng ký cập nhật.

Dữ liệu thường niên trong `src/data/festivals.ts` chỉ giữ lễ hội đặc trưng Quảng Ngãi có ngày truyền thống xác định: lễ khao lề thế lính Hoàng Sa. Các ngày lễ toàn quốc đã được loại bỏ. Lễ hội địa phương có lịch thay đổi được admin bổ sung theo thông báo từng năm; không tự gán ngày cố định.

`getUpcomingFestivals(referenceDate)` trả về lần diễn ra tiếp theo của mỗi lễ hội, giữ lễ hội nhiều ngày đến hết ngày kết thúc. Ngày và đếm ngược tính theo UTC+7, độc lập múi giờ thiết bị. Quy đổi dùng thuật toán thiên văn Hồ Ngọc Đức, tháng âm lịch thường (không lặp lễ hội vào tháng nhuận). Mỗi lễ hội âm lịch luôn giữ lần diễn ra tiếp theo; do độ dài năm âm lịch, lần tiếp theo có thể xa hơn 365 ngày một chút.

Cache `qngo-festivals-quang-ngai-v2` trong localStorage chứa ngày Việt Nam, timestamp, phiên bản và lịch thường niên đã tính, không dùng lại danh sách toàn quốc cũ. Sang ngày mới hoặc cache lỗi, lịch được tính lại. Khi sửa cấu trúc hoặc dữ liệu gốc, tăng phiên bản/key cache. Khi mở rộng, component kiểm tra ngày mỗi giây và khi quay lại tab. Dữ liệu Firebase đăng ký realtime riêng và không bị cache lịch thường niên che mất thay đổi.

## Sự kiện theo năm

Trong `/admin`, chọn **Quản lý Lễ hội**, thêm tên, địa điểm, ngày bắt đầu/kết thúc theo `YYYY-MM-DD`, bật **Công khai** rồi lưu. Sự kiện nằm trong collection `festivals`, chỉ xuất hiện trong khoảng từ hôm nay đến cùng ngày năm sau hoặc khi đang diễn ra. Sự kiện kết thúc không tự lặp lại; tạo bản ghi riêng cho năm tiếp theo.

Schema: `id`, `name`, `location`, `startDate`, `endDate`, `visible`. Form xác thực ngày thực tế; client bỏ qua dữ liệu không hợp lệ. Firestore Rules giới hạn trường, độ dài, dạng ngày, thứ tự ngày và quyền ghi admin; public chỉ đọc sự kiện công khai.

Địa điểm sự kiện bổ sung cần ghi rõ **Quảng Ngãi** (ví dụ `Lý Sơn · Quảng Ngãi`). Lịch chỉ ghép các sự kiện có địa điểm chứa tên tỉnh, hỗ trợ cả cách viết không dấu `Quang Ngai`.

Lịch địa phương truyền thống có thể khác lịch tổ chức thực tế. Mốc khao lề thế lính Hoàng Sa được ghi chú trên thẻ; admin có thể bổ sung thông báo tổ chức theo năm.

Triển khai `firestore.rules` cùng phiên bản ứng dụng trước khi sử dụng tính năng quản trị. Khi không có Firebase hoặc tải lỗi, lịch thường niên vẫn hoạt động.

## Kiểm tra

Chạy `node tools/test-festivals.mjs`, `npx tsc -b`, ESLint cho các file thay đổi và `npm run build`. Bộ kiểm tra bao gồm ngày Tết đã biết, năm nhuận âm lịch, UTC+7, giao năm, lễ nhiều ngày, ngưỡng 30 ngày, sự kiện bổ sung và cache theo ngày.