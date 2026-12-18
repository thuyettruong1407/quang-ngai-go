# Đặc tả: slideshow ảnh minh họa địa điểm

## Mục tiêu

Cho phép mỗi địa điểm có nhiều ảnh minh họa trong phần “Địa điểm & thuyết minh”. Ảnh tự động chuyển độc lập với audio; quản trị viên cấu hình danh sách ảnh, chú thích và thời lượng riêng cho từng ảnh trong mục quản trị số 2.

## Phạm vi

- Trang chi tiết `/diem-den/:id` hiển thị gallery nhiều ảnh.
- Slideshow lặp tuần tự, mỗi ảnh có `durationSec` riêng từ 2 đến 30 giây.
- Có điều khiển ảnh trước, ảnh sau và tạm dừng/tiếp tục; hiển thị vị trí ảnh.
- Tôn trọng `prefers-reduced-motion`; dừng timer khi tab không hiển thị.
- Mục `/admin` → `2. Địa điểm & thuyết minh` cho phép thêm/xóa/sắp xếp ảnh, tải ảnh lên hoặc nhập URL HTTPS, nhập chú thích và thời lượng.
- Tương thích dữ liệu cũ: các `cues` hiện có được dùng làm ảnh fallback với thời lượng 5 giây; `coverUrl` là fallback cuối cùng.

## Mô hình dữ liệu

Thêm vào document `places`:

```ts
type SlideshowImage = {
  url: string
  caption: string
  durationSec: number
}

type Destination = {
  ...
  slideshowEnabled?: boolean
  slideshowImages?: SlideshowImage[]
}
```

`slideshowImages` là dữ liệu độc lập với `cues`. Giữ dữ liệu mốc cũ nhưng trang khách không còn đổi ảnh theo audio. Dữ liệu do editor lưu phải được chuẩn hóa và giới hạn thời lượng trong khoảng 2–30 giây.

## Hành vi giao diện khách

- Khi có từ hai ảnh hợp lệ và `slideshowEnabled !== false`, timer chuyển ảnh sau thời lượng của ảnh hiện tại.
- Nút trước/sau chuyển ảnh thủ công và reset timer.
- Nút tạm dừng/tiếp tục điều khiển timer, không điều khiển audio.
- Một ảnh chỉ hiển thị ảnh và chú thích, không hiện điều khiển slideshow.
- Ảnh hỏng được bỏ qua khi có ảnh khác; nếu không còn ảnh hợp lệ thì hiển thị trạng thái chưa có ảnh.
- Các ảnh fallback cũ tự động chạy 5 giây/ảnh khi chưa có cấu hình; chỉ tắt khi `slideshowEnabled === false` hoặc thiết bị bật giảm chuyển động. Đây là hành vi đã được người dùng duyệt.

## Hành vi quản trị

Editor `places` hiển thị nhóm “Ảnh minh họa & trình chiếu” gồm:

- checkbox bật/tắt tự động chuyển ảnh;
- danh sách ảnh theo thứ tự;
- URL ảnh HTTPS và upload Cloudinary cho từng ảnh;
- chú thích;
- thời lượng 2–30 giây, mặc định 5;
- nút thêm và xóa ảnh; thứ tự được điều khiển bằng nút lên/xuống.

Không thêm dependency mới. Upload dùng helper Cloudinary hiện có. Firestore rules hiện cho phép admin ghi catalog places qua matcher chung; không cần thay đổi rules vì model mới vẫn nằm trong document places và không có dữ liệu riêng tư.

## Khả năng tương thích và xác minh

- Giữ `cues`, `coverUrl` và audio hiện có.
- Build TypeScript strict và lint phải đạt.
- Kiểm tra thủ công bằng dữ liệu fallback và document Firestore có `slideshowImages`.
- Không sửa `dist` hoặc file generated trực tiếp.