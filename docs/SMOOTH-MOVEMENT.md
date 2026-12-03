# Chuyển động mượt

1. Tách vị trí mô phỏng khỏi vị trí vẽ. Xây/gỡ vẫn kiểm tra vị trí thật; nhân vật và camera dùng chung một tư thế hiển thị.
2. Dự đoán nhân vật tự điều khiển bằng bước vật lý cố định 1/30 giây như server; nội suy khung hình giữa hai bước. Hiệu chỉnh nhỏ từ server được xử lý khi có bản cập nhật mới, không kéo nhân vật về cùng một gói tin ở mỗi khung hình.
3. Khi Tự Động hoặc quan sát người khác, đệm các bản cập nhật mạng và nội suy vị trí, hướng nhìn theo thời gian. Dịch chuyển xa/đổi khu vực xóa đệm để không kéo người xuyên bản đồ.
4. Camera đi cùng vị trí nhân vật, chỉ làm êm phần xoay/khoảng cách, tiếp tục tránh vật cản. Chân tay đi theo quãng đường thực, chuyển dần giữa đi/đứng và xoay khớp hông/vai.
5. Kiểm thử các nhịp vẽ khác nhau, gói tin mạng thưa, quay qua ±π, dừng/teleport; chạy lại game trên Mac. Không đổi tốc độ tối đa hoặc quyền xác nhận gạch của server.

Đã triển khai: vật lý/patch 30 Hz; đệm hiển thị mạng 90 ms; camera theo cùng vị trí thân; dáng đi dùng khớp hông và quãng đường. Đo tải app Mac rồi giảm DPR trần từ 1,75 xuống 1,5, shadow map từ 4096 xuống 2048. Bỏ cấp phát mảng/vector trong mỗi mẫu quét va chạm camera. Kết quả và giới hạn kiểm chứng nằm trong `TESTING.md`.
