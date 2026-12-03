import { PROJECTS, type Project } from '../shared/architecture.js';
import { TOOLS } from '../shared/tools.js';

const publicIllustrations=new Set(['banyan-grove','parking','meditation-garden','reading-porch']);
const catalogImage=(id:string)=>`/catalog/${id}.${publicIllustrations.has(id)?'svg':'jpg'}`;

const categories={temple:'Các ngôi chùa', monument:'Tháp, lầu và cổng', community:'Sinh hoạt cộng đồng'} as const;
function projectTile(project:Project){
  return `<button type="button" class="site-card" data-project="${project.id}" aria-pressed="false">
    <img src="${catalogImage(project.id)}" alt="" width="320" height="152" loading="lazy">
    <strong>${project.name}</strong><small>${project.description}</small><small data-opening="${project.id}" hidden></small></button>`;
}

export function buildLibrary(){
  return `<nav class="site-toolbar" aria-label="Khám phá và xây dựng">
    <button type="button" data-library="projects" aria-haspopup="dialog">Hạng mục <span>⌄</span></button>
    <button type="button" data-library="outing" aria-haspopup="dialog">Đi chơi <span>⌄</span></button>
    <button type="button" data-library="tools" aria-haspopup="dialog">Dụng cụ <span>⌄</span></button>
    <button type="button" class="area-toggle" data-change-area>Công Trình</button>
    <button type="button" id="listen-open" hidden>Nghe kinh</button>
  </nav>`;
}
export function libraryDialog(){
  return `<dialog class="game-dialog" id="build-library" aria-labelledby="library-title">
    <header><h2 id="library-title">Công trình</h2><button type="button" class="round-close" data-close-library aria-label="Đóng danh mục">×</button></header>
    <div class="library-tabs"><button type="button" data-change-area>Công Trình</button><button type="button" data-library="projects">Hạng mục</button><button type="button" data-library="outing">Đi chơi</button><button type="button" data-library="tools">Dụng cụ</button></div>
    <div id="library-projects">${(Object.keys(categories) as Array<keyof typeof categories>).map(group=>`<section><h3>${categories[group]}</h3><div class="site-grid">${PROJECTS.filter(p=>p.group===group).map(projectTile).join('')}</div></section>`).join('')}
      <button type="button" id="workshop-button" class="workshop-link"><strong>Xưởng xây tự do</strong><small>Chọn cấu kiện để tự thiết kế</small><span>↗</span></button></div>
    <div id="library-outing" class="campus-links" hidden>${[
      ['banyan-grove','banyan-grove','Sân đa công quả','Lấy chổi, quét lá đa · Mỗi lá vào xọt được một niệm'],
      ['parking','parking','Nhà xe phía Nam','Ô tô, siêu xe và xe đạp · Đường lái thử ven vườn'],
      ['sanctuary','sanctuary','Vào chánh điện','Thăm gian thờ Phật, chuông và mõ'],
      ['play-garden','play-garden','Sân chơi Đồng Tâm','Nhảy từ bục cờ xanh đến bục cờ vàng'],
      ['meditation-garden','meditation-garden','Vườn nghe kinh','Gác nghỉ giữa vườn · Nghe kệ Pháp Cú'],
      ['sutra-hall','sutra-hall','Pháp đường Tịnh Âm','Ghé phòng nghe kinh trong khu chùa']
    ].map(([id,image,name,description])=>`<button type="button" class="site-card" data-destination="${id}">
      <img src="${catalogImage(image)}" alt="" width="320" height="152" loading="lazy"><strong>${name}</strong><small>${description}</small></button>`).join('')}</div>
    <div id="library-tools" class="tool-grid" hidden>${TOOLS.map(t=>`<button type="button" data-tool="${t.id}" aria-pressed="false">
      <img src="/catalog/tool-${t.id}.jpg" width="150" height="120" alt=""><strong>${t.name}</strong></button>`).join('')}</div>
  </dialog>`;
}
export const overviewBar=()=>`<div id="overview-controls" aria-label="Ngắm công trình" hidden>
  <small class="orbit-help">Kéo để xoay · Cuộn để zoom · F/R hạ/nâng · Nhấp đúp vào xe để xem gần</small>
  <button type="button" data-orbit="left" aria-label="Xoay sang trái" title="Xoay trái">↶</button>
  <button type="button" data-orbit="right" aria-label="Xoay sang phải" title="Xoay phải">↷</button>
  <button type="button" data-orbit="lower" aria-label="Hạ máy quay" aria-keyshortcuts="F" title="Hạ máy quay (F)">↓</button>
  <button type="button" data-orbit="raise" aria-label="Nâng máy quay" aria-keyshortcuts="R" title="Nâng máy quay (R)">↑</button>
  <button type="button" data-orbit="in" aria-label="Tiến gần" title="Tiến gần">＋</button>
  <button type="button" data-orbit="out" aria-label="Lùi xa" title="Lùi xa">−</button>
  <button type="button" data-orbit="reset" title="Trở về góc ngắm ban đầu">Góc đầu</button>
  <button type="button" id="visit-project">Ghé thăm</button>
</div>`;
