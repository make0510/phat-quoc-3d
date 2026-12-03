# Phật Quốc 3D

Hướng dẫn thao tác trong game. Cài đặt mới theo [README](../README.md); bản công khai dùng nhân vật mẫu và không kèm app đã cài trên Desktop của tác giả.

Khu Tham Quan mở sẵn tám công trình, cùng nhà xe, sân chơi, hai nơi nghe kinh và gian thờ. Chọn **Công Trình** để vào thế giới xây dựng chung và góp gạch. Mỗi viên gạch được máy chủ ghi vào PostgreSQL sẽ cộng một điểm cho người đặt. Mở lại game để tiếp tục từ những gì cộng đồng đã dựng.

TypeScript · Three.js · Vite · Node.js · Colyseus 0.16 · PostgreSQL 17.

Có thêm **Xưởng tự do**: 12 loại cấu kiện trên lưới **25 cm**, chọn từng viên để tự ghép kiến trúc, xoay 90°, xem trước, đặt và gỡ phần của mình. Xưởng cùng multiplayer và database với các công trình của cộng đồng.

## Hai khu của thế giới

**Công Trình** cho phép cộng đồng góp gạch theo bản thiết kế. **Tham Quan** mở cửa tám di tích của đợt đầu. Hiên kinh Từ Tâm là công trình mới ở sân Tây. Khi xây xong và được quản trị viên duyệt, hiên xuất hiện cho người đang tham quan và mở hoạt động nghe kinh. [Cách duyệt công trình trên localhost](PUBLICATION.md)

## Sân đa công quả và điều khiển trên Mac

Chọn **Đi chơi → Sân đa công quả**. Tới giá tre bấm **F** để lấy chổi và hót rác. Dưới tán đa luôn có lá rơi. Quay về phía đám lá rồi nhấp trái, bấm **J** hoặc chọn **Quét lá**. Mỗi nhát gom tối đa **300 lá**, hót chứa **1.200 lá**. Mang hót tới xọt, bấm **F** hoặc **Đổ vào xọt** để nhận một niệm A Di Đà Phật cho mỗi lá. Về giá bấm **R** để trả bộ dụng cụ khi hót trống.

Trong **Ngắm toàn cảnh**, kéo chuột hoặc dùng các phím mũi tên để xoay, cuộn hoặc bấm **+ / −** để xem gần và xa. Khi đi bộ, bấm **Q** hoặc **Tốc biến** để lướt về phía trước. Ba niệm từ gạch đã xây và lá đã quét tích được một âm đức. Một lần tốc biến dùng một âm đức, hiện **−1 Dương đức**. Bạn xem số dư trong **Cài đặt → Sổ công đức**.

## Chạy ngay trên máy này (macOS)

Cách dễ nhất: nhấp đúp **Phật Quốc 3D.app** ngoài Desktop. App tự khởi động game và PostgreSQL trong cửa sổ riêng, không cần Terminal. Đóng cửa sổ hoặc **Cmd+Q** để thoát an toàn; công trình vẫn được lưu. Có thể kéo app vào Dock. Giữ nguyên thư mục dự án và Node trên máy. Xem [hướng dẫn app Mac](DESKTOP-APP.md).

Mở file **`Chay-Phat-Quoc.command`** trong thư mục dự án, hoặc chạy:

```sh
cd "/path/to/phat-quoc-3d"
./Chay-Phat-Quoc.command
```

Sau đó mở **http://localhost:5173** bằng Chrome, Edge hoặc Firefox. Script dùng Node đã cài hoặc Node đi kèm Codex, khởi động PostgreSQL thật và cả hai phần server/client. Nhấn **Ctrl+C** để dừng. Lần đầu tạo DB có thể mất vài giây.

## Cài mới trên máy khác

Yêu cầu **Node.js 22.12+ hoặc 24 LTS**, trình duyệt desktop hỗ trợ WebGL2, khoảng 400 MB đĩa trống. Không cần Docker để chạy cách mặc định. Cần mạng trong lúc cài dependency; khi chơi, font và hình ảnh đã nằm trong dự án.

```sh
# Cách có lockfile, khuyến nghị
npx pnpm@11.25.0 install --frozen-lockfile
npx pnpm@11.25.0 run setup
npx pnpm@11.25.0 dev
```

Nếu chỉ dùng npm:

```sh
npm install
npm run dev
```

`pnpm-lock.yaml` là lockfile chuẩn để tái lập đúng phiên bản đã kiểm thử. npm sẽ tự tạo lockfile của nó. Khi dùng pnpm khác phiên bản và bị hỏi approve-builds, cho phép esbuild, msgpackr-extract và gói `@embedded-postgres` đúng hệ điều hành. Cấu hình đã cho phép các gói này trong `pnpm-workspace.yaml`.

Mặc định `npm run dev` khởi động PostgreSQL 17 native ở `127.0.0.1:55432`, game server ở `127.0.0.1:2567`, Vite ở `127.0.0.1:5173`. Database nằm trong **`.data/postgres/`** và **không bị xóa khi tắt game**. Đây là PostgreSQL thật, không dùng database giả lập hoặc lưu world trong localStorage.

Nếu hệ điều hành không có binary PostgreSQL tương thích, dùng Docker/system PostgreSQL theo phần bên dưới. Không chạy bản native bằng tài khoản root.

## Đi chơi, lái xe và thăm chánh điện

Mở **Đi chơi → Nhà xe phía Nam** để đến sân đỗ. Đi tới một chiếc xe rồi bấm **Lái xe**, **Lên xe đạp** hoặc phím **F**. Nhà xe có sedan, SUV, xe đưa đón, bán tải, hai kiểu siêu xe tự thiết kế và hai xe đạp. Dùng **W/S** để tăng ga hoặc lùi, **A/D** đánh lái, **Space** phanh và **F** xuống. Trên màn hình cảm ứng, dùng cần trái và các nút **Phanh**, **Xuống xe**. Xe có thể đi đường vòng ngắn qua vườn hoặc đường ngoài bao quanh chùa. Khi hai người cùng muốn lên một xe, máy chủ chỉ dành ghế lái cho một người. Xe trở về bãi sau khi khởi động lại máy chủ.

Khi đi bộ, giữ **Shift** để chạy hoặc bật nút **Chạy** cạnh cần trái. Tại **Sân chơi Đồng Tâm**, nhảy lần lượt từ bục cờ xanh đến cờ vàng. Cả bảy bục, xích đu và cầu trượt đều có sẵn ở khu Tham Quan. Đến cạnh ghế xích đu hoặc lên thang đến đầu máng trượt, bấm nút hiện ra hay phím **F** để chơi. Máng trượt đưa người về bãi cỏ.

Chọn **Đi chơi → Vào chánh điện** để vào thăm gian thờ. Khi lại gần chuông hoặc mõ, bấm nút hiện trên màn hình hoặc phím **G**. Người chơi ở gần cũng nghe được. **Pháp đường Tịnh Âm** và **Vườn nghe kinh** có hai bài diễn ý Pháp Cú để chọn nghe.

## Chơi đơn giản bằng nút Tự Động

Vào **Công Trình**, chọn công trình ở thanh trên rồi bấm **Tự Động** một lần. Game kết nối, nhân vật đi đến ô còn thiếu, đứng vào vị trí rồi thao tác bằng dụng cụ đang cầm. Sau mỗi viên được lưu, bạn nhận **1 điểm** và nhân vật tự tìm ô tiếp theo. Camera theo nhân vật cả khi lên cầu thang và giàn giáo.

Bấm **Dừng lại** khi muốn nghỉ. Nhấn Esc cũng dừng việc xây. Chọn **Tự tay xây** để dùng lại cần trái trên màn hình cảm ứng. Nếu dùng bàn phím, bạn có thể nhấn WASD để tự đi. Khi công trình hoàn tất hoặc đường đi tiếp bị chặn quá lâu, nhân vật dừng và game hiện lý do. Mở lại game để chơi tiếp từ công trình đã lưu. Bấm **Tự Động** nếu muốn bắt đầu một đợt xây mới. Trong xưởng tự do, bạn tự chọn và ghép cấu kiện.

Bấm **Âm thanh** để chọn **Giọng nam / Giọng nữ**, nghe thử hoặc tắt riêng lời niệm/tiếng thao tác. Nút nốt nhạc bên cạnh tắt/bật toàn bộ âm thanh ngay. Hai bản “A Di Đà Phật” và các âm va chạm/bước chân do ElevenLabs tạo đã nằm trong app; khi chơi không cần mạng đến ElevenLabs hay API key. Cấu hình âm thanh được nhớ cho lần sau. Xem [nguồn âm và cách phát](AUDIO.md).

## Cách chơi

1. Nhập tên rồi bấm **Vào Tham Quan**. Chùa, nhà xe và các trò chơi đã có sẵn. Chọn **Công Trình** để xây bằng tay hoặc dùng Tự Động. Bấm **Về Tham Quan** để trở lại chùa. Bạn cũng có thể đi đến biển chỉ khu bên phải sân trước rồi nhấn **F** để qua cổng.
2. Mặc định góc nhìn thứ ba để thấy nhân vật đi và xây. Chọn **⚙ Cài đặt → Góc nhìn thứ nhất** nếu muốn nhìn qua mắt với hai tay chuyển động; lựa chọn được lưu trên máy. Dùng **W A S D** di chuyển; **chuột** nhìn quanh; **Space** nhảy. Phím mũi tên cũng xoay camera.
3. Tiến về chánh điện, ngắm khối trong suốt. **Viền vàng** là ô hợp lệ; **nhấp trái** để xây. Vật liệu do bản thiết kế chọn.
4. Mỗi viên gạch lưu thành công cộng **1 điểm** cho người đặt, phát hoa sen và dòng **“Nam Mô A Di Đà Phật”**. Không cộng điểm cho phần đã xây sẵn.
5. Bấm **Công trình** hoặc **M** để xem ảnh tám địa điểm. Chọn ảnh để ngắm, kéo chuột để xoay, cuộn hoặc chụm hai ngón để thay đổi khoảng cách. Dùng nút ↓/↑ hoặc giữ F/R để hạ và nâng máy quay. Trên Mac có thể giữ Option và cuộn. Nhấp đúp vào thân hoặc bánh xe để ngắm gần, rồi kéo chuột để xoay quanh điểm đã chọn. Bấm **Ghé thăm** để đưa nhân vật tới lối vào. **V** đổi góc toàn cảnh và góc chơi, **B** bật bản thiết kế, **H** mở hướng dẫn.
   
   Bấm **Dụng cụ** hoặc **T** để chọn búa xây, bay xây, vồ gỗ hoặc chổi miết mạch. Nhấp khi ngắm vào khoảng trống cũng làm tay vung dụng cụ. Người đứng gần có thể nhìn thấy động tác.
   
   Chọn **Pháp đường Tịnh Âm → Nghe kinh** để nghe một trong hai bài diễn ý Kinh Pháp Cú. Có thể chọn bài, tua, tạm dừng và chỉnh âm lượng.
6. Mỗi công trình có cầu thang giàn giáo: bên phải chánh điện/lầu sen/tam quan, bên trái tháp chuông. Giữ **W + Space** để đi và nhảy lên từng bậc tiếp cận phần mái. Tầm xây là 7,5 khối; phải có điểm tựa, không bị vật cản và không có người đứng trong ô.

**Điều khiển bằng hai tay.** Trên màn hình cảm ứng, kéo cần trái một đoạn ngắn để đi chậm hoặc đẩy sát vành để đi nhanh. Vuốt vùng cảnh trống bên phải để nhìn quanh. Có thể vừa đi vừa xoay, nhấn **Nhảy** để lên bậc và chạm **Xây** khi ô có viền sáng. Trong xưởng, mở **Bộ khối** để đổi cấu kiện, xoay hoặc chọn **Gỡ của mình**. Nút **Ⅱ** tạm nghỉ và thả cần.

Trên Mac hoặc PC, đánh dấu **Nút trên màn hình** ở màn hình vào chùa để dùng cùng bố cục bằng chuột hoặc bàn rê. Trong **Cài đặt**, có thể chọn lại bộ điều khiển, chỉnh độ nhạy xoay và bật tắt bản thiết kế. Nếu chơi bằng chuột mà trình duyệt không khóa con trỏ, giữ chuột phải để nhìn quanh. Trong khung Reels ngang, các nút luôn sẵn có khi vào chơi. Dùng **Ẩn nút** để quay cảnh sạch. Trên điện thoại, mở địa chỉ máy chủ game mà điện thoại truy cập được. Địa chỉ localhost của app Mac chỉ dành cho chính máy Mac.

Bảng tiến độ tính **khối xây sẵn + khối cộng đồng xây / tổng thiết kế của công trình đang chọn**. Điểm cá nhân chỉ tính khối đã đặt và chưa bị hoàn tác. Công Trình có **1.000 vị trí trong đợt đầu** để cộng đồng hoàn thiện, gồm 877 vị trí trong bốn công trình đầu và 123 vị trí tại Chùa Liên Hoa, Chùa Trúc Lâm, Pháp đường Tịnh Âm và Sân chơi Đồng Tâm. Điểm của bạn được cộng chung trên cả quần thể. Vị trí xây đầu tiên ở cột đèn bên phải lối lên chánh điện.

## Quay Facebook Reels hoặc TikTok

Bấm **Reels 16:9** ở góc trên bên phải, cạnh **Cài đặt**, hoặc nhấn **P** ngay khi đang điều khiển nhân vật. Điện thoại có thể xoay ngang để nhìn rõ nhân vật và dùng hai ngón cái điều khiển. Game đặt khung ngang giữa cửa sổ, với bộ điều khiển gọn bên trong khung. Nếu chưa vào chơi, chọn **Vào Tham Quan** ở thanh ngoài khung. Nút **Thoát Reels** và phím **P** đưa bạn về màn hình chơi.

- **Quay công trình.** Dùng **Danh mục** ngoài khung để chọn công trình, dụng cụ hoặc xưởng ngay trong Reels. Góc toàn cảnh tự lùi để lấy trọn công trình. Khi đã vào chơi, nhấn **V** để chuyển giữa toàn cảnh và góc nhìn nhân vật.
- **Quay nhân vật xây.** Dùng cần bên trái để đi, vuốt bên phải để nhìn và chạm **Nhảy** hoặc **Xây**. Trên máy tính, WASD, chuột và Space cũng điều khiển được nhân vật. Nút **Góc nhìn** đổi giữa thấy toàn thân và thấy hai tay. Nút hình nốt nhạc bật hoặc tắt âm thanh. Trong xưởng, chọn cấu kiện ở danh sách rồi dùng **Xoay** hoặc **Gỡ**.
- **Quay tự động.** Bấm **Tự Động** trong khung ngang để nhân vật đi và xây liên tục. Khi muốn quay riêng cảnh game, nhấn **Ẩn nút** ở viền tối. Việc xây vẫn tiếp tục trong lúc các nút ẩn. Bấm **Hiện nút** rồi **Dừng lại** để kết thúc.
- **Chỗ cho phụ đề.** Camera toàn cảnh dành khoảng 13% ở dưới và 6% ở hai bên cho chữ và các nút của nền tảng. Có thể đặt phụ đề trên video sau khi quay.

### Thiết lập OBS

1. Mở **Settings → Video**, đặt cả **Base (Canvas) Resolution** và **Output (Scaled) Resolution** thành **1920 × 1080**. Bắt đầu ở 30 FPS, chọn 60 FPS nếu máy giữ được tốc độ đó. [Thiết lập OBS Studio](https://obsproject.com/kb/OBS-Studio-Overview)
2. Thêm nguồn bắt cửa sổ đang chơi. Trên macOS 13 trở lên, chọn **macOS Screen Capture → Window Capture** rồi chọn cửa sổ **Phật Quốc 3D** hoặc trình duyệt. Có thể tắt **Show Cursor** để ẩn con trỏ khi quay. [Nguồn quay cửa sổ trên macOS](https://obsproject.com/kb/macos-screen-capture-source)
3. Trong khung xem trước của OBS, giữ **Option** trên Mac hoặc **Alt** trên Windows và kéo các cạnh để cắt sát bốn mép hình game, bỏ cả nền tối và thanh tiêu đề. Chọn **Transform → Fit to Screen**, rồi bấm **Start Recording**. Giữ nguyên kích thước cửa sổ game trong lượt quay. [Cắt và căn nguồn trong OBS](https://obsproject.com/kb/Sources-Guide)

Game dựng tối đa **1920 × 1080 pixel** cho vùng quay. Để có đủ chi tiết gốc, riêng phần hình ngang cần đạt ít nhất 1920 × 1080 pixel màn hình, chẳng hạn 960 × 540 điểm trên màn Retina 2×. Nếu cửa sổ nhỏ hơn, OBS vẫn xuất được video 1920 × 1080 bằng cách phóng hình lên.

## Thử multiplayer bằng hai trình duyệt

- Mở `http://localhost:5173` ở Chrome và Firefox/Edge; đặt hai tên khác nhau.
- Hoặc mở một cửa sổ thường và một cửa sổ ẩn danh.
- Hoặc thử hai origin `http://localhost:5173` và `http://127.0.0.1:5173` để có hai danh tính riêng ngay trong cùng trình duyệt.
- Hai người sẽ hiện trên danh sách, thấy nhân vật và trang phục đã chọn, thấy vị trí/hướng di chuyển và các khối mới theo thời gian thực.
- Mỗi khu có tối đa **16 kết nối**. Hai người muốn nhìn thấy nhau cần vào cùng khu. Khi một khu đầy, người chơi mới được báo để thử lại sau.

Để chơi trên điện thoại trong cùng Wi-Fi, thoát bản Mac đang chạy, mở Terminal ở thư mục dự án, chạy `pnpm build` rồi `HOST=0.0.0.0 pnpm dev`. Từ điện thoại, mở `http://<IP-Wi-Fi-của-Mac>:2567` để dùng bản đã biên dịch. Có thể xem IP tại Cài đặt hệ thống → Wi-Fi → Chi tiết → TCP/IP. Chọn **Reels 16:9** và xoay ngang điện thoại. Ctrl+C trên Mac kết thúc phiên chia sẻ.

Hai tab cùng trình duyệt và cùng origin chia sẻ danh tính khách. Token khách trong localStorage giữ đóng góp qua lần truy cập sau. Xóa dữ liệu trình duyệt làm mất danh tính đó; công trình vẫn tồn tại trên server. Tên hiện có thuộc danh tính đã lưu, không phải đăng nhập tài khoản.

## Xưởng tự do — ghép từ các cấu kiện nhỏ

1. Bấm **Xưởng tự do** trên thanh phía trên. Chọn một cấu kiện rồi bấm **Vào xưởng để xây → Bắt đầu xây**. Nếu đang chơi, máy chủ đưa bạn đến lối vào xưởng; bấm **Trở lại Công Trình** hoặc nút trong bộ khối để đi tiếp. Đổi giữa chùa/xưởng có thời gian chờ 2 giây.
2. Đi vài bước vào sân kẻ ô. Ngắm mặt đất hoặc mặt một cấu kiện đã xây; bóng **xanh** là đặt được, **đỏ** báo vị trí không hợp lệ. **Nhấp trái** để đặt. Mỗi bước căn vị trí là 0,25 m.
3. **E** mở/cất bộ khối; các nhóm Nền & gạch, Gỗ, Mái & nét lọc catalog. Cuộn phần thẻ để xem đủ 12 loại. **1–6** chọn nhanh sáu loại đầu. **R** xoay 90°; kích thước đang chọn hiển thị trong bảng.
4. **X** bật/tắt chế độ gỡ. Ngắm và nhấp một cấu kiện do bạn đặt để gỡ cả cấu kiện đó. Mỗi lần đặt được xác nhận +1 điểm; gỡ -1 điểm, nên gỡ rồi đặt lại không tăng điểm ròng. Người chơi không gỡ được cấu kiện của người khác.
5. Dùng **V** xem toàn cảnh hoặc trở lại nhân vật. Chọn một công trình trong danh mục để quay về chế độ xây theo bản thiết kế.

| Nhóm | Cấu kiện và kích thước (rộng × cao × sâu) |
|---|---|
| Nền & gạch | Gạch nhỏ 0,5 × 0,25 × 0,25 m; đá vuông 0,5 m; phiến đá 1 × 0,25 × 1 m; bậc thang 1 m với bốn bậc 25 cm |
| Khung gỗ | Dầm 1 × 0,25 × 0,25 m; đốt cột 0,5 × 1 × 0,5 m; vách gỗ và cửa ô thoáng 1 × 1 × 0,25 m |
| Mái & trang trí | Ngói dốc 1 × 0,5 × 1 m; mái cong 1 × 0,75 × 1 m; lan can và đầu đao 1 × 1 × 0,25 m |

Các đoạn mái/đầu đao có dáng bậc nhỏ trên lưới voxel, có thể xoay và ghép thành mái lớn. Xưởng có vùng xây 26 × 22 m, cao tối đa 16 m trên mặt sân và giới hạn 2.500 cấu kiện đang tồn tại. Phải có điểm tựa, trong tầm 7,5 m, không che lấp người chơi hoặc đè lên ô đã có. Dùng bậc thang tự ghép để lên cao. Gỡ không tự làm sập các cấu kiện phía trên.



## PostgreSQL Docker hoặc database có sẵn

```sh
docker compose up -d postgres
cp .env.example .env
```

Trong `.env`, bật:

```dotenv
DATABASE_URL=postgres://phatquoc:YOUR_PRIVATE_PASSWORD@127.0.0.1:5432/phatquoc
```

Sau đó `npm run dev`. Khi có `DATABASE_URL`, launcher không tạo PostgreSQL native. Migrations chạy tự động; cần quyền tạo bảng trong database của dự án. Docker lưu dữ liệu ở volume `phatquoc_data`. Không dùng `docker compose down -v` nếu muốn giữ công trình.

Để sao lưu native đơn giản, dừng game rồi sao chép nguyên thư mục `.data/postgres`. Với server đang chạy, dùng `pg_dump` thay vì sao chép data directory. Dữ liệu PostgreSQL native gắn với major version; không thay PostgreSQL 17 bằng major khác trên cùng thư mục.

## Lịch sử và hoàn tác cho quản trị viên

Đặt một chuỗi ngẫu nhiên dài trong **`ADMIN_TOKEN`** của `.env`, rồi khởi động lại server. Có thể tự sinh bằng `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Không đưa token vào client hoặc biến `VITE_*`; `.env` đã bị Git bỏ qua. Nếu không đặt token, API admin bị tắt.

```sh
npm run admin -- history
npm run admin -- history 2026-11-09T00:00:00.000Z
npm run admin -- undo <placement-id> "Đặt nhầm theo yêu cầu kiểm tra"
npm run admin -- workshop-history
npm run admin -- workshop-undo <piece-id> "Hoàn tác cấu kiện trong xưởng"
```

History trả 100 thao tác gần nhất; dùng thời gian `created_at` cuối trang làm tham số `before` để đọc trang tiếp. Undo xóa đúng viên gạch, giảm đúng một điểm của người đặt, cập nhật tất cả client, giữ lịch sử ban đầu và ghi lý do audit. Undo lại cùng ID bị từ chối. Không tự xóa các block phía trên; admin có thể hoàn tác chúng riêng.

`workshop-history [before-ISO]` đọc lịch sử cấu kiện, bao gồm hướng xoay, người đặt, người gỡ và lý do. `workshop-undo` dùng cùng ADMIN_TOKEN, gỡ cấu kiện và giảm điểm trong một transaction. Cả hai API admin đều bị tắt nếu thiếu token.

## Kiểm thử và build

```sh
npm run typecheck
npm test
npm run test:integration
npm run test:migration
npm run build
```

- Unit kiểm tra thế giới, meshing, va chạm, raycast, blueprint và validation.
- Integration tự tạo PostgreSQL thử nghiệm riêng trên cổng **55433**, server thử trên **2568**, hai SDK client thật; kiểm tra cạnh tranh, chống gian lận, rollback khi lỗi DB, restart, điểm và admin undo. Dữ liệu thử được dọn sau khi chạy. Không tác động DB chơi ở 55432.
- Migration test dùng PostgreSQL riêng ở **55434**, chuyển toàn bộ 416 vị trí v1 (gồm cả lịch sử đã undo), kiểm tra không mất điểm/danh tính, không chạy lặp và vẫn hoàn tác được.
- `npm run build` xuất client ở `dist/client/`, server và SQL migration ở `dist/server/`.
- Báo cáo chi tiết: [docs/TESTING.md](TESTING.md).

Chạy production local với PostgreSQL đang chạy và `DATABASE_URL` đã có trong `.env`:

```sh
npm run build
npm start
```

Mở **http://localhost:2567**; Node phục vụ cả client build và WebSocket, không cần Vite. Nếu muốn dùng native DB riêng, chạy `npm run db:local` ở terminal khác và đặt `DATABASE_URL=postgres://phatquoc:YOUR_PRIVATE_PASSWORD@127.0.0.1:55432/phatquoc` trong `.env`.

## Kiến trúc và phạm vi

Xem [kiến trúc](ARCHITECTURE.md), [kế hoạch MVP](PLAN.md) và [kế hoạch nâng cấp hình ảnh](VISUAL-UPGRADE.md), được tạo trước phần mã tương ứng.

```text
client/             Three.js, UI, input, network, hiệu ứng
shared/             thế giới, blueprint, vật lý, meshing, quy tắc đặt gạch
server/             Colyseus room, HTTP, auth, WorldService, repository
server/migrations/  bảng world/players/contributions/blocks/placements/audit
scripts/            launcher, native PostgreSQL, CLI quản trị
tests/              unit + hai client và PostgreSQL thật
```

Chunk 16³, một geometry cho các mặt lộ ra trong mỗi chunk; không tạo mesh riêng cho voxel. Đặt/undo chỉ dựng lại chunk thay đổi và các chunk sát biên. Client gửi input; server mô phỏng vị trí. Client chỉ dự đoán để cảm giác điều khiển mượt hơn. Vật liệu, vị trí xây hợp lệ và điểm đều do máy chủ xác nhận. Transaction + UNIQUE coordinate/request ID ngăn trùng gạch/điểm; rate limit và giới hạn payload chặn spam cơ bản.

MVP có một thế giới, một tiến trình sở hữu world (khóa PostgreSQL ngăn tiến trình thứ hai). Chưa có tài khoản, RBAC, hệ thống đạo tràng, niệm Phật chủ động, nhiều thế giới độc lập, bảo vệ chống bot/Sybil đầy đủ hoặc load test 16 người. Những module này có điểm mở rộng trong kiến trúc. Trước khi đưa ra Internet cần TLS, tài khoản, giới hạn kết nối ở proxy và vận hành database/backup. Bản hiện tại bind localhost.

Sửa client được Vite cập nhật tự động. **Sửa `server/` hoặc `shared/` cần khởi động lại `npm run dev`** để server/client dùng cùng quy tắc. Không đổi blueprint trên database đang có dữ liệu nếu chưa có migration/version mới.

## Bộ kiến trúc và nâng cấp dữ liệu

Bộ cấu kiện trong `shared/architecture.ts` dùng lại mái cong nhiều tầng, cột, cửa lưới và lan can cho tám thiết kế. Ngói nhỏ, con tiện và cây dùng instancing theo hình học/vật liệu; mỗi chi tiết xây có voxel chủ, chỉ hiện khi voxel đã được xác nhận. Texture gỗ, đá, gạch và họa tiết được vẽ bằng code. `shared/workshop.ts` bổ sung catalog 12 cấu kiện và lưới 25 cm cho xưởng xây tự do. Renderer của xưởng cũng ghép mặt theo chunk, loại mặt khuất; không tạo Mesh riêng cho từng viên nhỏ.

Schema `002_workshop.sql` thêm lịch sử và các ô chiếm chỗ của xưởng, chạy tự động và không thay tọa độ blueprint v2. Hình dạng, góc xoay, người đặt và điểm được PostgreSQL lưu; mọi event dùng chung world revision với các công trình cũ.

Launcher tự chuyển template **v1 → v2** trong một transaction. Mỗi vị trí cũ ánh xạ sang đúng một vị trí mới cùng vật liệu; giữ danh tính, điểm, placement ID, request ID và trạng thái/lý do hoàn tác. Bảng `world_template_migrations` lưu ánh xạ đầy đủ để truy nguyên. Các ô xây chuyển sang bố cục mới; tọa độ cũ không được giữ nguyên. Nếu gặp ô không nhận dạng được, migration rollback thay vì xóa dữ liệu.

Trên máy này đã tạo bản sao DB trước nâng cấp ở `.data/backups/before-architecture-v2`. Không ghi đè bản sao khi chạy lại.

## Tài sản và nguồn tham khảo

Ngôi chùa, cây, nhân vật và biểu tượng được dựng riêng cho game. Trong chánh điện là bản quét tượng gỗ thếp vàng thời Heian của Cleveland Museum of Art. Pháp đường có bản quét tượng đồng thếp vàng của Minneapolis Institute of Art. Hai bản quét CC0 được tối ưu và đóng gói để chơi trên localhost. [Nguồn tượng và giấy phép](THIRD_PARTY_NOTICES.md)

Font Be Vietnam Pro và Lora được đóng gói kèm giấy phép SIL Open Font License trong `client/public/fonts/`.

Tài liệu API được đối chiếu theo [Colyseus 0.16](https://0-16-x.docs.colyseus.io/room), [Colyseus server](https://0-16-x.docs.colyseus.io/server) và [embedded-postgres](https://github.com/leinelissen/embedded-postgres). Dự án khóa nhánh Colyseus 0.16; không trộn SDK 0.18 vào server này.

## Nếu không chạy được

- **Port đang dùng:** dừng instance cũ. Hai game server không được sở hữu cùng DB. `PORT` đổi cổng backend; launcher tự cập nhật proxy.
- **Database đã chạy:** không khởi động native lần thứ hai; dùng `DATABASE_URL` trỏ đến DB hiện có.
- **Chưa có Node:** cài Node LTS; script macOS có thể dùng runtime Codex sẵn có.
- **Không thấy 3D:** bật hardware acceleration/WebGL2 hoặc đổi trình duyệt.
- **Không khóa được chuột:** dùng chuột phải hoặc các phím mũi tên.
- **Mất kết nối:** giao diện khóa thao tác xây; bấm Kết nối lại sau khi server hoạt động. Chỉ gạch có xác nhận “Đã lưu” mới được ghi nhận.
