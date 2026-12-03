# App macOS nhỏ để mở game

## Mở và chơi

- macOS có thể hỏi quyền truy cập **Documents** ở lần mở đầu hoặc sau khi thay ứng dụng. Phật Quốc 3D đọc thư mục dự án và thế giới PostgreSQL đã lưu ở đó. Cửa sổ game tiếp tục chờ và tự mở chùa sau khi bạn chọn **Cho phép**.
- Trong **⚙ Cài đặt**, chọn **Thấy nhân vật** (mặc định) hoặc **Góc nhìn thứ nhất** với hai tay. V chỉ đổi toàn cảnh/chế độ chơi, giữ nguyên lựa chọn đã lưu.
- Nhấp đúp **Phật Quốc 3D.app** ngoài Desktop. Bấm **Vào Tham Quan** để khám phá chùa đã hoàn thiện, hoặc **Công Trình** để vào khu xây dựng. Cổng chỉ khu nằm bên phải sân trước, có thể đến gần rồi nhấn **F**. Tại Công Trình, chọn công trình và bấm **Tự Động** để nhân vật tự đi xây từng viên liên tiếp. Bấm **Dừng lại** khi muốn nghỉ. Bạn cũng có thể tự điều khiển và đặt gạch.
- Nút **Âm thanh** mở chọn giọng nam/nữ, nghe thử và hai công tắc riêng. Nút nốt nhạc tắt/bật mọi âm thanh.
- **WASD** đi, **Space** nhảy. Giữ hướng tiến khi sát vật cản thấp rồi nhấn **Space** hoặc **Nhảy / Leo** để trèo. Giữ chuột phải hoặc phím mũi tên để nhìn. Nhấp trái đặt gạch. Xưởng tự do: **E** chọn, **R** xoay, **X** gỡ.
- Bấm **Reels 16:9** hoặc **P** để chơi trong khung ngang. Dùng **Góc nhìn** để xem toàn thân hoặc hai tay. **Ẩn nút** ở ngoài khung cho phép quay sạch bằng OBS, **Hiện nút** mở lại bộ điều khiển.
- **Cmd+F** toàn màn hình; **Cmd+B** mở thêm trong trình duyệt. App dùng `http://localhost:5173`; có thể mở origin `http://127.0.0.1:5173` để thử người thứ hai.
- Đóng cửa sổ hoặc **Cmd+Q** để thoát. Chờ app đóng dữ liệu an toàn; không cần tự tắt Terminal. Giữ app mở khi người khác còn chơi trong thế giới do app khởi động.
- Mở app lần nữa tiếp tục thế giới cũ. Bạn có thể kéo biểu tượng app vào Dock để mở nhanh.
- Giữ thư mục `/path/to/phat-quoc-3d` và Node đang có trên máy. App nhỏ dùng lại những thành phần này.

## Tham quan và chọn dụng cụ

Bấm **Công trình** hoặc **M**, chọn ảnh rồi kéo để xem các mặt của công trình. Cuộn để tiến gần hoặc lùi xa. **Ghé thăm** đưa nhân vật đến lối vào. Chọn **Dụng cụ** hoặc **T** để đổi giữa búa, bay, vồ và chổi miết mạch. Trong Reels, hai mục này nằm trong **Danh mục** ngoài khung quay. Ở Pháp đường Tịnh Âm, nút **Nghe kinh** mở hai bài Pháp Cú tiếng Việt.

Trong **Đi chơi**, chọn **Nhà xe phía Nam** rồi đi đến chiếc xe muốn lái. Phím **F** lên hoặc xuống, **W/S** tăng ga hoặc lùi, **A/D** đánh lái, **Space** phanh. Giữ **Shift** khi đi bộ để chạy. **Vào chánh điện** đưa bạn đến gian thờ. Đứng gần chuông hoặc mõ và bấm **G** để thỉnh.

## Build lại

`pnpm app:build` hoặc `npm run app:build` trên macOS có Command Line Tools. Kết quả ở `dist/macos/Phật Quốc 3D.app`. Khi di chuyển thư mục dự án hoặc đổi đường dẫn Node, build lại rồi thay bản .app ngoài Desktop. App được ký ad-hoc cục bộ, chưa notarize/phân phối sang máy khác.

Nhật ký ở `.data/desktop.log`; menu **Trò chơi → Xem nhật ký khởi động** mở vị trí này. Khi app sở hữu server, CLI admin dùng `PORT=5173`. Nếu dev server đang chạy, app nhận diện và dùng lại, rồi không dừng dev server khi thoát.

## Kế hoạch trước khi triển khai

1. Dùng Swift/AppKit + WKWebView như app An Nhiên Live trên máy; không đóng gói thêm Chromium. Tạo biểu tượng hoa sen và cửa sổ game riêng.
2. App tìm thư mục dự án/Node từ cấu hình được tạo khi build. Chạy bản production ở localhost:5173 và PostgreSQL hiện có, không mở Terminal.
3. Nhận diện server đang chạy bằng health marker riêng trước khi dùng lại; chỉ dừng tiến trình do app sở hữu. Đóng cửa sổ hoặc Cmd+Q: đóng game trước, PostgreSQL sau. Theo dõi parent để dọn server khi app gặp sự cố.
4. Build app trong dự án, kiểm tra mở/chơi/thoát/mở lại và không chạy trùng; sau đó chép app đã kiểm tra ra Desktop.

## Phạm vi

Đây là launcher nhẹ dành cho máy Mac này, dùng mã game, Node và database đang có. Không phải bộ cài độc lập để gửi sang máy khác. Giữ nguyên thư mục dự án và runtime Node; có thể di chuyển riêng file .app. Dữ liệu thế giới vẫn ở `.data/postgres` của dự án. Danh tính khách của cửa sổ app được lưu riêng với trình duyệt.

WKWebView dùng API công khai theo [Apple](https://developer.apple.com/documentation/WebKit/WKUIDelegate). Nếu không có Pointer Lock, game dùng giữ chuột phải hoặc phím mũi tên để nhìn. Menu app có đường mở trong trình duyệt.
