import './touch-controls.css';

export const touchPanel = () => `
  <section id="touch-controls" aria-label="Điều khiển nhân vật" hidden>
    <div id="touch-stick" role="group" aria-label="Cần di chuyển. Kéo theo hướng muốn đi">
      <i class="pad-mark north" aria-hidden="true"></i><i class="pad-mark east" aria-hidden="true"></i>
      <i class="pad-mark south" aria-hidden="true"></i><i class="pad-mark west" aria-hidden="true"></i>
      <span id="touch-knob" aria-hidden="true"></span>
    </div>
    <button id="touch-jump" type="button" class="thumb-action">
      <i class="jump-mark" aria-hidden="true"></i><span>Nhảy / Leo</span>
    </button>
    <button id="touch-build" type="button" class="thumb-action">
      <i class="build-mark" aria-hidden="true"></i><span id="touch-build-label">Xây</span>
    </button>
    <button id="touch-sprint" type="button" class="thumb-action" aria-pressed="false" title="Bật hoặc tắt chạy nhanh">Chạy</button>
    <button id="touch-pause" type="button" class="thumb-action" aria-label="Tạm nghỉ" title="Tạm nghỉ">
      <i class="pause-mark" aria-hidden="true"></i>
    </button>
  </section>`;
