# Bộ kiến trúc chùa Việt — nâng cấp theo ảnh tham khảo

## Hướng thiết kế

Dựa trên hình người dùng cung cấp: khối chánh điện lớn, ba tầng mái ngói thu nhỏ dần, đầu mái cong, cấu kiện gỗ sẫm, bệ đá cao, cầu thang rộng chia nhịp, lan can đá, sân lát và núi rừng. Dựng bằng hình học và texture procedural riêng; không lấy model hoặc texture từ Minecraft hay ảnh tham khảo.

Mục tiêu là một **bộ cấu kiện dùng lại được**, có bốn bản thiết kế chơi được trong một thế giới: chánh điện, tam quan, tháp chuông và lầu bên hồ. Mỗi khối thuộc một công trình; UI có thể chọn xem tiến độ từng công trình. Điểm cá nhân vẫn là tổng đóng góp của người chơi.

## Các bước

1. Tách bộ sinh kiến trúc: mái cong nhiều tầng, cột, vách/cửa gỗ, bệ và lan can; mở rộng bố cục thế giới.
2. Nâng renderer: texture tự sinh, mái ngói chi tiết bằng instancing, cấu kiện ghép geometry, cảnh quan núi cây, trời và ánh sáng. Voxel va chạm và xây dựng vẫn do server quản lý.
3. Chuyển template v1 → v2 bằng transaction: ánh xạ các vị trí blueprint cũ sang ô mới cùng vật liệu; giữ placement ID, request ID, điểm, danh tính và lịch sử. Lưu bảng ánh xạ để audit. Không xóa DB.
4. Thêm lựa chọn công trình và camera toàn cảnh để nhìn rõ quần thể; giữ điều khiển góc nhìn thứ nhất.
5. Kiểm thử meshing, template/migration, hai client và persistence; kiểm tra hình ảnh trực tiếp, lưu screenshot bản mới.

## Ranh giới hiệu năng và gameplay

- Giữ chunk meshing 16³ và loại mặt khuất cho khối chính.
- Các viên ngói nhỏ, con tiện, cửa chạm và cây dùng InstancedMesh hoặc geometry ghép theo vật liệu, không tạo hàng nghìn Mesh riêng.
- Các chi tiết của khối xây chỉ hiện nếu khối tương ứng đã tồn tại; undo cập nhật lại chúng. Không phủ một model hoàn thiện lên blueprint chưa xây.
- Cảnh quan xa ngoài giới hạn đi lại chỉ là hình học nền. Va chạm và đường đi của khu vực chơi được sinh cùng template ở client/server.
- Giữ dữ liệu cũ bằng migration có version; không sửa blueprint âm thầm trên world v1.

## Hoàn thành và kiểm chứng

Cả năm giai đoạn đã triển khai. Có 6.968 khối thiết kế thuộc bốn công trình, 877 ô dành cho người chơi xây. Đã đạt 9 kiểm thử unit, 13 kiểm tra multiplayer/PostgreSQL và kiểm thử chuyển toàn bộ dữ liệu mẫu v1; build production thành công. Hai phiên trình duyệt đã xây thực tế, thấy avatar/khối của nhau, giữ đúng điểm riêng. Xem ảnh và giới hạn kiểm chứng trong [TESTING.md](TESTING.md).
