# Sân đa công quả

Sân đa nằm phía tây nam Tam quan. Khi sân mở, hơn 4.000 lá đã phủ mặt đất và hàng trăm lá đang rụng. Ghé giá lấy chổi, quay về phía đám lá rồi quét. Một nhát gom tối đa 300 lá đã chạm đất, hót chứa 1.200 lá. Mỗi lá đổ vào xọt tre được một niệm A Di Đà Phật. Khi hót trống, người chơi có thể về giá trả dụng cụ.

## Các giai đoạn triển khai

1. Định vị gốc đa, giá chổi, xọt và lối đi trên mặt sân có sẵn. Dùng chung khoảng cách tương tác giữa giao diện và máy chủ.
2. Máy chủ đồng bộ theo cụm 20 lá. Mỗi 180 mili giây cây thả một cụm, kể cả khi sân đã dày lá. Khi đạt giới hạn 240 cụm tự do, các cụm cũ nhất trên sân dần nhường chỗ cho lá mới. Khi người chơi rời sân hoặc ngắt kết nối, lá còn trong hót trở lại sân.
3. Máy khách dựng cây, xọt, chổi và hoạt ảnh bằng vòng lặp Three.js hiện có. Colyseus đồng bộ lá, dụng cụ và thao tác cho người cùng phòng.
4. PostgreSQL lưu mã cụm, số lá đã đổ và người nhận. Hai người quét cùng chỗ chỉ có thể nhận những cụm riêng biệt. Máy chủ báo số niệm sau khi giao dịch thành công. Bản ghi từ các phiên bản lưu từng lá vẫn có giá trị một niệm.
5. Kiểm thử khoảng cách và hướng quét, lá đang rơi, hót đầy, hai người tranh cùng một lá, đổ hai lần, trả chổi và vào lại bằng cùng danh tính.

Lá rụng và lá trong hót là trạng thái tạm thời của sân. Sổ niệm dùng danh tính khách hiện có và tồn tại sau khi khởi động lại máy chủ. Nút trả dụng cụ và việc bước ra ngoài sân đều cho phép người chơi khác tiếp tục quét các lá còn lại.

## Camera và tốc biến

Camera toàn cảnh dùng lại OrbitControls, cùng camera và vòng vẽ Three.js của game. Kéo chuột hoặc bấm phím mũi tên để xoay. Giữ Shift và kéo để dời tâm ngắm. Cuộn dọc, chụm hai ngón hoặc dùng phím + và − để đổi khoảng cách. Lệnh điều khiển camera dừng khi mở hộp thoại hay quay về nhân vật.

Tốc biến dùng Q hoặc nút trên màn hình. Máy chủ mô phỏng quãng lướt 4,2 m trong 0,2 giây và xử lý va chạm từng đoạn tối đa 10 cm. Khi gặp vách, gốc đa hoặc mép nền, nhân vật dừng ở vị trí hợp lệ gần nhất. Mỗi lần lướt tiêu một âm đức. Nếu phía trước bị chặn ngay từ đầu, máy chủ giữ nguyên số dư. Thời gian hồi ba giây áp dụng cho các phiên cùng danh tính ở cả hai khu.
