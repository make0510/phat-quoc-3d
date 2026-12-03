# Bộ khối chi tiết và xưởng xây tự do

## Mục tiêu trước khi triển khai

Người chơi chọn từng cấu kiện nhỏ để tự ghép kiến trúc, bên cạnh bốn công trình theo bản thiết kế. Lưới xưởng có bước 0,25 m; gạch, phiến đá, bậc, dầm, cột, cửa, ngói, mái cong và lan can có hình dạng/kích thước riêng. Xoay 90 độ, xem trước ô hợp lệ, đặt và gỡ phần của mình.

## Các giai đoạn

1. Catalog cấu kiện có ID ổn định, hình học bằng các ô nhỏ và phép xoay; quy tắc va chạm, điểm tựa, vùng xây và tầm với dùng chung.
2. Khu xưởng riêng trong cùng world; renderer chunk cho lưới nhỏ, bảng chọn cấu kiện có hình minh họa và kích thước, xem trước xanh/đỏ, thao tác đặt/xoay/gỡ.
3. Máy chủ xác nhận mọi thao tác; SQL thêm bảng lịch sử và occupancy lưới nhỏ, UNIQUE từng ô, giao dịch điểm +1 khi đặt và -1 khi gỡ. Cùng hàng đợi/revision với công trình cũ. Không thay tọa độ blueprint v2 đã lưu.
4. Đồng bộ hai người, snapshot sau reconnect/restart, admin history/undo cho cấu kiện. Di chuyển nhanh chỉ đến hai vị trí cố định do máy chủ định nghĩa.
5. Unit cho xoay/va chạm/điểm tựa, tích hợp PostgreSQL cho tranh ô/replay/gỡ trái phép/restart, kiểm tra UI và hướng dẫn chạy.

## Ranh giới

- Vùng xưởng ở phía trái sân chùa, tách khỏi blueprint có sẵn. Không sửa/xóa dữ liệu các công trình cũ.
- Một cấu kiện được xác nhận tương ứng một điểm; gỡ rồi đặt lại không tăng điểm ròng. Chỉ gỡ cấu kiện của mình hoặc qua quyền admin.
- Cấu kiện được ghép từ các ô 25 cm; renderer ghép mặt theo chunk, loại mặt khuất, không tạo Mesh riêng cho từng viên.
- Catalog ban đầu gồm 12 cấu kiện; đây là thư viện có thể mở rộng, không phải nhập model tùy ý từ client. ID/hình học đã lưu phải giữ ổn định hoặc có migration.
- Gỡ không tự phá các cấu kiện bên trên; giữ hành vi undo hiện tại. Chưa có cơ chế chịu lực/sập công trình.

## Kết quả

Đã hoàn thành cả năm giai đoạn. 14 unit và 20 kiểm tra tích hợp đạt trên PostgreSQL native, gồm bản server production. Migration v1 → v2 cũ vẫn đạt. Trong trình duyệt đã chọn/xoay/đặt/gỡ bậc, ghép cột + dầm + mái, kiểm tra avatar và cấu kiện giữa hai danh tính. Hướng dẫn và ảnh trong README, báo cáo chi tiết tại TESTING.md.
