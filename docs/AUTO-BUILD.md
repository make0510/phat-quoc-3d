# Xây chùa liên tục bằng nút Tự Động

Chọn **Chánh điện**, **Tháp chuông**, **Lầu sen** hoặc **Tam quan**, rồi bấm **Tự Động**. Nhân vật đi đến ô còn thiếu, xoay người, đặt gạch và gõ búa. Sau khi máy chủ lưu viên gạch, điểm đóng góp tăng một và nhân vật chuyển sang ô tiếp theo. Bấm **Dừng lại** để nhân vật nghỉ, hoặc **Tự tay xây** để điều khiển ngay.

## Chu trình xây

1. Máy chủ chọn một ô thuộc bản thiết kế và giữ chỗ cho nhân vật. Mỗi danh tính chỉ được chạy một phiên, kể cả khi mở nhiều cửa sổ. Người chơi khác có thể cùng xây ở các ô khác.
2. Bộ tìm đường đưa nhân vật đi hoặc nhảy theo cùng quy tắc vật lý với điều khiển tay. Trước khi đặt, máy chủ kiểm tra tầm với, đường nhìn, điểm tựa, ô trống và vị trí những người xung quanh.
3. Máy chủ lưu viên gạch, lịch sử và điểm trong cùng một giao dịch PostgreSQL. Mọi người trong phòng thấy đúng nhân vật đóng viên gạch đó. Mỗi lần đặt thành công có hiệu ứng và âm thanh theo cài đặt riêng của người chơi.
4. Nhân vật hạ búa rồi tìm ô kế tiếp. Khi người khác đang giữ ô hoặc lối đi tạm bị chắn, nhân vật có thể chờ và tìm lại đường. Công trình hoàn tất, hết khả năng tìm đường hoặc lỗi lưu sẽ kết thúc phiên và hiện lý do.

## Dừng và chơi tiếp

Bấm **Dừng lại**, tự điều khiển, đổi công trình hoặc thoát game để dừng. Gạch đã lưu vẫn ở trong thế giới. Nếu một viên đang được ghi ngay lúc dừng, máy chủ hoàn tất giao dịch đó trước khi nghỉ. Khi quay lại, bấm **Tự Động** để bắt đầu phiên mới. Trong xưởng tự do, người chơi chọn và ghép từng cấu kiện bằng tay.

## Kiểm tra

Kiểm thử hai người cùng xây từ một lần bấm của mỗi người, mở hai tab cùng danh tính, dừng riêng từng người và mất kết nối. Kiểm thử với PostgreSQL bao gồm lỗi lưu giữa phiên, hoàn tác một viên qua lịch sử và khôi phục tiến độ sau khi khởi động lại.
