# Phật Quốc 3D

[English](README.en.md) · [Hướng dẫn chơi](docs/GAME-GUIDE.vi.md) · [Đóng góp](CONTRIBUTING.md) · [Bảo mật](SECURITY.md)

**Tác giả / chủ dự án: [make0510](https://github.com/make0510).**

Thế giới chùa 3D cho phép cộng đồng cùng xây công trình, tham quan, làm công quả, điều khiển phương tiện và nghe lời kệ. Tiến độ được lưu trong PostgreSQL; nhiều người có thể cùng tham gia qua Colyseus.

Bản công khai dùng **nhân vật mẫu hư cấu**. Không bao gồm ảnh cá nhân, dữ liệu quét khuôn mặt, cơ sở dữ liệu người chơi hay cấu hình riêng của tác giả. Bản game gốc trên máy tác giả được giữ riêng.

## Công nghệ

TypeScript · Three.js · Vite · Node.js · Colyseus · PostgreSQL 17. Phiên bản ứng dụng: **0.4.1**. Dùng lockfile pnpm để tái lập dependency.

## Cài đặt và khởi chạy

Yêu cầu Node.js **22.12 trở lên** (khuyến nghị Node 24), pnpm **11.25.0**, Git và trình duyệt có WebGL2. Cần mạng khi cài thư viện. Không cần API key ElevenLabs/HeyGen để chơi.

```sh
git clone https://github.com/make0510/phat-quoc-3d.git
cd phat-quoc-3d
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm run setup
pnpm dev
```

Mở **http://localhost:5173**. `pnpm run setup` tạo `.env` với mật khẩu database ngẫu nhiên, chỉ đọc/ghi bởi chủ tài khoản trên hệ điều hành hỗ trợ. File đã có sẽ không bị ghi đè. Không đưa `.env` lên GitHub.

PostgreSQL native chạy ở `127.0.0.1:55432`, server ở `127.0.0.1:2567`. Dữ liệu nằm trong `.data/postgres/`. Đổi `LOCAL_DATABASE_PORT` và `PORT` trong `.env` nếu máy đang chạy một bản khác. Dừng bằng **Ctrl+C**; không xóa `.data` khi muốn giữ tiến độ.

PostgreSQL native cần binary phù hợp hệ điều hành và không chạy dưới tài khoản root. Nếu không tương thích, dùng PostgreSQL ngoài hoặc Docker:

```sh
pnpm run setup
docker compose up -d
# Trong .env, đặt DATABASE_URL với user, mật khẩu riêng và cổng PostgreSQL của bạn.
pnpm dev
```

## Kiểm tra và bản build

```sh
pnpm run security:check
pnpm typecheck
pnpm test
pnpm build
pnpm test:integration
pnpm test:publication
pnpm test:migration
```

Các bài kiểm tra tích hợp tạo database tạm riêng; không dùng dữ liệu chơi thật. Xem [kiểm thử](docs/TESTING.md). Để chạy bản build, cấu hình `DATABASE_URL` trong `.env` rồi `pnpm start`. Build ứng dụng macOS: `pnpm app:build` (cần công cụ phát triển macOS).

## Phát triển cộng đồng

- `main`: bản đã kiểm tra, dùng làm mốc ổn định.
- `dev`: tích hợp thay đổi đang phát triển.
- Fork kho, tạo nhánh tính năng, gửi Pull Request vào `dev`; chủ dự án xem xét trước khi đưa vào `main`.
- Không gửi key, ảnh người thật, dữ liệu người chơi hoặc tài nguyên chưa có quyền phân phối. Xem [CONTRIBUTING.md](CONTRIBUTING.md).

Repo Public cho phép xem mã và đề xuất thay đổi; không cấp cho người ngoài quyền ghi trực tiếp vào kho của tác giả.

## Quyền sở hữu và tài nguyên

Chưa chọn giấy phép mã nguồn. **Không cấp thêm quyền thương mại hóa hay phân phối lại nội dung do chủ dự án sở hữu.** Những quyền áp dụng theo pháp luật và điều khoản GitHub không bị thay đổi bởi thông báo này. Các tài nguyên bên thứ ba giữ giấy phép riêng, không thuộc tuyên bố độc quyền của dự án.

Xem [RIGHTS.md](RIGHTS.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) và [bảng nguồn tài nguyên](docs/ASSET-RIGHTS.md). Mã công khai hiện là *source available*, chưa được công bố là phần mềm nguồn mở theo một giấy phép OSI.

## Phạm vi bảo mật

Đây là game chạy cục bộ; không mặc nhiên là dịch vụ production an toàn trên Internet. Mặc định chỉ lắng nghe localhost; quản trị bị tắt khi `ADMIN_TOKEN` rỗng. Khi triển khai Internet cần đánh giá HTTPS/WSS, xác thực, CORS, sao lưu, hạn mức và cập nhật dependency. Không đặt bí mật trong biến `VITE_*` vì các biến này có thể đi vào trình duyệt.
