import { PIECES, pieceSize, type PieceDefinition } from '../shared/workshop.js';
import { PALETTE, key } from '../shared/world.js';

export function pieceIcon(piece:PieceDefinition){
  const cells=new Set(piece.cells.map(c=>key(c.x,c.y,c.z))),polygons:string[]=[];
  const iso=(x:number,y:number,z:number)=>`${50+(x-z)*7},${70+(x+z)*3.5-y*8}`;
  const poly=(v:number[][],opacity:number)=>`<polygon points="${v.map(([x,y,z])=>iso(x,y,z)).join(' ')}" fill="${PALETTE[piece.material]}" stroke="#504332" stroke-opacity=".14" stroke-width=".5"/><polygon points="${v.map(([x,y,z])=>iso(x,y,z)).join(' ')}" fill="${opacity>0?'#fff':'#000'}" opacity="${Math.abs(opacity)}"/>`;
  for(const {x,y,z} of [...piece.cells].sort((a,b)=>(a.x+a.z)-(b.x+b.z)||a.y-b.y)){
    if(!cells.has(key(x+1,y,z)))polygons.push(poly([[x+1,y,z],[x+1,y+1,z],[x+1,y+1,z+1],[x+1,y,z+1]],-.1));
    if(!cells.has(key(x,y,z+1)))polygons.push(poly([[x,y,z+1],[x+1,y,z+1],[x+1,y+1,z+1],[x,y+1,z+1]],-.2));
    if(!cells.has(key(x,y+1,z)))polygons.push(poly([[x,y+1,z],[x+1,y+1,z],[x+1,y+1,z+1],[x,y+1,z+1]],.15));
  }
  const corners=piece.cells.flatMap(c=>[0,1].flatMap(x=>[0,1].flatMap(y=>[0,1].map(z=>iso(c.x+x,c.y+y,c.z+z).split(',').map(Number)))));
  const minX=Math.min(...corners.map(p=>p[0])),maxX=Math.max(...corners.map(p=>p[0])),minY=Math.min(...corners.map(p=>p[1])),maxY=Math.max(...corners.map(p=>p[1]));
  return `<svg viewBox="${minX-10} ${minY-8} ${maxX-minX+20} ${maxY-minY+16}" aria-hidden="true">${polygons.join('')}</svg>`;
}
export function dimensions(id:string,rotation=0){const s=pieceSize(id,rotation);return [s.x,s.y,s.z].map(n=>String(n/4).replace('.',',')).join(' × ')+' m';}
export function kitPanel(){return `<section id="kit" class="kit panel" hidden>
  <div class="kit-heading"><div><span class="eyebrow">TỪ NHỮNG ĐIỀU NHỎ</span><h2>Bộ khối kiến trúc</h2></div><button id="kit-close" aria-label="Đóng bộ khối">×</button></div>
  <p class="kit-intro">Lưới 25 cm. Tự ghép từng viên, tự tạo dáng chùa.</p>
  <div class="kit-filters" role="group" aria-label="Nhóm cấu kiện"><button class="selected" data-kit-filter="all">Tất cả</button><button data-kit-filter="Nền & gạch">Nền & gạch</button><button data-kit-filter="Khung gỗ">Gỗ</button><button data-kit-filter="Mái & trang trí">Mái & nét</button></div>
  <div class="kit-grid">${PIECES.map((p,i)=>`<button class="piece-card ${i===0?'selected':''}" data-piece="${p.id}" data-category="${p.category}" aria-label="${p.name}, ${dimensions(p.id)}" aria-pressed="${i===0}">${pieceIcon(p)}<strong>${p.name}</strong><small>${dimensions(p.id)}</small></button>`).join('')}</div>
  <div class="piece-info"><strong id="piece-name">Gạch nhỏ</strong><span id="piece-size">${dimensions('brick')}</span><p id="piece-description">Xếp tường, viền sân, hoa văn</p></div>
  <div class="kit-actions"><button id="piece-rotate">↻ Xoay <kbd>R</kbd> <span id="piece-angle">0°</span></button><button id="piece-remove">Gỡ của mình <kbd>X</kbd></button></div>
  <p class="kit-note">Viền xanh: đặt được · Gỡ trả lại 1 điểm.<br><kbd>E</kbd> cất bộ khối để tiếp tục xây.</p>
  <button class="primary-button" id="kit-start">Vào xưởng để xây <span>↗</span></button>
</section><button class="kit-toggle" id="kit-toggle" hidden>▦ Bộ khối <kbd>E</kbd></button>
<div class="quick-kit" id="quick-kit" hidden>${PIECES.slice(0,6).map((p,i)=>`<button data-quick-piece="${p.id}" aria-label="Chọn ${p.name}"><kbd>${i+1}</kbd>${pieceIcon(p)}</button>`).join('')}<button id="kit-more">+6<br><small>cấu kiện</small></button></div>`;}
