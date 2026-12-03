# Báo cáo kiểm thử MVP

## Sân đa dày lá, ngày 02/12/2026

- Chrome trên Mac hiển thị 4.440 lá dưới đất và 360 lá đang rơi lúc vào sân. Lấy chổi ở giá, bấm J một lần, hót hiển thị 300/1.200 lá. Đi bộ vòng qua giá đến xọt rồi bấm F, hót trở về 0 và tổng niệm tăng đúng 300. Lá mới tiếp tục rụng trong lúc di chuyển. Ảnh trong game (ảnh riêng không phân phối)
- Đạt 143 kiểm thử đơn vị và 43 kiểm tra tích hợp với PostgreSQL. Hai phiên cùng quét được phân lá riêng. Phát lại yêu cầu đổ xọt giữ nguyên tổng niệm, và người chơi nhận đúng số đã lưu sau khi máy chủ khởi động lại.

## Bản 0.4.0 ngày 30/11/2026

- Đạt 126 kiểm thử đơn vị và 42 kiểm tra tích hợp trên máy chủ Node đã biên dịch và PostgreSQL riêng. Có kiểm tra chi tốc biến đồng thời, cùng một ví ở hai khu, lưu qua khởi động lại, đồng bộ trang phục và chuông/còi xe.
- Ba kiểm tra nâng cấp dữ liệu cũ đạt. Bộ kiểm tra duyệt hiên đối chiếu hai phòng đang chạy, người mới vào và ảnh chụp công trình còn nguyên sau khi mở lại PostgreSQL.
- Chrome kiểm tra vùng bấm ở tám kích thước cửa sổ qua bốn bố cục. Canvas, bộ đệm và ma trận chiếu đều giữ 16:9. Ở cửa sổ 844 × 390, khung chơi là 601 × 338 điểm; ở 1920 × 1200 khung đạt 1920 × 1080. Các thử nghiệm điện thoại dùng kích thước giả lập trên Chrome.
- Bộ trộn trong trình duyệt giải mã đủ 11 tệp hiệu ứng HeyGen và tiếng lốp tổng hợp. Kiểm tra tạo tiếng phanh, xích, líp, còi và dừng toàn bộ khi tắt tiếng.
- Ứng dụng Mac phiên bản 0.4.0 được ký, mở từ Desktop và trả về trạng thái PostgreSQL sẵn sàng.


## Sân đa, toàn cảnh trên Mac và tốc hành

- 118 kiểm thử đơn vị và 40 kiểm tra tích hợp đạt trên bản máy chủ đã biên dịch với PostgreSQL thật. Đã đối chiếu số niệm sau khi khởi động lại, hai phiên cùng đổ một lá và hai người nhìn thấy cùng một cú tốc hành 4,2 m. Ba kiểm tra chuyển dữ liệu cũ cũng đạt.
- Đã chơi bằng chuột và bàn phím trong Chrome trên Mac với thế giới thử riêng. Dùng chuột kéo, cuộn và phím để thay đổi góc ngắm trước khi vào chơi. Từ mục Đi chơi, lấy chổi, đi tới lá, quét vào hót, tới xọt và đổ. Hai lá vào xọt tăng đúng hai niệm. Sau đó thử Q, đo được 4,2 m.
- Đã kiểm tra các nút quét, tạm dừng, góc nhìn và tốc hành trong khung Reels ở bốn kích thước cửa sổ 1280 × 720, 390 × 844, 844 × 390 và 320 × 568. Bảng công quả chừa chỗ cho các nút trong khung.

- Đã mở bản Desktop trên Mac, chọn Đi chơi → Sân đa công quả và xác nhận nhân vật đứng cạnh giá tre với nút Lấy chổi và Tốc hành.

## Bản 0.3.1 ngày 30/11/2026

- TypeScript và 105/105 kiểm thử đơn vị đạt. Hai mô hình đã có đủ hình học và ảnh bề mặt trong chính tệp GLB. Kiểm thử mô phỏng cũng đi hết tám công trình sau khi thêm bàn dâng hương vào chánh điện.
- Đã mở hai pho tượng bằng WebGL trong chánh điện và pháp đường khi khu tham quan hoàn chỉnh. Ảnh chụp tại chỗ đứng lễ ghi lại khuôn mặt, nếp áo, hào quang và đài sen bằng ánh sáng của game. Tượng trong chánh điện (ảnh riêng không phân phối) · Tượng trong pháp đường (ảnh riêng không phân phối)
- Trong Chrome trên Mac, hai người chơi đã kiểm tra ô tô và xe đạp ở góc nhìn thứ nhất và góc nhìn sau xe, trên khung ngang và khung Reels dọc. Đã kiểm tra tăng tốc, lùi, đánh lái, phanh bằng Space ngay sau khi bấm đổi góc nhìn, và lên xuống bằng bộ điều khiển cảm ứng. Lái xe Hoàng Hôn ở 47 km/h (ảnh riêng không phân phối) · Góc nhìn buồng lái Bình Minh (ảnh riêng không phân phối)
- Trong phòng thử PostgreSQL, người chơi đỗ xe chắn lối vào nhà xe rồi chọn quay lại điểm đó. Cả người lái và người mới vào đều xuất hiện trên nền trống và có thể đi tiếp. 36/36 kiểm tra tích hợp đạt với bản máy chủ đã biên dịch.

## Kiểm thử bản 0.3 ngày 30/11/2026

- Bản bàn giao đã qua 99/99 kiểm thử đơn vị và 35/35 kiểm tra tích hợp với máy chủ đã biên dịch và PostgreSQL thật. Ba kiểm tra chuyển dữ liệu cũ cũng đạt, gồm chuyển 416 vị trí, chạy lại và hoàn tác.
- Trong Chrome, người chơi đi bộ từ sân tham quan tới biển đá, nhấn **F** để sang khu xây, góp một viên rồi quay về. Sau khi đóng và mở lại trình duyệt, chánh điện của thế giới thử vẫn có 4.117/4.660 khối và người chơi giữ đúng 1 điểm. Xích đu phía đông ở khu tham quan hoạt động dù khu xây vẫn còn thiếu sáu cấu kiện của thiết bị này.
- Đã mở bản 0.3 từ biểu tượng Desktop trên Mac, bấm **Vào tham quan → Đi chơi → Vào chánh điện** và thấy nhân vật đứng trước các đệm lễ, bàn thờ và tượng Phật trong khi kết nối trực tuyến.
- Hai client Colyseus riêng biệt dùng cùng một PostgreSQL thử nghiệm. Kiểm tra đã bao gồm tranh một ghế lái, một người lái ô tô trong lúc người khác đạp xe, phanh, rời ghế, thoát phiên, đi tới nơi khác và nghe chuông/mõ ở đúng khoảng cách. Kiểm tra restart, lịch sử hoàn tác và điểm đóng góp chạy trên cùng bản máy chủ production.
- Mô phỏng liên tục bằng bộ điều khiển và vật lý của game đã xây hết 1.000 vị trí của tám công trình. Hai lần thử từ bản lưu đang dở cũng hoàn thành chánh điện (506 → 544) và tháp chuông (163 → 175). Kiểm tra chuyển dữ liệu cũ đối chiếu 416 vị trí, lịch sử, điểm và cả thao tác hoàn tác sau khởi động lại.
- Đã thử WebGL bằng trình duyệt thật cho việc xoay, kéo, thu phóng, chọn dụng cụ, vung tay khi ngắm vào chỗ trống, phát hai bài Pháp Cú, chuyển góc nhìn và thao tác trong Reels ở khung hẹp 375 × 667. Hai tệp AAC cũng đã phát được bằng WKWebView trên Mac.
- Chạy lại các lệnh `pnpm test`, `pnpm test:migration`, `pnpm build` và `PHATQUOC_SERVER_ENTRY=dist/server/server/index.js pnpm test:integration`. Các script PostgreSQL tạo thư mục riêng trong thư mục tạm.

## Lịch sử kiểm thử bản đầu

Ngày thực hiện: **09/11/2026**, múi giờ Việt Nam. Môi trường: macOS ARM64, Node.js 24.22.1, pnpm 11.25.0, PostgreSQL native 17.5, Colyseus server 0.16.24 / SDK 0.16.19, Three.js 0.180.0, Vite 6.4.5.

## Kết quả tự động

| Lệnh | Kết quả |
|---|---|
| `pnpm typecheck` | Đạt, TypeScript strict |
| `node --import tsx --test tests/*.test.ts` | 36/36 đạt (cùng suite với `pnpm test`) |
| `pnpm test:integration` | 25/25 đạt với PostgreSQL thật |
| `pnpm build` | Đạt: client + server JS + SQL migration |
| `PHATQUOC_SERVER_ENTRY=dist/server/server/index.js node --import tsx tests/integration.ts` | 26/26 đạt với server production đã biên dịch |
| `node --import tsx tests/migration.ts` | Đạt: 416 vị trí, idempotency, undo sau migration |

9 kiểm thử nền tảng bao phủ:

- Thế giới sinh xác định, blueprint và phần xây sẵn không chồng nhau.
- Loại mặt khuất trong chunk và tại biên chunk; chỉ đánh dấu chunk cần dựng lại.
- Thứ tự đỉnh tam giác và normals hướng ra ngoài.
- Va chạm, nền, nhảy, tốc độ di chuyển chéo không tăng ngoài giới hạn.
- Raycast với thành phần hướng bằng 0 và vật cản.
- Payload giả, tầm với, điểm tựa và ô đang có người.
- Mọi khối blueprint đều có thể nối bằng các mặt với công trình/gốc hiện có.
- Bốn công trình có blueprint riêng; 416 vị trí cũ ánh xạ duy nhất, giữ đúng vật liệu.
- Mô phỏng nhân vật đi/nhảy từ chân lên hết cả bốn cầu thang giàn giáo bằng chính vật lý game; không mắc ở sàn nối trên cùng.

13 kiểm tra tích hợp bao phủ:

1. Hai SDK client độc lập vào cùng room, nhìn thấy cả hai player state.
2. Token giả và yêu cầu tạo world phụ bị từ chối.
3. Server mô phỏng input và đồng bộ vị trí sang client kia.
4. Hai người tranh cùng vị trí: một placement, một điểm, cùng event ID.
5. Gửi lại yêu cầu, tự đặt vật liệu/điểm/vị trí, khối ngoài blueprint không sửa tiến độ.
6. Rate limit ngăn đặt liên tiếp quá nhanh.
7. Tái dùng request ID ở một ô hợp lệ khác không cộng điểm lần hai.
8. Trigger SQL chủ động gây lỗi cập nhật điểm: toàn transaction rollback; không còn block/history/điểm/revision dang dở và không broadcast thành công.
9. API lịch sử cần admin token; token sai không được undo.
10. Dừng hẳn tiến trình server rồi chạy lại: khôi phục blocks, revision và điểm guest.
11. Undo broadcast, giảm một lần, giữ lịch sử và lý do audit; undo lặp bị từ chối.
12. Khởi động lại lần nữa vẫn giữ kết quả undo.
13. Tiến trình server thứ hai cùng DB bị advisory lock từ chối.

Database kiểm thử dùng thư mục tạm riêng và cổng 55433; được dọn sau khi chạy. Các log 401/4002 trong kiểm thử là kết quả dự kiến của những kết nối bị từ chối.

## Kiểm thử trình duyệt trực tiếp — MVP v1

Đã thao tác UI trong hai phiên độc lập ở `localhost:5173` và `127.0.0.1:5173` (khác localStorage) bằng trình duyệt nhúng Chromium:

- Màn hình mở đầu, nhập tên, kết nối và vào góc nhìn thứ nhất.
- Di chuyển bằng WASD, ngắm bằng mũi tên, thao tác nhảy và bật/tắt blueprint.
- Click ô hợp lệ: xuất hiện block, điểm cá nhân tăng, có dòng niệm Phật và hoa sen.
- Client thứ hai thấy avatar người kia, thấy cùng khối và cùng tổng tiến độ; điểm người không đặt giữ nguyên.
- Hai viên gạch thử còn nguyên sau khi restart launcher: tổng 591/1.005, người đặt còn 2 điểm.
- Không có console error/warning trong hai phiên chơi được kiểm tra.
- Kiểm tra bố cục desktop 1280×800 và khung nhúng hẹp. Pointer Lock không được trình duyệt nhúng cấp; đường điều khiển dự phòng chuột phải/mũi tên hoạt động.
- HTTP dev ở 5173 và static client build ở 2567 trả 200.
- Script `Chay-Phat-Quoc.command` khởi động thành công trên máy Mac này; Ctrl+C khi còn client kết nối kết thúc với exit code 0. Client chuyển sang “Kết nối bị gián đoạn”; PostgreSQL được dừng sau khi game đóng kết nối. Bộ 13 integration checks được chạy lại thành công sau bản sửa vòng đời này.





## Kiểm thử bộ kiến trúc v2

- Đã xem trực tiếp cả chánh điện, tháp chuông, lầu sen và tam quan bằng các nút chọn công trình. Mỗi nút đổi camera, tên, blueprint và tiến độ riêng; nút toàn cảnh ẩn bảng giới thiệu và chuyển lại được.
- Bản mới có 6.968 khối thiết kế, 6.091 xây sẵn, 877 ô cộng đồng xây. Registry, shape tags và mái được sinh xác định ở cả client/server.
- Kiểm tra hình ảnh ở viewport desktop 1280×720, 1440×900 và khung nhúng hẹp khoảng 663 px. Bảng tiến độ/điểm vẫn hiển thị khi chơi ở khung hẹp; không có điều khiển cảm ứng.
- Database thật đã chuyển v1 sang v2. Danh tính **Thiện Tâm** vẫn có **2 điểm**; hai khối cũ xuất hiện trong vị trí mới của chánh điện. Trước nâng cấp đã sao lưu data directory khi PostgreSQL dừng ở `.data/backups/before-architecture-v2`.
- Hai origin độc lập `localhost:5173` và `127.0.0.1:5173` cùng vào room. **An Nhiên** đi tới cột đèn, ngắm ô vàng và nhấp: khối cột hiện đúng chi tiết, điểm tăng 0 → 1, có dòng niệm Phật/hoa sen. Tiến độ chánh điện tăng **4.123 → 4.124 / 4.665**.
- Client **Thiện Tâm** nhận cùng tiến độ 4.124, thấy avatar An Nhiên trước mặt, điểm của mình giữ nguyên 2. Không có console error/warning trong hai phiên này.
- Test migration dùng DB riêng: toàn bộ 416 tọa độ v1, cả placement đang hiệu lực và đã undo, giữ nguyên ID, request ID, guest token, điểm, trạng thái/lý do undo; mapping audit đủ 416 ô không trùng. Mở lại repository không chuyển lần hai; undo placement đã chuyển vẫn giảm đúng một điểm.
- Build TypeScript strict + Vite + server JS thành công. Cảnh báo kích thước vendor Three.js khoảng 515 kB trước gzip là cảnh báo đóng gói, không phải lỗi build. Không tải hình/texture từ dịch vụ bên ngoài khi chơi.







Các góc nhìn khác: Tháp chuông (ảnh riêng không phân phối), Lầu sen (ảnh riêng không phân phối), Tam quan (ảnh riêng không phân phối).

## Giới hạn kiểm chứng

- Chưa load test 16 người, mạng chậm/mất gói diện rộng hoặc chạy nhiều ngày.
- Chưa kiểm thử Pointer Lock bằng trình duyệt Chrome/Firefox độc lập ngoài trình duyệt nhúng; API tiêu chuẩn và fallback đều đã có.
- Chưa chơi xây hết 877 khối v2 bằng tay. Test đồ thị kiểm tra điểm tựa của mọi khối; test vật lý kiểm tra leo được cả bốn giàn giáo. Chưa chứng minh mọi trình tự xây đều không cản đường tiếp cận ô còn lại.
- Chưa kiểm thử Windows/Linux thực tế. Có Docker Compose làm đường chạy PostgreSQL thay thế.
- Không coi chống spam cơ bản là chống bot/Sybil đầy đủ hoặc hệ thống tài khoản production.

## Xưởng tự do: cấu kiện 25 cm

Thêm 5 unit, tổng 14:

- 12 loại có ô không trùng và liên thông theo mặt; bốn hướng xoay giữ số ô/hình dạng, đổi chiều rộng/sâu đúng.
- Reject ID hình dạng giả, rotation ngoài 0–3, tọa độ lẻ, trường điểm/vật liệu tự gửi.
- Kiểm tra biên vùng, điểm tựa, chồng lấn khi xoay, tầm với, đường nhìn, người đứng trong ô và gỡ theo tầm nhìn.
- DDA lưới nhỏ trả đúng mặt va chạm; đặt cấu kiện ra phía đúng của mặt đó.
- Vật lý nhân vật bị chặn bởi vách mỏng 25 cm, dùng cùng callback va chạm client/server.

Thêm 7 nhóm integration, tổng 20, chạy cả TS và server JS production:

1. Travel chỉ nhận tên trạm; tọa độ teleport tự gửi bị từ chối.
2. Hai người tranh các ô nhỏ: một cấu kiện, một điểm; người kia không gỡ được.
3. Chồng lấn một phần sau xoay, tái dùng request ID ở ô khác và điểm giả bị chặn.
4. Trigger SQL làm lỗi cập nhật điểm: rollback cả occupancy/history/revision, không phát thành công.
5. Đặt/gỡ/đặt lại/gỡ đồng bộ hai client và không tăng điểm ròng.
6. Restart khôi phục ID, shape, rotation, owner và điểm của xưởng đồng thời với gạch chùa cũ.
7. Audit gỡ của owner và admin; undo lặp bị từ chối, kết quả vẫn còn sau restart nữa.

Kiểm tra UI trực tiếp trên hai origin:

- Chọn bậc thang, xoay 90°, vào xưởng, đi đến vùng kẻ ô, bóng preview xanh và nhấp đặt. Số cấu kiện 0 → 1, điểm Thiện Tâm 2 → 3; X rồi nhấp gỡ đưa cả hai về 0 và 2.
- Đặt lại bậc thang. An Nhiên vào cùng xưởng thấy bậc và avatar, ghép lần lượt cột + dầm + đoạn mái cong từ catalog. Tổng 4 cấu kiện đang tồn tại; điểm riêng 3 và 4 (gồm điểm gạch cũ).
- Dừng và chạy lại launcher với database chơi thật; vào lại bằng An Nhiên vẫn thấy 4 cấu kiện và 4 điểm. Phiên trình duyệt mới không có console error/warning.
- Catalog có lọc nhóm, hình SVG từ geometry, kích thước, nút xoay/gỡ và thanh chọn nhanh. Đã kiểm tra khung desktop 1280×720 và khung nhúng hẹp ~663 px; danh sách thẻ cuộn, nút vào xưởng luôn hiển thị.
- Không có console error/warning trong hai phiên. Chưa load test xưởng đầy 2.500 cấu kiện hoặc 16 người.





## App macOS

- Build TypeScript, Vite, Swift/AppKit và bundle macOS ARM64 thành công; app khoảng 1,3 MB, dùng lại thư mục game/Node hiện có. Chữ ký ad-hoc được kiểm tra bằng `codesign --verify --deep --strict`.
- Mở app khi chưa có server: tự chạy production ở 5173 và PostgreSQL 55432. WKWebView hiển thị cảnh 3D, kết nối danh tính “Khách chơi app”, vào góc nhìn thứ nhất, nhận phím di chuyển/nhảy và mở xưởng thấy 4 cấu kiện cũ.
- Cmd+Q: log `PHATQUOC_STOPPED`, cổng 5173 đóng, các tiến trình game và PostgreSQL do app sở hữu kết thúc.
- Watchdog: chạy desktop host với parent không tồn tại; server khởi động rồi tự đóng PostgreSQL và kết thúc với mã 0, không để lại server nền.
- Mở lại: tên khách còn nguyên; kết nối lại thấy chánh điện 4.124/4.665, dùng cùng database.
- Khi launcher dev đã chạy: app dùng lại server. Thoát app thì health của dev server vẫn trả `ok:true`; chỉ dừng dev khi kết thúc phiên kiểm thử.
- App dùng fallback giữ chuột phải/phím mũi tên để nhìn vì WKWebView không cấp Pointer Lock qua API công khai hiện dùng. Chưa kiểm thử trên Mac Intel hoặc máy khác; đây là launcher dành cho máy đang phát triển.
- Đã chép bản hoàn chỉnh ra Desktop, xác minh chữ ký và mở lại trực tiếp bản Desktop; giao diện kết nối, hiển thị tiến độ đã lưu.



## Nhật ký bản 0.2 khi Tự Động còn dừng sau từng viên

Những số liệu bên dưới ghi nhận các phiên thử trước khi có chế độ xây liên tục. Hướng dẫn hiện tại nằm ở [Xây chùa liên tục](AUTO-BUILD.md).

Thêm 7 unit cho trợ giúp và 3 unit cho audio, tổng 24. Mỗi click ở từng công trình được mô phỏng bằng đúng `stepBody`: đi thật, không xuyên khối, nhìn đúng ô, có động tác tay, chỉ commit một lần và không tiếp tục dù chờ. Test bấm dồn/nhiều tab cùng danh tính, giữ chỗ khác nhau giữa hai người, hủy/disconnect, SQL lỗi và hủy lúc transaction đang commit. Test leo từ điểm xuất phát đến chi tiết cuối cùng trên mái cao của cả bốn công trình; bổ sung ba bậc nối giàn giáo chánh điện và loại các goal chỉ nhìn được qua khe sát mép.

Audio unit dùng AudioContext giả để kiểm tra cache, chọn giọng, mute dừng ngay, hàng đợi không chồng lời và công tắc hiệu ứng độc lập. File thật được decode/phát trong UI. Hai bản thu thay thế dùng ElevenLabs v3 + ngôn ngữ vi; Scribe nhận dạng đúng “A di đà phật.” ở cả nam/nữ. Kiểm tra transcript không tương đương thẩm định sắc thái bằng tai.

Thêm 5 nhóm integration (tổng 25) trên PostgreSQL riêng: payload giả, bấm nhiều lần vẫn một viên mỗi danh tính, chuyển động/động tác được thấy ở client còn lại, tự dừng không lặp, disconnect, audit source, SQL rollback, admin undo và restart.

UI Mac + Chromium nhúng:

- Từ màn hình chào, một lần bấm Tự Động tự kết nối và bắt đầu đi. Camera theo avatar; nhân vật lên bậc chùa, đưa tay về ô cần xây. Chánh điện 4.132 → 4.133; điểm Khách chơi app 91 → 92. Nút trở lại Tự Động, chờ không tăng thêm.
- Người thứ hai An Nhiên bấm một lần: tiến độ 4.133 → 4.134, điểm riêng 4 → 5. App Mac đồng bộ 4.134 và vẫn 92 điểm; danh sách có hai người. Không có console warning/error ở phiên Chromium được kiểm tra.
- Thanh thao tác gọn nằm dưới; giọng/mute/công tắc riêng trong bảng mở theo yêu cầu. Đã xem khung native khoảng 1224×730 và khung nhúng 663 px, không che nút hoặc điểm.
- Native chọn giọng nữ/nam, Nghe thử vào trạng thái đang niệm, mute đổi trạng thái ngay; lựa chọn được giữ qua lần mở app.
- Đã sao lưu PostgreSQL khi dừng tại `.data/backups/before-auto-audio-20261109-093017`. Công trình người dùng, bao gồm các cấu kiện đã tự xây thêm, được giữ nguyên.
- Kiểm tra lại bản build cuối trên app Desktop: snapshot 4.146 khối / 103 điểm; một lần bấm tăng đúng thành 4.147 / 104, trả nút về Tự Động và giữ nguyên khi chờ. Camera theo nhân vật tại hành lang chánh điện, danh sách hiện đúng bản thân, ping 1–2 ms.
- Khi công cụ kiểm tra giữ cửa sổ Mac ở nền, `document.visibilityState` là `hidden` và WebKit tạm dừng `requestAnimationFrame`. Đã xác nhận trang tiếp tục vẽ, cập nhật avatar và trạng thái khi đưa cửa sổ ra trước/toàn màn hình; không có exception trong chẩn đoán tạm. Mã chẩn đoán đã được gỡ khỏi bản bàn giao.



Giới hạn: chưa chơi bấm tay toàn bộ 877 ô theo mọi thứ tự. Bộ tìm đường có giới hạn 30.000 nút, thời gian một tác vụ tối đa 90 giây và số lần tìm lại đường hữu hạn; khi chưa có đường an toàn thì dừng và báo thử lại, không đặt từ xa. Chưa load test 16 người cùng tìm đường hoặc thế giới xưởng đầy.

## Góc nhìn nhân vật và hai tay

- Thêm 5 unit (tổng 29): mặc định thứ ba; camera giữ nhân vật trong khung khi đi và xoay; tránh vách/cấu kiện đơn 25 cm và tránh cắt góc khi nội suy; thứ nhất đặt đúng tầm mắt và hai tay nằm dưới tâm ngắm; tay chỉ đung đưa theo quãng đường thực, có động tác xây rồi về trạng thái nghỉ. Suite 29/29 đạt; 5 test camera được chạy lại sau chỉnh tỷ lệ tay và collision. Build TypeScript strict + Vite + server JS đạt.
- App Mac: vào chơi mặc định thấy toàn thân, dùng D/W và Space để đi/ngang/nhảy, camera đi theo. Mở Cài đặt, chuyển thứ nhất, dùng D và mũi tên trái để đi và nhìn, hai tay vẫn hiện; người thứ hai vẫn có mặt trong cùng thế giới.
- Chromium: lựa chọn thứ nhất còn được chọn sau reload; Tự Động vẫn giữ góc nhìn này, tự đi đến chánh điện, đặt một viên: 4.147 → 4.148 khối, An Nhiên 6 → 7 điểm. App Mac nhận 4.148 và giữ điểm riêng 104. Không có console error/warning trong phiên kiểm tra.
- Nút V đổi toàn cảnh/chơi, không đổi tùy chọn camera. Góc thứ ba kéo dài tia chọn trên màn hình nhưng kiểm tra tầm với và đường nhìn vẫn tính từ mắt nhân vật; không thay đổi luật hay dữ liệu máy chủ.
- Không chạy lại integration database do thay đổi này chỉ nằm ở client; kết quả 25 nhóm integration ở phần trên thuộc bản trợ giúp từng viên.



## Sửa chuyển động giật

- 36/36 unit đạt. Bảy kiểm thử mới so sánh dự đoán/vị trí vẽ tại 30/60/120 Hz; nhảy và va chạm; nội suy gói 20 Hz đến lệch thời điểm; quay qua ±π, dừng, mất mạng và travel; hiệu chỉnh không làm vị trí vẽ nhảy tức thời; dáng đi giảm dần khi dừng; camera không trễ vị trí so với thân.
- Chạy lại 26/26 nhóm integration bằng server JS production và PostgreSQL tạm. Nhóm mới kiểm tra tick mô phỏng tăng và tới cả hai client. Các kiểm tra xây, điểm, trợ giúp một viên, audit, undo và restart vẫn đạt.
- App Mac nạp lại đúng 4.152 khối chánh điện và 153 điểm Khách chơi app. Thử W/D, camera thứ ba; một lần Tự Động tăng thành 4.153 khối / 154 điểm, trở lại trạng thái chờ lần bấm mới.
- Đo rAF tạm trên app Mac: mẫu trước giảm tải đồ họa khoảng 31–32 FPS, p95 37–44 ms; các mẫu sau giảm DPR tối đa 1,5 và shadow map 2048 ghi nhận 51–60 FPS, p95 17–30 ms. Đây là quan sát ngắn ở các cảnh/vị trí cửa sổ kiểm tra, không phải benchmark kiểm soát hoặc bảo đảm 60 FPS trên mọi máy. Bộ đo tạm đã gỡ khỏi mã bàn giao.
- Bản web thấy hai danh tính trong cùng thế giới, giữ góc nhìn thứ nhất và hai tay khi Tự Động đi xây; An Nhiên tăng 7 → 8 điểm sau đúng một lượt. Console không có error/warning, kể cả sau reload bản cuối. App Mac nạp bản cuối và nhận 4.156 khối / 156 điểm (có thêm thao tác của người chơi trong lúc thử). Chưa thử độ trễ Internet thực hoặc tải 16 người.



## Khung quay Reels 9:16 trước khi thêm nút trong khung

Ngày 19/11/2026, bản production qua kiểm tra TypeScript, 41/41 kiểm thử đơn vị và 26/26 kiểm tra tích hợp với hai client và PostgreSQL. Năm kiểm thử Reels bao phủ kích thước bộ đệm, toàn cảnh của bốn công trình và xưởng, góc máy theo người, hai tay cùng viên gạch và thao tác chọn một ô ngay trên đầu.

| Cửa sổ kiểm thử | Vùng hình trên trang (điểm CSS) | Bộ đệm game (pixel) | Vị trí nút |
| --- | --- | --- | --- |
| 1280 × 720 | 405 × 720 | 405 × 720 | Bên phải |
| 390 × 844 | 390 × 693,33 | 387 × 688 | Phía dưới |
| 1440 × 1920 | 1080 × 1920 | 1080 × 1920 | Bên phải |

Ở cả ba kích thước, canvas nằm giữa nền tối. Trình duyệt hiển thị đúng một canvas và toàn bộ nút nằm ngoài vùng hình. Thoát Reels phục hồi HUD, bảng vật phẩm đang mở và kích thước cửa sổ. Phím P nhập được trong ô tên và chuyển chế độ khi đang chơi.

Trong thế giới thử riêng, một lần bấm Tự Động cho một viên và một điểm. Người chơi thứ hai nhận được chuyển động đi, nhảy, xoay và điểm sau lần đặt tiếp theo bằng chuột. Một lượt khác kiểm tra ngước lên để đặt viên cao hơn. Góc thứ nhất hiện đủ hai tay. App macOS cũng bật và thoát Reels được ngay từ màn hình chính.

Mốc 1080 × 1920 được đo trực tiếp trên canvas của bản phát hành. Phần kiểm thử này chưa đo tốc độ mã hóa hay ghi tệp bằng OBS.

Ảnh toàn cảnh (ảnh riêng không phân phối) · Ảnh xây chùa (ảnh riêng không phân phối)

## Bộ điều khiển hai tay

Ngày 29/11/2026, đã thử bố cục ngang 844 × 390 và dọc 390 × 844 trong trình duyệt. Tâm các nút Nhảy, Xây, Tạm nghỉ và cần trái đều nhận được thao tác ở cả hai kích thước. Đã thử vào chơi bằng một lần bấm, tạm nghỉ và tiếp tục, chỉnh độ nhạy, đổi góc nhìn, đổi sang WASD, mở xưởng và đổi nút Xây thành Gỡ. Reels ẩn cụm điều khiển và trả lại khi thoát.

Trong thế giới PostgreSQL thử riêng, một client Colyseus thứ hai quan sát thấy nhân vật đi khoảng 4,3 khối bằng cần trái, nhảy và xoay. Khi người thử bấm Xây, số gạch chánh điện tăng từ 4.121 lên 4.122 và điểm cá nhân tăng từ 0 lên 1. Vuốt trên cảnh chỉ đổi hướng nhìn.

48 kiểm thử đơn vị bao gồm đầu vào đa ngón mô phỏng, thao tác nhảy ngắn, nhả tay khi chuyển ứng dụng, tốc độ analog và chuyển hướng tại 30/60/120 Hz. 27 kiểm tra tích hợp dùng hai client và PostgreSQL, bao gồm giữ hướng nhìn khi quá hạn đầu vào và đồng bộ việc xây. Chưa thử trực tiếp bằng hai ngón trên điện thoại vật lý.

Ảnh bộ điều khiển trong sân chùa (ảnh riêng không phân phối)


## Kiểm thử Tự Động liên tục

Kịch bản tích hợp trong `tests/integration.ts` tạo thế giới PostgreSQL riêng. Hai người bật tự xây, người chơi thứ ba quan sát qua một tab dùng chung danh tính với một trong hai người. Mỗi phiên đang chạy phải xây được ít nhất hai viên khác nhau sau một lần bật. Các tab đối chiếu mã sự kiện, phiên nhân vật thực hiện và số điểm.

Kịch bản dừng một người trong lúc người kia tiếp tục, chuyển sang điều khiển tay, thoát khi đang xây và gây lỗi lưu giữa hai viên. Sau khi hoàn tác một viên tự xây và khởi động lại, bài thử đối chiếu các khối, điểm và phiên bản đã lưu, đồng thời kiểm tra rằng việc xây chỉ tiếp tục khi người chơi bật lại.


## Bộ điều khiển trong khung Reels

Đã đo bố cục bằng Chrome ở các cửa sổ 1280 × 720, 390 × 844, 844 × 390, 740 × 509, 320 × 568 và 1440 × 1920. Với cả bố cục xây chùa và bố cục xưởng, tâm của từng nút nhận đúng thao tác. Các nút trong khung không chồng nhau, vùng vuốt giữa hình vẫn thuộc về canvas và các nút ngoài khung không lọt vào hình quay. **Ẩn nút** giấu toàn bộ các điều khiển trong hình. Phép đo dùng HTML và CSS của game trong một trang kiểm tra bố cục riêng.
