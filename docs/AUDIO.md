# Âm thanh Phật Quốc 3D

Âm thanh được đóng gói ở `client/public/audio`, chạy local. Game không gửi văn bản, tên người chơi hoặc thao tác tới ElevenLabs khi chơi; không cần API key trong app.

## Hai giọng niệm

Thu lại ngày 09/11/2026 theo phản hồi phát âm. Nội dung đầu vào `A di đà phật.`, model ElevenLabs v3, `language_code: vi`, stability Robust. Hai bản mới đều được ElevenLabs Scribe nhận dạng thành **“A di đà phật.”**. Đây là kiểm tra transcript, không thay thế đánh giá sắc thái/phát âm bằng tai của người nghe.

| File | Giọng | Voice ID | Generation ID | Độ dài |
|---|---|---|---|---|
| adi-da-phat-male.mp3 | Phan Hưng | [private generation reference omitted] | [private generation reference omitted] | 0,96 giây |
| adi-da-phat-female.mp3 | Mai | [private generation reference omitted] | [private generation reference omitted] | 1,28 giây |

Nguồn: tài khoản ElevenLabs được người dùng kết nối; các giọng có sẵn trong thư viện. Không nhân bản giọng người dùng. Các bản v4 cũ bị thay thế, bản gốc lưu trong `.data/audio-originals` để đối chiếu khi phát triển.

Lời niệm đi với gạch và lá bỏ vào xọt sau khi máy chủ xác nhận cho chính người chơi. Không chồng giọng; nếu thao tác thủ công đến dồn thì gộp thông báo chờ, vẫn giữ đủ số điểm. Chuyển tab/thoát phiên sẽ xóa âm chờ. Nút nghe thử chủ động bật tiếng/giọng để nghe; mute dừng ngay âm đang phát. Lựa chọn giọng, mute và hai công tắc riêng được nhớ trên máy.

## Tiếng hành động

Bốn nguồn âm được tạo riêng bằng `eleven_text_to_sound_v2`, sau đó cắt khoảng im lặng, fade và cân biên độ bằng `scripts/prepare-sfx.py`. Không sử dụng âm thanh Minecraft.

| File | Nguồn / generation | Sử dụng |
|---|---|---|
| stone.wav | [private generation reference omitted] | Đặt gạch, đá, tường, ngói |
| wood.wav | [private generation reference omitted] | Đặt gỗ, cột, dầm |
| step.wav | [private generation reference omitted] | Bước chân, tiếp đất; thay lọc/tông theo mặt đá, gỗ, cỏ, nước |
| bell.wav | [private generation reference omitted] | Hoàn thành một công trình |

Tiếng gỡ có âm va chạm hạ tông và lớp vụn nhẹ. Nhảy, xoay cấu kiện, chọn, mở/đóng bảng, bắt đầu/dừng trợ giúp, chuyển khu và thao tác bị từ chối dùng tín hiệu Web Audio tự tạo. Tiếng bước chân dựa vào quãng đường thực đi, không phát khi chỉ giữ phím trước tường. Âm xây của người khác giảm theo khoảng cách và có hướng stereo. Giảm âm hiệu ứng lúc đang niệm; giới hạn số tiếng đồng thời để tránh chói và quá tải.

Các file âm thanh AI được tạo qua dịch vụ ElevenLabs theo yêu cầu của chủ dự án. Việc phân phối thương mại phụ thuộc quyền của gói ElevenLabs đã dùng; dự án không tự gán giấy phép nguồn mở cho các bản thu này.

## Nghe kệ trong Pháp đường Tịnh Âm

Hai bài nghe là lời diễn ý tiếng Việt do dự án soạn từ Kinh Pháp Cú. Kệ 5 thuộc **Phẩm Song Yếu**, nói về việc chấm dứt oán giận. Kệ 183 thuộc **Phẩm Phật Đà**, nói về tránh điều gây hại, vun bồi việc lành và giữ tâm trong sạch. Có thể đối chiếu nguyên văn Pāli tại SuttaCentral. [Kệ 5](https://suttacentral.net/dhp1-20/pli/ms#5) · [Kệ 183](https://suttacentral.net/dhp179-196/pli/ms#183)

Hai bài được tạo lại ngày 03/12/2026 bằng ElevenLabs, giọng thư viện Mai – Natural, accurate, bright, model Eleven v4, chỉ dẫn calm; giữ nguyên lời diễn ý. Tệp đóng gói AAC-LC mono 44,1 kHz: kệ 5 dài 11,65 giây (`phap-cu-5.m4a`), kệ 183 dài 9,64 giây (`phap-cu-183.m4a`). Cả tệp âm thanh và văn bản đều được phục vụ từ máy chủ game khi chơi. Bản thu macOS cũ không nằm trong bản phân phối công khai.

Chọn bài và bấm **Nghe bài**. Thanh thời gian cho phép nghe lại một đoạn. Bài đang nghe tạm dừng trong lúc phát câu niệm và tiếp tục từ vị trí cũ với mức âm lượng đã chọn. Bấm **Tạm dừng**, tắt tiếng game, đổi bài, đóng phòng nghe hoặc chuyển tab đều hủy việc phát tiếp cho tới lần bấm nghe kế tiếp.

## Sân chùa và phương tiện

Mười một bản thu hiệu ứng từ thư viện âm thanh HeyGen được đóng gói để chơi bằng localhost. Hai lớp tiếng động cơ dành cho nhóm xe thường và xe thể thao. Game thay đổi cao độ theo tốc độ, cấp số và chân ga, rồi trộn với tiếng bánh lăn. Xe đạp có tiếng xích khi đạp và tiếng líp khi thả trôi. Phím G và nút trên màn hình điều khiển còi hoặc chuông xe. Người đứng gần cùng nghe.

| Bản thu | Mã tài sản HeyGen | Trong game |
|---|---|---|
| engine-sport | [private generation reference omitted] | Động cơ xe thể thao |
| engine-tour | [private generation reference omitted] | Động cơ xe du lịch, xe tải |
| cycle-freewheel | [private generation reference omitted] | Líp khi thả trôi |
| cycle-chain | [private generation reference omitted] | Truyền động lúc đạp |
| brake-squeak | [private generation reference omitted] | Rà phanh khi đang chạy |
| car-door | [private generation reference omitted] | Đóng cửa lúc lên, xuống xe |
| garden-birds | [private generation reference omitted] | Chim ở sân đa |
| dry-leaves | [private generation reference omitted] | Lá cọ khi quét và trút xọt |
| swing-joint | [private generation reference omitted] | Khớp xích đu |
| slide-glide | [private generation reference omitted] | Bắt đầu trượt |
| cycle-bell | [private generation reference omitted] | Chuông ghi-đông |

## Gõ mõ trong chánh điện

Đứng gần mõ, bấm **Gõ mõ**, nhấn **G** hoặc nhấp vào thân mõ. Người chơi ở gần nghe cùng một cú gõ khi dùi chạm mõ. Loa trái và phải phản ánh vị trí nhạc cụ. Bản thu có tiếng đầu dùi bọc vải chạm gỗ và đuôi vang stereo được dựng riêng cho gian điện. Tắt âm hoặc tắt hiệu ứng có tác dụng riêng trên máy của từng người.

Nguồn âm trực tiếp là bản thu mokugyo của jonopodmore, được phát hành theo CC0. Tệp `wooden-fish.wav` được dựng từ một cú gõ bằng `scripts/audio/wooden-fish.py`. [Bản thu gốc trên Freesound](https://freesound.org/people/jonopodmore/sounds/607215/)

## Giọng biểu cảm nhân vật

Năm phản ứng dùng giọng công khai **Lewis – Imaginative & Expressive** trong HeyGen Voice, mã giọng `[private generation reference omitted]`, ngôn ngữ `vi`, mô hình do dịch vụ chọn. Mỗi tệp đóng gói là WAV PCM mono 24 kHz đã cắt bớt khoảng lặng ở biên và cân biên độ. Âm thanh phát trên máy người chơi. Mỗi lần chỉ phát một phản ứng. Câu niệm được ưu tiên, nút tắt hiệu ứng và nút tắt toàn bộ âm thanh đều áp dụng.

| Tệp WAV | Nội dung gửi HeyGen | Mã bản thu | Độ dài trong game |
|---|---|---|---|
| reaction-smile | Hì hì. | [private generation reference omitted] | 1,00 s |
| reaction-laugh | `[laughs] Ha ha!` | [private generation reference omitted] | 1,16 s |
| reaction-sad | Hầy… | [private generation reference omitted] | 1,53 s |
| reaction-annoyed | Hừ! | [private generation reference omitted] | 1,07 s |
| reaction-pain | Ái da! | [private generation reference omitted] | 0,93 s |

Trong tiếng ngã đau, âm lò xo **Cartoon boing** vào sau tiếng kêu 0,385 giây với mức đỉnh thấp hơn giọng khoảng 17 dB. Mã hiệu ứng trong thư viện HeyGen là `[private generation reference omitted]`.
