# Phật Quốc 3D — kiến trúc MVP

Tài liệu được lập trước khi triển khai và cập nhật theo bản hiện hành. Người chơi có thể thăm khuôn viên đã hoàn thiện hoặc cùng xây tại Khu xây thêm. Mỗi khu đón tối đa 16 người cùng lúc. Công trình và điểm đóng góp được khôi phục khi khởi động lại.

## 1. Phạm vi và các quyết định

- TypeScript xuyên suốt; Vite + Three.js ở trình duyệt; Node.js + Colyseus cho HTTP/WebSocket; PostgreSQL cho trạng thái bền vững.
- Một tiến trình game giữ khóa PostgreSQL cho thế giới `an-lac`. Khi khởi động, máy chủ mở một phòng tham quan và một phòng xây thêm. `GET /api/world` cung cấp `visitorRoomId` cho khách tham quan và `roomId` cho người xây. Người chơi cùng khu tham gia cùng phòng.
- Không có tài khoản trong MVP. Máy chủ phát danh tính khách ngẫu nhiên và bearer token; chỉ lưu hash token vào DB. Trình duyệt giữ token để khôi phục đóng góp. Mất dữ liệu trình duyệt sẽ mất danh tính khách, không mất công trình.
- Trạng thái người chơi (vị trí, hướng nhìn) đồng bộ qua Colyseus Schema. Thế giới tĩnh sinh từ seed/code có phiên bản; các thay đổi xây dựng đi qua snapshot + sự kiện đáng tin cậy có revision.
- Máy chủ mô phỏng di chuyển từ input, kiểm tra va chạm và nhảy. Client dự đoán cùng thuật toán và hiệu chỉnh theo máy chủ. Client không được ghi vị trí hoặc điểm trực tiếp.
- Không dùng mã nguồn, texture, âm thanh hoặc model của Minecraft. Hình học, màu sắc, cây và họa tiết đều được tạo trong dự án.

## 2. Module

```text
client/             giao diện, Three.js, input, network, hiệu ứng
shared/             thế giới/blueprint, vật lý, giao thức, meshing
server/             API, room, dịch vụ xây dựng, xác thực, repository
server/migrations/  schema SQL có phiên bản
scripts/            chạy máy chủ, công cụ admin, kiểm thử tích hợp
tests/              quy tắc, hình học, dữ liệu và multiplayer
```

```mermaid
flowchart LR
  A[Khách tham quan · Three.js] <-->|di chuyển / tương tác| V[Colyseus · khu tham quan]
  B[Người xây · Three.js] <-->|di chuyển / xây| C[Colyseus · khu xây thêm]
  V -->|đọc điểm và tiến độ| D
  C --> D[WorldService · validation + hàng đợi]
  D --> E[Repository · transaction]
  E --> F[(PostgreSQL)]
  G[CLI quản trị · admin token] --> D
```

## 3. Thế giới và thao tác xây

Thế giới voxel hữu hạn, có sân gạch, hồ sen, cây, tam quan, chánh điện mái ngói nhiều lớp với đầu đao cách điệu. Chánh điện có phần xây sẵn và phần blueprint còn thiếu. Dùng giàn giáo/bậc lên mái để mọi ô thiết kế đều tiếp cận được.

Client raycast theo lưới voxel, hiển thị ô hợp lệ trong tầm với. Blueprint là mesh trong suốt; có thể ẩn/hiện. Khi click, gửi `{requestId, x, y, z}`. Server kiểm tra kiểu dữ liệu, rate limit, danh tính, blueprint, ô trống, tầm với, đường nhìn, khối đỡ và người đang đứng trong ô. Vật liệu do blueprint quyết định.

Một transaction khóa thế giới, kiểm tra UNIQUE vị trí, ghi block và lịch sử, cộng đúng 1 điểm, tăng revision. Chỉ khi COMMIT thành công mới broadcast và phát hiệu ứng “Nam Mô A Di Đà Phật”. Trùng request hoặc trùng vị trí không được cộng điểm. Lỗi DB không tạo tiến độ ảo.

## 4. Dữ liệu và hoàn tác

- `worlds`: ID, phiên bản blueprint, revision.
- `players`: UUID, tên hiển thị, hash token, thời điểm tạo.
- `contributions`: điểm theo người và thế giới; không cho client cập nhật.
- `blocks`: world + tọa độ là khóa chính, vật liệu và placement ID.
- `placements`: lịch sử append-only, request ID duy nhất theo người, thông tin hoàn tác.
- `admin_actions`: ai hoàn tác, lý do, thời gian.

Undo nhận placement ID và lý do; cần ADMIN_TOKEN trên máy chủ. Transaction xóa đúng block của placement, giảm điểm người đặt một lần và ghi audit. Không cascade phá các block khác. Lịch sử vẫn tồn tại. Room phát sự kiện xóa để mọi người thấy ngay.

## 5. Hiệu năng

Chunk 16³. Mỗi chunk có BufferGeometry ghép các mặt nhìn thấy, màu vertex; mặt tiếp giáp bị loại. Không tạo mesh riêng cho từng block. Khi xây/undo, chỉ dựng lại chunk bị thay đổi và các chunk kề biên. Blueprint dùng cùng mesher với lớp vật liệu trong suốt. Distant terrain frustum culling, pixel ratio giới hạn, shadow map có giới hạn. Avatar và hoa sen là các đối tượng nhẹ riêng, không phải voxel thế giới.

## 6. An toàn và giới hạn MVP

Payload nhỏ, allowlist message, validation hữu hạn, tốc độ input/đặt gạch giới hạn, token không nằm trong snapshot hoặc log. Dữ liệu từ client luôn là đề nghị. Query tham số hóa; transaction + UNIQUE là lớp bảo vệ cuối. HTTP admin mặc định tắt nếu không cấu hình token. Bind localhost mặc định. Một advisory lock PostgreSQL ngăn hai tiến trình đồng thời sở hữu thế giới.

MVP không phải hệ thống chống bot/Sybil hoàn chỉnh; mở public cần TLS, tài khoản, quota/IP ở reverse proxy, Redis presence và cơ chế phân shard. Không chạy nhiều bản server cùng DB trong phiên bản này.

## 7. Khả năng mở rộng

World ID, repository, auth và các command tách khỏi rendering. Sau này thêm tài khoản qua ánh xạ guest→account; RBAC thay admin token; nhiều chùa bằng room/world ID và partition; đạo tràng/niệm Phật bằng module riêng và message có namespace. Không dùng điểm xây dựng làm tiền hoặc điểm tôn giáo.

## 8. Kiểm chứng

Unit: blueprint, mesh loại mặt khuất và cập nhật biên chunk, vật lý và reach/LOS. Integration với PostgreSQL thật: hai client Colyseus, tranh cùng ô, replay, giả điểm/vị trí, rate limit, reconnect và khởi động lại server, undo và audit. Browser QA: render, điều khiển, xây, HUD, avatar, mất kết nối. Báo rõ kiểm thử nào đã chạy và giới hạn môi trường.

## 9. Bộ kiến trúc v2

Kế hoạch nâng cấp riêng được ghi trước khi triển khai tại [VISUAL-UPGRADE.md](VISUAL-UPGRADE.md). Bốn công trình đầu tiên của quần thể là `main-hall`, `bell-tower`, `lotus-pavilion`, `entrance`.

- `shared/architecture.ts`: registry `PROJECTS`, bộ dựng mái/cột/vách/lan can, terrain, blueprint, ánh xạ `owners`, `shapes`, `roofCells`. Quy tắc xây và va chạm vẫn dùng lưới voxel; hình học trang trí không cấp quyền đặt gạch.
- `client/render/architecture.ts`: một geometry mặt mái cho mỗi tầng; ngói, con tiện, cột và cửa dùng InstancedMesh theo vật liệu/hình học. Instance liên kết với key voxel; update/undo ẩn hoặc phục hồi đúng instance và vùng index mặt mái, không dựng lại cả quần thể.
- `client/render/textures.ts`: texture atlas tự sinh và vân gỗ. Mesher thêm UV atlas và bộ lọc khối đã có renderer chi tiết.
- `client/render/landscape.ts`: núi, cây instanced, hồ/hoa sen, mây, biển tên. Geometry cảnh quan xa không đưa vào state mạng.
- UI giữ `selectedProject`: chọn bản thiết kế/tiến độ và camera riêng, không dịch chuyển nhân vật. Điểm cá nhân vẫn theo world.
- `server/template-migration.ts`: transaction chuyển 416 vị trí v1 sang các ô mới cùng vật liệu. Lưu mapping audit, giữ placement/request IDs và điểm, tăng world revision. Snapshot sau reconnect nạp trạng thái mới đầy đủ. `shared/versions/world-v1.ts` giữ nguyên generator cũ phục vụ migration.

Để thêm công trình vào world mới: tạo project ID, đăng ký camera/tên, gọi cấu kiện với ID đó rồi tạo vùng blueprint. Để sửa blueprint của world đang tồn tại: đóng băng generator phiên bản cũ, tăng world version và viết migration riêng có kiểm thử. Không sửa tọa độ/owner/vật liệu của blueprint đã được lưu mà không migration.

Va chạm dùng hộp voxel bảo thủ; khe nhỏ giữa con tiện/cửa lưới không phải lối đi. Mái được làm mượt trong render, nhân vật vẫn di chuyển trên các bậc voxel. Các mẫu do hệ thống sinh xác định. Xưởng kiến trúc cho phép người chơi ghép cấu kiện trên lưới 25 cm.

## 10. Xưởng cấu kiện trên lưới 25 cm

Phần 9 mô tả bản nâng cấp trước. Theo yêu cầu tiếp theo về từng viên nhỏ, xưởng tự do được bổ sung với kế hoạch tại [BUILDING-KIT.md](BUILDING-KIT.md).

`shared/workshop.ts` định nghĩa 12 cấu kiện bằng danh sách ô nguyên, mỗi ô dài 0,25 m, ID ổn định, vật liệu, phép xoay 90° và kích thước. `WorkshopWorld` giữ index ô → piece ID để raycast, kiểm tra điểm tựa và va chạm chính xác với các ô nhỏ. Chỉ vùng xưởng mới chấp nhận cấu kiện; không đưa vị trí tự do vào blueprint cũ.

Client gửi `{requestId,piece,rotation,x,y,z}`. Máy chủ kiểm tra allowlist/kiểu dữ liệu, giới hạn 2.500 cấu kiện, biên vùng, từng ô trống, mọi ô trong tầm với, đường nhìn, điểm tựa, người chơi. Server tự suy ra vật liệu/hình dạng; không nhận geometry, điểm hoặc vị trí nhân vật do client gán. Di chuyển nhanh chỉ nhận tên hai trạm cố định.

`WorkshopRepository` dùng transaction khóa cùng hàng world. `workshop_history` lưu cấu kiện, owner, request ID và audit gỡ. `workshop_cells` có PRIMARY KEY(world,x,y,z): một transaction phải chiếm được tất cả ô hoặc rollback. Cộng/trừ điểm và revision trong cùng transaction. Request ID được tra cả lịch sử chùa lẫn lịch sử xưởng. Tất cả thay đổi dùng chung hàng đợi `WorldService.serial`, tránh event/revision chồng nhau giữa hai chế độ.

Client đồng bộ `piece-built`, `piece-removed`, và `Snapshot.pieces`; phát hiện revision hụt thì xin snapshot đầy đủ. Gỡ cần đúng owner, tầm với và đường nhìn, hoặc API admin có token. Gỡ trừ một điểm, lưu lý do, không cascade các phần phía trên. Lặp gỡ bị từ chối.

`WorkshopRenderer` dùng `ChunkRenderer` trên tọa độ lưới nhỏ, scale group 0,25; một chunk 16³ tương ứng cạnh 4 m. Chỉ rebuild các chunk có ô thay đổi và chunk giáp biên. Preview dùng một mesh thay đổi hình dạng, không phải một mesh cho mỗi viên đã xây. Catalog UI dùng SVG tự sinh từ cùng ô hình học, không tải ảnh ngoài. Hai bên dùng cùng callback va chạm trong `stepBody`.

## Trợ giúp từng viên và âm thanh

`shared/navigation.ts` tìm đường trên các mặt voxel có thể đứng: bốn hướng, nhảy lên một khối, xuống tối đa hai khối. Goal phải nhìn thấy ô trong tầm xây và không chỉ hợp lệ ở đúng một tia sát mép. Server `AutoBuilder` chọn một đích thuộc công trình yêu cầu, giữ chỗ trong phiên, tạo input cho cùng `stepBody` với người chơi. Không sửa tọa độ trực tiếp. `PlayerState.building` đồng bộ động tác tay; client theo dõi avatar thật của mình bằng camera thứ ba. Sau mỗi lần lưu viên gạch, nhân vật hạ búa rồi máy chủ tìm ô kế tiếp của cùng công trình. Mỗi danh tính có tối đa một phiên tự xây. Sự kiện trực tiếp mang mã phiên của đúng nhân vật thực hiện, kể cả khi hai tab dùng chung danh tính.

Trước commit, `WorldService.autoPlace` kiểm tra lại đầy đủ tầm, đường nhìn, điểm tựa, ô trống và người chơi; SQL sử dụng cùng transaction/revision/contribution. Migration 003 bổ sung `placements.source`, default manual cho lịch sử cũ. Hủy/đổi khu/mất kết nối dừng việc đi; transaction đã bắt đầu được đợi kết thúc và ghi nhận đúng một lần. Lỗi hoặc đường bị chặn không tạo điểm. Thêm ba bậc giàn giáo ở sau chánh điện để nối sàn cao với mái; không đổi bất kỳ tọa độ blueprint đã lưu nào.

`PrayerAudio` quản lý AudioContext, cache hai file giọng, hàng đợi xác nhận, mute và trạng thái mở khóa bằng tương tác thật. `GameSfx` dùng cùng AudioContext/mute, nhưng có công tắc riêng. Tiếng bước chân dựa trên di chuyển thật; build/remove dựa trên sự kiện server đã commit; hiệu ứng UI phản hồi cục bộ. Không gọi API ElevenLabs khi chạy game. Giao diện trợ giúp nằm trong `assist-ui.ts`, bảng âm thanh mở theo yêu cầu để giữ thoáng khu vực 3D.

## Camera người chơi và lớp hai tay

`client/render/player-view.ts` tách điều khiển camera khỏi mô phỏng server. Mặc định góc thứ ba, lựa chọn thứ nhất chỉ đọc từ cài đặt đã lưu; toàn cảnh là trạng thái UI riêng. Camera quét thể tích qua lưới voxel/cấu kiện 25 cm tại vị trí cần vẽ. Hai tay dùng scene riêng và depth pass riêng để không bị vật thể sát mặt cắt mất; chuyển động tay dựa trên quãng đường thực và sự kiện xây xác nhận. Camera thứ nhất không lắc theo tay. `settings-ui.ts` cung cấp lựa chọn và `main.ts` giữ nguyên luật đặt/gỡ từ mắt nhân vật.

### Nội suy chuyển động

`client/movement.ts`: `LocalMotion` dùng bước vật lý 1/30 giây giống server và nội suy mỗi khung hình; server correction chỉ xử lý khi có state mới, phần sai lệch hiển thị giảm dần. Sai lệch lớn/travel reset ngay. `PoseTrack` đệm 90 ms cho người khác và nhân vật đang Tự Động, nội suy trong thời gian mô phỏng `TempleState.tick`, xoay qua góc ngắn nhất, không dự đoán vượt mẫu cuối khi mất mạng. Room gửi patch 30 Hz. Chân xoay từ hông với `WalkCycle` theo quãng đường, giảm dần về đứng; camera dùng đúng vị trí hiển thị của thân và làm êm phần xoay/độ dài tay đòn. Vị trí dựng hình không được dùng để cấp quyền đặt gạch. Xem [kế hoạch và phạm vi](SMOOTH-MOVEMENT.md).

Renderer giới hạn DPR 1,5 và shadow map 2048 để giảm tải Retina; cấu kiện, texture và voxel vẫn giữ nguyên.

### Khung quay Reels 16:9

1. Phần giao diện đặt canvas hiện tại vào giữa nền tối. Nút thoát, bắt đầu chơi và ẩn/hiện điều khiển nằm ở phần nền tối. Bên trong khung, game dùng lại cần trái, nút nhảy, nút xây, nút Tự Động và nút âm thanh. Điều khiển thu về theo chiều rộng thực tế của khung ngang. Phím P đổi chế độ cả khi chuột đang bị khóa.
2. Renderer lấy kích thước từ vùng chứa canvas. Khi vùng này đổi, game cập nhật bộ đệm ảnh và ma trận chiếu. Khi quay ngang, bộ đệm có tỷ lệ 16:9 và tối đa 1920 × 1080 pixel.
3. Camera toàn cảnh lấy kích thước công trình từ bản thiết kế. Camera chơi dành khoảng trống ở đáy và mép phải cho phụ đề và giao diện video. Khi góc máy thứ ba lùi để lấy cả người và mái, tia chọn gạch đi theo hướng nhìn của nhân vật. Góc nhìn thứ nhất dùng lớp vẽ hai tay hiện có.
4. Kiểm tra kích thước, bố cục camera, bàn phím và chuột khi bật, đổi cỡ cửa sổ và thoát. OBS lấy hình từ cửa sổ game đang chơi.

### Bộ điều khiển trên màn hình

1. Gắn cần di chuyển, vùng vuốt nhìn, nút nhảy và nút xây vào màn hình chơi. Mỗi ngón tay giữ riêng thao tác của nó.
2. Ghép đầu vào cảm ứng và bàn phím trước bước mô phỏng. Client dùng cùng giá trị hướng và tốc độ cho dự đoán tại chỗ và gói gửi tới server. Nút xây gọi chung thao tác đặt gạch hoặc cấu kiện hiện có.
3. Kiểm tra đa chạm, nhả tay, đổi góc nhìn, mở bảng, chuyển Reels và trở lại. Thử thao tác trên một thế giới riêng trước khi mở bản phát hành trên máy.

## Danh mục, ngắm cảnh và dụng cụ

Registry trong `shared/architecture.ts` khai báo tám công trình, nhóm, điểm nhìn và lối vào. Bốn lô ở `shared/community-architecture.ts` mở rộng khuôn viên hiện có. Các ô gạch được ghi điểm giữ tọa độ và vật liệu qua lần cập nhật. Máy chủ nhận mã địa điểm khi người chơi bấm **Ghé thăm**, tra lối vào và trả về tư thế mới. Chọn ảnh trong danh mục chỉ đổi cảnh đang ngắm.

Ba chế độ ngắm cảnh, theo nhân vật và quay Reels dùng chung một camera, renderer và vòng lặp. OrbitControls chỉ điều khiển camera khi ngắm. Ảnh trong danh mục được dựng từ mô hình thật. Lựa chọn dụng cụ được lưu trên máy, đồng bộ cho từng nhân vật và đi cùng sự kiện xây thành công. Vung tay vào khoảng trống là một sự kiện hiển thị có giới hạn tần suất. Chỉ giao dịch xây mới có thể cộng điểm.

Pháp đường phục vụ các bản đọc từ chính máy chủ game. Trình phát tạm nhường câu niệm xây dựng, dừng khi người chơi đóng phòng nghe hoặc rời khỏi khu vực. 

## Khuôn viên phía nam và phương tiện

Máy chủ Colyseus tạo đội xe từ danh mục trong `shared/vehicles.ts`. Ghế lái thuộc một phiên. Khách gửi thao tác ga, lái, phanh, lên hoặc xuống. Máy chủ kiểm tra khoảng cách, ghế trống, giới hạn đường, va chạm với người và xe khác, rồi đồng bộ tư thế cho cả phòng. Khi rời phiên, máy chủ giải phóng ghế. Vị trí xe tồn tại trong phiên thế giới. PostgreSQL tiếp tục quản lý việc xây dựng và điểm đóng góp. Các giới hạn mặt đường, vị trí đỗ và hình học của khu mới nằm trong `shared/campus.ts`.

Xe, chân tay người ngồi và camera dùng cùng tư thế nội suy. Góc nhìn thứ nhất đặt mắt trong khoang lái. Trong góc nhìn thứ ba, camera kiểm tra vật cản giữa xe và người xem. Trò chơi đi qua bục ở sân vườn dùng đúng vị trí chân nhân vật và những khối thăng bằng đã xây. Chuông và mõ dùng vị trí pháp khí trong chánh điện để máy chủ xác nhận tương tác.

## Tượng trong gian thờ

Hai pho tượng dùng tệp GLB cục bộ có sẵn hình học, màu bề mặt, độ nhám và chi tiết chạm khắc. Chánh điện dùng ba phần của cùng một bản quét gồm tượng, hào quang và đài sen. Pháp đường dùng một bản quét riêng. `TempleInterior` tải từng mô hình bất đồng bộ vào cảnh Three.js đang chạy. Di chuyển giữa khu tham quan và khu xây giữ lại các mô hình này. Máy chủ dùng hình va chạm đơn giản cho đồ thờ và lối đi. [Nguồn hiện vật](../THIRD_PARTY_NOTICES.md)

## Phân khu tham quan và xây thêm

Máy chủ cung cấp hai phòng Colyseus của cùng khuôn viên. Phòng tham quan mở sẵn toàn bộ thiết kế và các tiện ích để đi chơi, với va chạm theo công trình hoàn chỉnh. Phòng xây thêm dùng trạng thái đã lưu trong PostgreSQL, gồm các viên gạch và cấu kiện tự do. Người chơi chuyển phòng qua nút chỉ khu, giữ cùng danh tính và số điểm. Mỗi phòng có người chơi, ghế xe và lượt dùng trò chơi riêng. Cảnh tham quan hoàn chỉnh được dựng từ mẫu ở bộ nhớ, không tạo giao dịch góp gạch vào cơ sở dữ liệu.
