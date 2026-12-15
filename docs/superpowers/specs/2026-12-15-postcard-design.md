# Quảng Ngãi GO — Bưu thiếp Lý Sơn

Mục tiêu: khách đọc rõ tiếng Việt hoặc Anh và tìm được điểm đến ngay trên màn hình đầu. Dùng minh họa SVG Cổng Tò Vò cục bộ, xanh rừng #10563D trên nền kem, trời xanh nhạt và mặt trời vàng. Tiêu đề Be Vietnam Pro, nội dung Noto Sans, số dạng bảng. Nút có focus, vùng chạm 44px, tắt chuyển động khi được yêu cầu.

Trang chủ: thanh điều hướng VI | EN, lời chào và tìm kiếm bên cạnh hình minh họa (xếp dọc ở 375px), vùng du lịch, thời tiết, các khối hiện có và banner văn hóa, đặc sản. Quảng cáo nằm trong luồng trước lịch tàu; lịch tàu sát Footer. Dùng token chung cho các trang, cả quản trị và xác thực. Không đổi route, API, quyền, hook hay cấu trúc dữ liệu cũ.

Ngôn ngữ: hộp chọn lần đầu, lưu cục bộ và đồng bộ lang, đổi nhãn trực tiếp không tải lại. Giữ nguyên nội dung cá nhân và phản hồi dịch vụ. Bản chữ song song hoặc riêng, ưu tiên ngôn ngữ giao diện; dùng bản thu và ảnh đồng bộ có sẵn, giọng hệ thống vi-VN hoặc en-US khi cần cho Premium. Sáu điểm mẫu có bản Anh; dữ liệu khác dùng transcriptEn nếu có, báo thiếu nếu không có bản dịch hoặc không thể phát.

Quảng cáo: tôn trọng Premium; bảng chỉnh trên thiết bị có bật/tắt, hai bộ tiêu đề và nội dung, ảnh, liên kết HTTPS, kiểu gọn/rộng, lưu và đặt lại; luôn có cách bật lại. Không ghi Firestore. Xử lý ảnh hỏng, URL sai và trình duyệt chặn lưu.

Kiểm tra: lint, build, bài kiểm tra hiện có phù hợp, trình duyệt 375/768/1024/1440px, chuyển ngôn ngữ và tải lại, tìm/lọc, thuyết minh, quảng cáo, lịch tàu, điều hướng và các trang phụ. Không tạo giao dịch hay ghi dữ liệu thật để kiểm thử. Ghi rõ giới hạn dịch vụ trực tuyến.