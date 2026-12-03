# Kế hoạch triển khai theo giai đoạn

1. **Thiết kế — hoàn thành** — kiến trúc, ranh giới bảo mật, dữ liệu và tiêu chí nghiệm thu. Đầu ra: ARCHITECTURE.md và tài liệu này.
2. **Nền tảng — hoàn thành** — TypeScript/Vite, PostgreSQL migrations, cấu hình môi trường, repository và danh tính khách.
3. **Thế giới chơi được — hoàn thành** — sinh voxel, kiến trúc chùa, chunk meshing, camera và vật lý góc nhìn thứ nhất.
4. **Multiplayer và xây dựng — hoàn thành** — room chung, input server-authoritative, blueprint, transaction đặt gạch, điểm, đồng bộ và hiệu ứng.
5. **Quản trị và độ bền — hoàn thành** — audit, undo, rate limit, xử lý lỗi/kết nối lại, lưu và khôi phục qua restart.
6. **Kiểm thử và bàn giao — hoàn thành** — unit/integration/browser, build production, README chạy localhost và hướng dẫn kiểm chứng hai trình duyệt. Kết quả trong TESTING.md.

## Tiêu chí hoàn thành

- Hai trình duyệt vào cùng chùa, nhìn thấy nhau di chuyển và thấy cùng block được xây.
- Mỗi placement được COMMIT tương ứng đúng một điểm và một dòng lịch sử.
- Replay, ô trùng, payload giả, ngoài blueprint/tầm với không tăng điểm.
- Khởi động lại game server vẫn còn công trình và điểm guest.
- Admin xem lịch sử và undo; mọi client cập nhật; undo lặp không trừ điểm thêm.
- Typecheck, build và kiểm thử có thể chạy lại bằng lệnh trong README.

## Mở rộng khu chùa và kiểm tra bản đóng gói

1. Bổ sung các lô xây dựng trên bản đồ chung, đối chiếu tọa độ của mọi ô cũ. Phân biệt mặt bậc thang với lan can trong đường đi của thợ xây.
2. Dùng camera hiện có để xoay quanh từng công trình. Danh mục có ảnh thật của từng địa điểm, lối vào được máy chủ xác định và mục chọn dụng cụ.
3. Đồng bộ dụng cụ và cử động vung tay giữa hai người chơi. Thử đường đi, nghe kinh tại pháp đường, quay ngang, lưu tiến độ và khởi động lại với PostgreSQL riêng trước khi mở bản trên Desktop.

## Khu phía nam và phương tiện

1. Nối cổng với đường vòng, nhà xe, vườn nghe kinh và lối đi bộ. Dùng cùng kích thước, giới hạn và bản đồ va chạm cho máy chủ và trình duyệt.
2. Dựng xe đạp, các dòng ô tô và hai kiểu siêu xe bằng hình học nguyên bản. Máy chủ giữ vị trí xe và người lái. Khi người chơi lên hoặc xuống xe, camera và bộ điều khiển đi theo trạng thái máy chủ đã xác nhận.
3. Kiểm tra chạy bộ, tăng ga, đánh lái, phanh, xuống xe, hai người muốn cùng một ghế, rời phiên khi đang lái, chơi sân thăng bằng và mở lại app với thế giới đã lưu.

## Trải nghiệm khi vừa mở game

Khu tham quan mở sẵn cảnh chùa, nội thất, điểm nghe kinh, xe và sân chơi. Người muốn xây chuyển qua Khu xây thêm. Hai khu dùng cùng định danh khách và duy trì bản lưu cũ. Kiểm tra cả việc đổi khu trong Reels, quay lại công trình đang xây và từ chối giao dịch xây ở khu tham quan.
