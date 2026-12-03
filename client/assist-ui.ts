export const assistPanel=()=>`
  <section id="assist" class="assist" aria-label="Xây chùa tự động">
    <p id="auto-description" role="status">Bấm một lần để xây liên tục</p>
    <button id="auto-build" class="auto-build-button" aria-pressed="false" title="Tự đi và xây liên tục cho công trình đang chọn"><span id="auto-symbol" aria-hidden="true">✦</span><span id="auto-label">Tự Động</span></button>
    <button id="sound-toggle" class="sound-toggle" aria-pressed="false" aria-label="Tắt toàn bộ âm thanh" title="Tắt toàn bộ âm thanh">♪</button>
    <button id="audio-menu" class="audio-menu" aria-expanded="false" aria-controls="audio-popover">Âm thanh <span aria-hidden="true">⌃</span></button>
    <div id="audio-popover" class="audio-popover panel" hidden>
      <div class="audio-heading"><strong>Giọng niệm & âm thanh</strong><button id="audio-close" aria-label="Đóng âm thanh">×</button></div>
      <div class="voice-options" role="group" aria-label="Chọn giọng niệm"><button id="voice-male" aria-pressed="true">Giọng nam</button><button id="voice-female" aria-pressed="false">Giọng nữ</button></div>
      <div class="audio-detail"><span id="audio-status">A Di Đà Phật · Tiếng Việt</span><button id="voice-preview">▷ Nghe thử</button></div>
      <div class="audio-toggles"><label><input id="chant-enabled" type="checkbox" checked> Giọng niệm</label><label><input id="sfx-enabled" type="checkbox" checked> Tiếng thao tác</label></div>
    </div>
  </section>`;
