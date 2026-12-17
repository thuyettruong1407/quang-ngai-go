# Bảng xếp hạng quán ăn

## Nguồn hiển thị hiện tại

Trang `/an-gi/xep-hang` hiện sử dụng trực tiếp cùng collection `eateries` và `reviews` của mục Ăn gì. Chỉ đánh giá có ID `{point}_{uid}` và sao nguyên 1–5 được tính, tối đa một đánh giá mỗi tài khoản/quán. Hạng tham khảo sử dụng trung bình Bayesian (prior 3,5 sao / 5 đánh giá), số đánh giá; check-in chỉ cộng trọng số nhỏ; tuần này chỉ hiển thị quán có đánh giá trong 7 ngày. Khoảng giá ảnh hưởng tab Ngon - bổ - rẻ. Tài trợ, số sao Google và lượt yêu thích cục bộ không ảnh hưởng hạng. Quán chưa có đánh giá hiện trong danh sách với nhãn **Chưa xếp hạng**. Quán đặc sản mang về không xếp như quán ăn. Danh mục/giá/địa chỉ có thể là dữ liệu mẫu: không suy ra quán đã được xác minh chỉ vì có đánh giá.

Điểm hiện được tính trong trình duyệt từ collection đang tải; các tab chỉ giới hạn số card hiển thị, **chưa có phân trang Firestore**. Không coi đây là điểm kiểm duyệt/chống gian lận production. Cần chuyển tính điểm, lọc review bị báo cáo và phân trang truy vấn lên worker server-side trước khi lượng dữ liệu lớn hoặc công bố thứ hạng đã xác minh. Snapshot cũ bên dưới là thiết kế cho giai đoạn đó, trang hiện không đọc `rankingSnapshots`.

Trang `/an-gi/xep-hang` đọc `rankingSnapshots` theo `category`, `rank`, mỗi lần tối đa 12 bản ghi. Cần deploy cả `firestore.rules` và `firestore.indexes.json` trước khi phát hành. Chưa có snapshot, trang hiển thị trạng thái trống; không dùng catalog mẫu làm thứ hạng.

Nếu trang báo thiếu chỉ mục (`failed-precondition`), chạy `firebase deploy --only firestore:indexes --project <project-id>` bằng tài khoản được phép triển khai và đợi trạng thái index chuyển sang **Enabled** trong Firebase Console. Nếu báo `permission-denied`, kiểm tra rules trên đúng project rồi triển khai `firebase deploy --only firestore:rules --project <project-id>`. Tránh triển khai vào project khác: xác nhận `VITE_FIREBASE_PROJECT_ID` của bản build khớp với project đích. Không chạy deploy tự động từ giao diện.

## Hợp đồng dữ liệu

Mỗi document: `restaurantId` (ID của `eateries`), `restaurant` (bản sao trường công khai của quán, bao gồm `id`, `name`, `area`, `address`, `kind`, `priceTier`, `imageUrl`), `category` (`popular`, `rated`, `value`, `weekly`, `new`), `rank` (số nguyên bắt đầu từ 1 trong từng category), `score` (số dương), `reviewCount` (số đánh giá hợp lệ), `rating` (1–5), `updatedAt` (server timestamp). Không xuất bản ảnh, giá hoặc thông tin liên hệ không được xác minh. Khi quán thay đổi, phải cập nhật snapshot tương ứng.

**Chưa có worker tính điểm trong repo.** Chỉ quản trị viên được phép ghi snapshot, nhưng Firestore rules không thể xác minh điểm tổng hợp từ toàn bộ đánh giá. Trước khi công bố thứ hạng production, cần triển khai worker server-side dùng Firebase Admin SDK và credentials chỉ trên server. Worker phải đọc `eateries` thật và `reviews` hợp lệ (ID `{point}_{uid}`, một đánh giá / tài khoản / quán), bỏ tài khoản khóa, chỉ tính check-in đã duyệt, áp dụng Bayesian smoothing để tránh ít đánh giá lên đầu, giảm trọng số đánh giá cũ, có điều kiện tối thiểu về số đánh giá, và ghi snapshot theo batch có thứ hạng duy nhất. Không tính sponsored hoặc lượt thích. Cần cơ chế duyệt báo cáo đánh giá và chống spam trước khi coi điểm là đáng tin cậy.

Bộ lọc hiện áp dụng trên các trang đã tải; không phải truy vấn lọc toàn tập. Favorite đang lưu cục bộ theo hệ thống cũ nên không dùng để tính điểm. Chưa tích hợp AI, so sánh, xu hướng hoặc lọc nâng cao Premium: không được mở các API đó trước khi có backend kiểm tra `plan` và `premiumExpireAt` theo Firestore rules.

Người dùng đăng nhập có thể gửi một báo cáo cho mỗi đánh giá qua `reviewReports/{reviewId}_{uid}`; chỉ admin đọc được báo cáo. Cần có quy trình duyệt trước khi dùng báo cáo để loại đánh giá khỏi điểm xếp hạng.