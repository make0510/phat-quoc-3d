# Bảo mật / Security

## Báo cáo / Reporting

Dùng **Security → Report a vulnerability** khi tính năng báo cáo riêng được bật. Nếu không có, mở issue chỉ xin kênh liên lạc riêng; không đăng chi tiết khai thác, key hoặc dữ liệu người chơi. / Use private vulnerability reporting when available; otherwise request a private contact channel without publishing sensitive details.

## Cấu hình / Configuration

- Bí mật chỉ ở `.env` cục bộ hoặc secret store của nơi triển khai; `.env.example` chỉ là mẫu. / Keep secrets in a local `.env` or deployment secret store.
- `pnpm run setup` tạo mật khẩu DB ngẫu nhiên và không ghi đè cấu hình có sẵn. / Setup generates a random database password and preserves existing configuration.
- Admin mặc định tắt; chỉ dùng `ADMIN_TOKEN` dài, ngẫu nhiên phía server. / Admin is disabled by default; use a strong server-side token if needed.
- Không dùng biến `VITE_*` cho bí mật. / Never use `VITE_*` for secrets.
- Nếu lộ key: thu hồi/đổi key trước, xử lý Git và liên hệ GitHub Support khi cần xóa object/cache. Xóa file ở commit mới không xóa lịch sử. / Rotate exposed credentials first; deleting a file in a new commit does not remove its history.

## Phạm vi / Scope

Các kiểm tra tự động không phải bảo đảm tuyệt đối. Game dùng danh tính khách và được thiết kế chạy localhost; triển khai Internet cần đánh giá bảo mật riêng. / Automated checks are not a guarantee. Guest identity and localhost defaults require a separate review before Internet deployment.
