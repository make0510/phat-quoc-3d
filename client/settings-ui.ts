export const settingsPanel=()=>`
  <section id="settings" class="settings panel" role="dialog" aria-labelledby="settings-title" hidden>
    <div class="audio-heading"><strong id="settings-title">Cài đặt trò chơi</strong><button id="settings-close" aria-label="Đóng cài đặt">×</button></div>
    <button type="button" id="character-open" aria-haspopup="dialog">Nhân vật và trang phục <span aria-hidden="true">↗</span></button>
    <h3>Góc nhìn khi chơi</h3>
    <div class="perspective-options" role="group" aria-label="Góc nhìn nhân vật">
      <button id="camera-third" aria-pressed="true"><strong>Thấy nhân vật</strong><small>Đi và xây ở góc nhìn thứ ba</small></button>
      <button id="camera-first" aria-pressed="false"><strong>Góc nhìn thứ nhất</strong><small>Nhìn qua mắt, thấy hai tay làm việc</small></button>
    </div>
    <p id="camera-description">Camera theo sau để thấy nhân vật di chuyển và xây chùa.</p>
    <p class="settings-note">Áp dụng cho cả xây tay và Tự Động. Lựa chọn được nhớ trên máy này.</p>
    <h3>Sổ công đức</h3>
    <p id="wallet-summary">Vào chơi để xem số dư.</p>
    <p class="settings-note">3 niệm tích được 1 âm đức. Mỗi lần tốc biến ghi −1 Dương đức.</p>
    <div class="control-settings">
      <label for="touch-layout-select">Bộ điều khiển</label>
      <select id="touch-layout-select">
        <option value="auto">Tự chọn theo thiết bị</option>
        <option value="screen">Nút trên màn hình</option>
        <option value="keys">Bàn phím và chuột</option>
      </select>
      <label for="look-sensitivity">Độ nhạy xoay <output id="look-value" for="look-sensitivity"></output></label>
      <input id="look-sensitivity" type="range" min="50" max="180" step="5" value="100">
      <label><input id="settings-blueprint" type="checkbox" checked> Hiện bản thiết kế chùa</label>
    </div>
    <button id="settings-done" class="primary-button">Xong <span>✓</span></button>
  </section>`;

export function bindControlPreferences(onLayoutChange: () => void) {
  const layout = document.querySelector<HTMLSelectElement>('#touch-layout-select')!;
  const quick = document.querySelector<HTMLInputElement>('#welcome-touch')!;
  const slider = document.querySelector<HTMLInputElement>('#look-sensitivity')!;
  const value = document.querySelector<HTMLOutputElement>('#look-value')!;
  const coarse = matchMedia('(pointer: coarse)');
  let usedTouch = false;
  let sensitivity = 1;
  const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key: string, setting: string) => { try { localStorage.setItem(key, setting); } catch {} };
  const saved = read('phatquoc.controls');
  layout.value = saved === 'screen' || saved === 'keys' ? saved : 'auto';
  const initial = Number(read('phatquoc.look-sensitivity'));
  if (initial >= 50 && initial <= 180) slider.value = String(initial);
  function refreshSensitivity() {
    sensitivity = slider.valueAsNumber / 100;
    value.value = slider.value + '%';
  }
  function refreshLayout() {
    quick.checked = layout.value === 'screen' || (layout.value === 'auto' && (coarse.matches || usedTouch));
    if (document.body.classList.contains('touch-layout') !== quick.checked) {
      document.body.classList.toggle('touch-layout', quick.checked);
      onLayoutChange();
    }
  }
  function changeLayout() { save('phatquoc.controls', layout.value); refreshLayout(); }
  quick.addEventListener('change', () => { layout.value = quick.checked ? 'screen' : 'keys'; changeLayout(); });
  layout.addEventListener('change', changeLayout);
  slider.addEventListener('input', () => { refreshSensitivity(); save('phatquoc.look-sensitivity', slider.value); });
  coarse.addEventListener('change', refreshLayout);
  // Hybrid laptops can report a mouse as the primary pointer while the player is using the touchscreen.
  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && !usedTouch) { usedTouch = true; refreshLayout(); }
  }, { capture: true });
  refreshSensitivity();
  refreshLayout();
  return { get touchLayout() { return quick.checked; }, get sensitivity() { return sensitivity; } };
}
