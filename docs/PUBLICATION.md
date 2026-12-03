# Đưa công trình vào khu Tham Quan

Tám di tích đã mở cửa ở phiên bản trước là đợt công bố ban đầu. Hiên kinh Từ Tâm là công trình đầu tiên đi qua quy trình duyệt mới.

1. Trong khu Công Trình, người chơi góp các cấu kiện theo thiết kế. Khi tất cả vị trí đã đủ, công trình tự xuất hiện trong danh sách chờ duyệt.
2. Quản trị viên xem tiến độ, đến công trình kiểm tra rồi duyệt bằng lệnh quản trị. Máy chủ kiểm tra lại toàn bộ vật liệu tại thời điểm duyệt và lưu bản công trình đã hoàn thành trong PostgreSQL.
3. Người ở Tham Quan thấy công trình xuất hiện ngay. Khách đến sau tải lại đúng bản đã duyệt. Hiên mới mở hoạt động nghe kinh tại chỗ. Việc hoàn tác ở Công Trình vẫn được ghi lịch sử và giữ riêng với bản công bố.

## Duyệt trên localhost

Đặt `ADMIN_TOKEN` trong tệp `.env` của dự án và mở lại game. Dùng cùng giá trị bí mật cho máy chủ và lệnh quản trị. Trong thư mục dự án, chạy các lệnh dưới đây cho app Mac.

```sh
PORT=5173 pnpm admin projects
PORT=5173 pnpm admin approve reading-porch
```

Với `pnpm dev`, dùng cổng 2567. Danh sách trả về mã công trình, tên, số khối đã đủ và trạng thái `building`, `awaiting-approval` hoặc `open`. Khi chưa muốn mở, giữ công trình trong danh sách chờ. Sau khi duyệt, mở **Tham Quan → Hạng mục → Hiên kinh Từ Tâm → Ghé thăm**, bước vào hiên rồi chọn **Nghe kinh**. Xưởng tự do là nơi thử các cấu kiện riêng; quy trình duyệt hiện áp dụng cho công trình có bản thiết kế để máy chủ đối chiếu từng vị trí.

Chạy `pnpm test:publication` để kiểm tra hai phòng Colyseus, điều kiện duyệt và dữ liệu PostgreSQL sau khi mở lại trên bản lưu tạm.
