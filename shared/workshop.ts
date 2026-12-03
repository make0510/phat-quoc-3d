import type { ToolId } from './tools.js';
import { templeFurnitureOverlaps } from './temple-interior.js';
import { BUILD_REACH, key, neighbors, type Vec3, type VoxelMap } from './world.js';
import { EYE_HEIGHT, PLAYER_HEIGHT, PLAYER_RADIUS } from './physics.js';

export const UNIT=.25;
export const WORKSHOP={minX:-56,maxX:-30,minZ:22,maxZ:44,minY:1,maxY:17,limit:2500};
export const WORKSHOP_SPAWN={x:-43.5,y:1.001,z:48.5};
export const WORKSHOP_VIEW={x:-19,y:18,z:66};
export type Cell=Vec3;
export type PieceDefinition={id:string;name:string;category:'Nền & gạch'|'Khung gỗ'|'Mái & trang trí';description:string;material:number;cells:Cell[]};
const shape=(w:number,h:number,d:number,keep:(x:number,y:number,z:number)=>boolean=()=>true)=>{
  const out:Cell[]=[];for(let x=0;x<w;x++)for(let y=0;y<h;y++)for(let z=0;z<d;z++)if(keep(x,y,z))out.push({x,y,z});return out;
};
// IDs and geometry are persistence contracts. Add new IDs instead of changing saved shapes.
export const PIECES:PieceDefinition[]=[
  {id:'brick',name:'Gạch nhỏ',category:'Nền & gạch',description:'Xếp tường, viền sân, hoa văn',material:12,cells:shape(2,1,1)},
  {id:'stone',name:'Đá vuông',category:'Nền & gạch',description:'Móng, bệ tượng và trụ đá',material:3,cells:shape(2,2,2)},
  {id:'slab',name:'Phiến đá',category:'Nền & gạch',description:'Sàn mỏng, hiên và mặt bậc',material:3,cells:shape(4,1,4)},
  {id:'stairs',name:'Bậc thang',category:'Nền & gạch',description:'Bốn bậc nhỏ, mỗi bậc 25 cm',material:3,cells:shape(4,4,4,(_x,y,z)=>y<=z)},
  {id:'beam',name:'Dầm gỗ',category:'Khung gỗ',description:'Nối cột, kèo và khung cửa',material:5,cells:shape(4,1,1)},
  {id:'column',name:'Đốt cột',category:'Khung gỗ',description:'Chồng từng đốt để tạo cột cao',material:5,cells:shape(2,4,2)},
  {id:'panel',name:'Vách gỗ',category:'Khung gỗ',description:'Tường mỏng, cửa và bình phong',material:5,cells:shape(4,4,1)},
  {id:'window',name:'Cửa ô thoáng',category:'Khung gỗ',description:'Khung có lỗ mở, ghép thành cửa',material:5,cells:shape(4,4,1,(x,y)=>x===0||x===3||y===0||y===3)},
  {id:'roof-slope',name:'Ngói dốc',category:'Mái & trang trí',description:'Ghép các hàng ngói theo độ dốc',material:13,cells:shape(4,2,4,(_x,y,z)=>y<=Math.floor(z/2))},
  {id:'roof-curve',name:'Mái cong',category:'Mái & trang trí',description:'Bo mái hắt, xoay để ghép góc mái',material:13,cells:shape(4,3,4,(_x,y,z)=>y<=[0,0,1,2][z])},
  {id:'railing',name:'Lan can đá',category:'Mái & trang trí',description:'Tay vịn và trụ cho hiên, cầu thang',material:3,cells:shape(4,4,1,(x,y)=>y===0||y===3||x%2===0)},
  {id:'finial',name:'Đầu đao',category:'Mái & trang trí',description:'Nét cong trang trí đỉnh và đầu mái',material:8,cells:shape(4,4,1,(x,y)=>y>=[0,0,0,1][x]&&y<=[0,0,1,3][x])},
];
export const PIECE_MAP=new Map(PIECES.map(p=>[p.id,p]));
export type PieceRequest={requestId:string;piece:string;rotation:number;x:number;y:number;z:number};
export type Piece=Omit<PieceRequest,'requestId'> & {id:string;playerId:string};
export type PieceEvent={administrative?:boolean;actorSession?:string;tool?:ToolId;piece:Piece;revision:number;score:number;playerId:string};
export function rotatedCells(id:string,rotation:number):Cell[] {
  const cells=PIECE_MAP.get(id)?.cells;if(!cells)return [];
  const turns=((rotation%4)+4)%4;const rotated=cells.map(({x,y,z})=>turns===0?{x,y,z}:turns===1?{x:-z,y,z:x}:turns===2?{x:-x,y,z:-z}:{x:z,y,z:-x});
  const minX=Math.min(...rotated.map(c=>c.x)),minZ=Math.min(...rotated.map(c=>c.z));
  return rotated.map(c=>({x:c.x-minX,y:c.y,z:c.z-minZ}));
}
export function pieceCells(p:Pick<Piece,'x'|'y'|'z'|'piece'|'rotation'>) {return rotatedCells(p.piece,p.rotation).map(c=>({x:p.x+c.x,y:p.y+c.y,z:p.z+c.z}));}
export function pieceSize(id:string,rotation=0){const c=rotatedCells(id,rotation);return {x:Math.max(...c.map(p=>p.x))+1,y:Math.max(...c.map(p=>p.y))+1,z:Math.max(...c.map(p=>p.z))+1};}
export function inWorkshop(c:Cell){return c.x*UNIT>=WORKSHOP.minX&&(c.x+1)*UNIT<=WORKSHOP.maxX&&c.z*UNIT>=WORKSHOP.minZ&&(c.z+1)*UNIT<=WORKSHOP.maxZ&&c.y*UNIT>=WORKSHOP.minY&&(c.y+1)*UNIT<=WORKSHOP.maxY;}
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function validPiece(value:unknown):value is PieceRequest {
  if(!value||typeof value!=='object')return false;const p=value as PieceRequest;
  return uuid(p.requestId)&&PIECE_MAP.has(p.piece)&&Number.isInteger(p.rotation)&&p.rotation>=0&&p.rotation<=3&&[p.x,p.y,p.z].every(v=>Number.isSafeInteger(v)&&Math.abs(v)<1024)&&Object.keys(p).length===6&&Object.keys(p).every(k=>['requestId','piece','rotation','x','y','z'].includes(k));
}
export type FineHit=Cell & {normal:Cell;distance:number};
export function fineRay(origin:Vec3,direction:Vec3,reach:number,solid:(x:number,y:number,z:number)=>boolean):FineHit|null {
  const len=Math.hypot(direction.x,direction.y,direction.z);if(len<1e-8)return null;
  const d=[direction.x/len,direction.y/len,direction.z/len],p=[origin.x/UNIT,origin.y/UNIT,origin.z/UNIT],c=p.map(Math.floor),step=d.map(v=>v>=0?1:-1);
  const delta=d.map(v=>Math.abs(v)>1e-9?UNIT/Math.abs(v):Infinity),next=d.map((v,i)=>Math.abs(v)>1e-9?((c[i]+(v>0?1:0))-p[i])*UNIT/v:Infinity);
  let distance=0,normal={x:0,y:0,z:0};
  while(distance<=reach){if(solid(c[0],c[1],c[2]))return {x:c[0],y:c[1],z:c[2],normal,distance};let a=0;if(next[1]<next[a])a=1;if(next[2]<next[a])a=2;distance=next[a];c[a]+=step[a];next[a]+=delta[a];normal={x:0,y:0,z:0};normal[(['x','y','z'] as const)[a]]=-step[a];}return null;
}
export function attachPiece(hit:FineHit,id:string,rotation:number):Omit<PieceRequest,'requestId'> {
  const s=pieceSize(id,rotation),n=hit.normal;
  return {piece:id,rotation,x:hit.x+(n.x<0?-s.x:n.x),y:hit.y+(n.y<0?-s.y:n.y),z:hit.z+(n.z<0?-s.z:n.z)};
}
export class WorkshopWorld {
  pieces=new Map<string,Piece>();cells=new Map<string,string>();voxels:VoxelMap=new Map();
  clear(){this.pieces.clear();this.cells.clear();this.voxels.clear();}
  add(p:Piece){this.pieces.set(p.id,p);for(const c of pieceCells(p)){const k=key(c.x,c.y,c.z);this.cells.set(k,p.id);this.voxels.set(k,PIECE_MAP.get(p.piece)!.material);}}
  remove(id:string){const p=this.pieces.get(id);if(p)for(const c of pieceCells(p)){const k=key(c.x,c.y,c.z);this.cells.delete(k);this.voxels.delete(k);}this.pieces.delete(id);return p;}
  solid(x:number,y:number,z:number,world:VoxelMap){return this.cells.has(key(x,y,z))||world.has(key(Math.floor(x*UNIT),Math.floor(y*UNIT),Math.floor(z*UNIT)))||
    templeFurnitureOverlaps({x:(x+.5)*UNIT,y:(y+.5)*UNIT,z:(z+.5)*UNIT},0,0);}
  collides(body:Vec3){
    if(templeFurnitureOverlaps(body,PLAYER_RADIUS,PLAYER_HEIGHT))return true;
    if(body.x+PLAYER_RADIUS<WORKSHOP.minX||body.x-PLAYER_RADIUS>WORKSHOP.maxX||body.z+PLAYER_RADIUS<WORKSHOP.minZ||body.z-PLAYER_RADIUS>WORKSHOP.maxZ||body.y>WORKSHOP.maxY)return false;
    for(let x=Math.floor((body.x-PLAYER_RADIUS)/UNIT);x<=Math.floor((body.x+PLAYER_RADIUS)/UNIT);x++)for(let y=Math.floor((body.y+.001)/UNIT);y<=Math.floor((body.y+PLAYER_HEIGHT-.001)/UNIT);y++)for(let z=Math.floor((body.z-PLAYER_RADIUS)/UNIT);z<=Math.floor((body.z+PLAYER_RADIUS)/UNIT);z++)if(this.cells.has(key(x,y,z)))return true;return false;
  }
  placementError(p:Omit<PieceRequest,'requestId'>,position:Vec3,world:VoxelMap,players:Vec3[]) {
    if(this.pieces.size>=WORKSHOP.limit)return 'LIMIT';
    const cells=pieceCells(p);if(!cells.length||cells.some(c=>!inWorkshop(c)))return 'ZONE';
    if(cells.some(c=>this.solid(c.x,c.y,c.z,world)))return 'OCCUPIED';
    const eye={x:position.x,y:position.y+EYE_HEIGHT,z:position.z};
    const distance=(c:Cell)=>Math.hypot((c.x+.5)*UNIT-eye.x,(c.y+.5)*UNIT-eye.y,(c.z+.5)*UNIT-eye.z);
    if(cells.some(c=>distance(c)>BUILD_REACH))return 'REACH';
    if(!cells.some(c=>neighbors.some(([x,y,z])=>this.solid(c.x+x,c.y+y,c.z+z,world))))return 'SUPPORT';
    if(players.some(b=>cells.some(c=>b.x+PLAYER_RADIUS>c.x*UNIT&&b.x-PLAYER_RADIUS<(c.x+1)*UNIT&&b.z+PLAYER_RADIUS>c.z*UNIT&&b.z-PLAYER_RADIUS<(c.z+1)*UNIT&&b.y+PLAYER_HEIGHT>c.y*UNIT&&b.y<(c.y+1)*UNIT)))return 'PLAYER';
    const nearest=cells.reduce((a,b)=>distance(a)<distance(b)?a:b),to={x:(nearest.x+.5)*UNIT-eye.x,y:(nearest.y+.5)*UNIT-eye.y,z:(nearest.z+.5)*UNIT-eye.z};
    if(fineRay(eye,to,distance(nearest)-.01,(x,y,z)=>this.solid(x,y,z,world)))return 'BLOCKED';
    return null;
  }
  removalError(p:Piece,position:Vec3,world:VoxelMap){
    const eye={x:position.x,y:position.y+EYE_HEIGHT,z:position.z};const cells=pieceCells(p).sort((a,b)=>Math.hypot((a.x+.5)*UNIT-eye.x,(a.y+.5)*UNIT-eye.y,(a.z+.5)*UNIT-eye.z)-Math.hypot((b.x+.5)*UNIT-eye.x,(b.y+.5)*UNIT-eye.y,(b.z+.5)*UNIT-eye.z));
    const c=cells[0],to={x:(c.x+.5)*UNIT-eye.x,y:(c.y+.5)*UNIT-eye.y,z:(c.z+.5)*UNIT-eye.z},distance=Math.hypot(to.x,to.y,to.z);
    if(distance>BUILD_REACH)return 'REACH';
    const hit=fineRay(eye,to,distance+.01,(x,y,z)=>this.solid(x,y,z,world));
    return hit&&this.cells.get(key(hit.x,hit.y,hit.z))===p.id?null:'BLOCKED';
  }
}
