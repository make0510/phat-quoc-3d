import { key, Material as M, type VoxelMap, type Vec3 } from './world.js';
import { WORKSHOP } from './workshop.js';
import { buildCommunityGrounds } from './community-architecture.js';
import { installSmallSlide } from './play-rides.js';
import { buildCampus } from './campus.js';
import { placeAreaGate } from './area-gate.js';

export type ProjectId='main-hall'|'bell-tower'|'lotus-pavilion'|'entrance'|'one-pillar'|'garden-temple'|'sutra-hall'|'play-garden'|'reading-porch';
export type Project={id:ProjectId;group:'temple'|'monument'|'community';name:string;description:string;icon:string;center:Vec3;view:Vec3};
export type RoofSpec={id:string;project:ProjectId;cx:number;cz:number;halfWidth:number;halfDepth:number;eave:number;rise:number};
export type ShapeKind='column'|'lattice-x'|'lattice-z'|'rail-x'|'rail-z'|'finial'|'scaffold'|'lotus-base'|'bench'|'lectern'|'lantern'|'rope'|'swing-seat'|'slide'|'balance-log'|'campus-roof'|'area-sign';
export const PROJECTS:Project[]=[
  {id:'main-hall',group:'temple',name:'Chánh điện An Lạc',description:'Ba tầng mái cong · Bệ đá · Cửa gỗ',icon:'01',center:{x:0,y:13,z:0},view:{x:39,y:23,z:65}},
  {id:'bell-tower',group:'monument',name:'Tháp chuông Từ Ân',description:'Tháp ba tầng · Chuông đồng · Mái cong',icon:'02',center:{x:-36,y:15,z:-10},view:{x:-5,y:24,z:41}},
  {id:'lotus-pavilion',group:'monument',name:'Lầu sen Thanh Tịnh',description:'Lầu gỗ · Hai lớp mái · Hồ sen',icon:'03',center:{x:36,y:7,z:10},view:{x:59,y:17,z:41}},
  {id:'entrance',group:'monument',name:'Tam quan Bồ Đề',description:'Ba lối vào · Mái ngói · Hoành phi',icon:'04',center:{x:0,y:6,z:50},view:{x:24,y:15,z:77}},
  {id:'one-pillar',group:'temple',name:'Chùa Liên Hoa',description:'Đài sen trên trụ đá · Cầu gỗ qua hồ',icon:'05',center:{x:-36,y:6,z:-43},view:{x:-15,y:17,z:-20}},
  {id:'garden-temple',group:'temple',name:'Chùa Trúc Lâm',description:'Ba gian gỗ · Ngói đất nung · Sân trúc',icon:'06',center:{x:0,y:5,z:-45},view:{x:17,y:13,z:-24}},
  {id:'sutra-hall',group:'community',name:'Pháp đường Tịnh Âm',description:'Hiên mở · Ghế gỗ · Phòng nghe kinh',icon:'07',center:{x:38,y:4,z:-36},view:{x:55,y:12,z:-14}},
  {id:'play-garden',group:'community',name:'Sân chơi Đồng Tâm',description:'Xích đu đôi · Cầu trượt · Đường thăng bằng',icon:'08',center:{x:39,y:3,z:46},view:{x:58,y:13,z:65}},
  {id:'reading-porch',group:'community',name:'Hiên kinh Từ Tâm',description:'Hiên gỗ bên sân Tây · Nghe kinh khi mở cửa',icon:'09',center:{x:-15,y:3.4,z:35},view:{x:-4,y:7.8,z:49}},
];
export const insideReadingPorch=(p:Vec3)=>p.x>=-18&&p.x<=-12&&p.z>=33&&p.z<=38.5&&Math.abs(p.y-1)<.45;
export const SUTRA_LISTENING_SPOT:Vec3={x:38.5,y:2.001,z:-35.5};
export function insideSutraHall(p:Vec3):boolean {
  return p.x>=29 && p.x<48 && p.z>=-41 && p.z< -29 && p.y>=1.9 && p.y<6.5;
}
const PROJECT_ARRIVALS:Record<ProjectId,Vec3>={
  'main-hall':{x:8.5,y:1.001,z:34.5},'bell-tower':{x:-36.5,y:1.001,z:1.5},
  'lotus-pavilion':{x:37.5,y:1.001,z:24.5},entrance:{x:.5,y:1.001,z:60.5},
  'one-pillar':{x:-35.5,y:1.001,z:-27.5},'garden-temple':{x:.5,y:1.001,z:-34.5},
  'sutra-hall':{x:38.5,y:2.001,z:-30.5},'play-garden':{x:39.5,y:1.001,z:54.5},'reading-porch':{x:-14.5,y:1.001,z:39.5}
};
export const projectArrival=(id:ProjectId)=>({...PROJECT_ARRIVALS[id],yaw:0,pitch:-.06});
export const STARTER_BLOCK={x:8,y:1,z:24};
// The old blueprint's maximum per-material counts, used to guarantee a lossless migration.
const LEGACY_MINIMUM:Record<number,number>={3:3,5:96,6:30,7:238,8:49};
export function roofHeight(roof:RoofSpec,x:number,z:number) {
  const dx=Math.abs(x-roof.cx),dz=Math.abs(z-roof.cz);
  const hip=Math.max(dz/roof.halfDepth,(dx-Math.max(0,roof.halfWidth-roof.halfDepth))/roof.halfDepth);
  const t=Math.max(0,Math.min(1,hip));
  const corner=Math.pow(Math.min(1,dx/roof.halfWidth),10)*Math.pow(Math.min(1,dz/roof.halfDepth),10);
  return roof.eave+roof.rise*Math.pow(1-t,1.32)+.9*Math.pow(t,10)+corner*.7;
}

export function generateArchitecture() {
  const terrain:VoxelMap=new Map(),design:VoxelMap=new Map(),fixed:VoxelMap=new Map(),visitorFinish:VoxelMap=new Map();
  const owners=new Map<string,ProjectId>(),shapes=new Map<string,ShapeKind>(),roofCells=new Map<string,string>();
  const roofs:RoofSpec[]=[];
  const put=(map:VoxelMap,x:number,y:number,z:number,m:number)=>map.set(key(x,y,z),m);
  const box=(map:VoxelMap,x1:number,x2:number,y1:number,y2:number,z1:number,z2:number,m:number)=>{
    for(let x=x1;x<=x2;x++)for(let y=y1;y<=y2;y++)for(let z=z1;z<=z2;z++)put(map,x,y,z,m);
  };
  const block=(p:ProjectId,x:number,y:number,z:number,m:number,shape?:ShapeKind)=>{
    const k=key(x,y,z);design.set(k,m);owners.set(k,p);if(shape)shapes.set(k,shape);
  };
  const volume=(p:ProjectId,x1:number,x2:number,y1:number,y2:number,z1:number,z2:number,m:number,shape?:ShapeKind)=>{
    for(let x=x1;x<=x2;x++)for(let y=y1;y<=y2;y++)for(let z=z1;z<=z2;z++)block(p,x,y,z,m,shape);
  };
  const column=(p:ProjectId,x:number,z:number,bottom:number,top:number)=>{
    block(p,x,bottom,z,M.Stone,'column');volume(p,x,x,bottom+1,top,z,z,M.Wood,'column');
  };
  const roof=(r:RoofSpec)=>{
    roofs.push(r);
    for(let x=Math.ceil(r.cx-r.halfWidth);x<r.cx+r.halfWidth;x++)for(let z=Math.ceil(r.cz-r.halfDepth);z<r.cz+r.halfDepth;z++){
      const y=Math.floor(roofHeight(r,x+.5,z+.5));block(r.project,x,y,z,M.Roof);roofCells.set(key(x,y,z),r.id);
      const adjacent=[[x-1,z],[x+1,z],[x,z-1],[x,z+1]].filter(([a,b])=>a>=Math.ceil(r.cx-r.halfWidth)&&a<r.cx+r.halfWidth&&b>=Math.ceil(r.cz-r.halfDepth)&&b<r.cz+r.halfDepth);
      const lower=Math.min(...adjacent.map(([a,b])=>Math.floor(roofHeight(r,a+.5,b+.5))));
      // The most curled corners need a short corbel to connect their voxel support graph.
      if(y-lower>1)block(r.project,x,y-1,z,M.Wood,'column');
    }
    const ridge=Math.max(1,Math.floor(r.halfWidth-r.halfDepth));
    for(let x=-ridge;x<=ridge;x++)block(r.project,r.cx+x,Math.floor(roofHeight(r,r.cx+x+.5,r.cz+.5))+1,r.cz,M.Gold,'finial');
  };
  // A generous stone forecourt, planted edges and two rectangular lotus ponds.
  for(let x=-70;x<=70;x++)for(let z=-70;z<=70;z++){
    const courtyard=Math.abs(x)<29&&z>-23&&z<57;
    const sidePath=Math.abs(x)<48&&z>-24&&z<0;
    const pond=x>27&&x<47&&z>0&&z<24;
    const m=pond?M.Water:courtyard||sidePath?M.Paving:M.Grass;
    put(terrain,x,0,z,m);put(terrain,x,-1,z,M.Dirt);
  }
  // Raised main terrace; its exposed vertical walls receive stone-block textures.
  box(terrain,-21,21,1,3,-17,12,M.Wall);box(terrain,-21,21,4,4,-17,12,M.Stone);
  for(let z=13;z<=22;z++){
    const top=Math.max(0,4-Math.floor((z-13)/2));
    if(top)box(terrain,-12,12,1,top,z,z,M.Stone);
  }
  const hall:ProjectId='main-hall';
  for(const x of [-17,-11,-5,5,11,17])for(const z of [-12,8])column(hall,x,z,5,11);
  // Main hall side/back walls and front latticed doors; the central passage stays open.
  for(const x of [-17,17])for(let z=-11;z<8;z++)for(let y=5;y<=10;y++){
    const lattice=y>=7&&y<=9&&z%5!==0;
    block(hall,x,y,z,lattice?M.Wood:M.Wall,lattice?'lattice-z':undefined);
  }
  for(let x=-16;x<17;x++)for(let y=5;y<=10;y++){
    block(hall,x,y,-12,y>=7&&y<=9&&x%5!==0?M.Wood:M.Wall,y>=7&&y<=9&&x%5!==0?'lattice-x':undefined);
    if(Math.abs(x)>2&&x%6!==0)block(hall,x,y,5,M.Wood,'lattice-x');
  }
  volume(hall,-17,17,11,11,-12,8,M.Wood);
  roof({id:'hall-lower',project:hall,cx:0,cz:-2,halfWidth:21,halfDepth:14,eave:12,rise:6});
  // Enclosed clerestories between the three independent roof tiers.
  for(const [w,d,bottom,top] of [[14,8,17,20],[9,5,24,27]]){
    for(let x=-w;x<=w;x++)for(const z of [-2-d,-2+d])for(let y=bottom;y<top;y++)block(hall,x,y,z,M.Wood,'lattice-x');
    for(let z=-2-d;z<=-2+d;z++)for(const x of [-w,w])for(let y=bottom;y<top;y++)block(hall,x,y,z,M.Wood,'lattice-z');
    volume(hall,-w,w,top-1,top-1,-2-d,-2+d,M.Wood);
  }
  roof({id:'hall-middle',project:hall,cx:0,cz:-2,halfWidth:16,halfDepth:10,eave:20,rise:5});
  roof({id:'hall-upper',project:hall,cx:0,cz:-2,halfWidth:11,halfDepth:7,eave:27,rise:4});
  // Terrace balustrades: voxel owners remain authoritative; fine balusters render as instances.
  for(const x of [-21,21])for(let z=-17;z<=12;z++)block(hall,x,5,z,M.Stone,'rail-z');
  for(let x=-21;x<=21;x++){
    block(hall,x,5,-17,M.Stone,'rail-x');if(Math.abs(x)>12)block(hall,x,5,12,M.Stone,'rail-x');
  }
  for(let z=13;z<=21;z++)for(const x of [-12,-3,3,12]){
    const top=Math.max(0,4-Math.floor((z-13)/2));block(hall,x,top+1,z,M.Stone,'rail-z');
  }
  for(const x of [-8,8])volume(hall,x,x,1,4,24,24,M.Stone,'column');
  // Side bell tower, three storeys and a real open belfry.
  const tower:ProjectId='bell-tower';const tx=-37,tz=-11;
  box(terrain,tx-7,tx+7,1,1,tz-7,tz+7,M.Stone);box(terrain,tx-6,tx+6,2,2,tz-6,tz+6,M.Stone);
  for(const x of [-4,4])for(const z of [-4,4])column(tower,tx+x,tz+z,3,26);
  for(const y of [9,17,25]){
    volume(tower,tx-5,tx+5,y,y,tz-5,tz+5,M.Wood);
    for(let x=-5;x<=5;x++)for(const z of [-5,5])block(tower,tx+x,y+1,tz+z,M.Stone,'rail-x');
    for(let z=-5;z<=5;z++)for(const x of [-5,5])block(tower,tx+x,y+1,tz+z,M.Stone,'rail-z');
  }
  for(let i=0;i<3;i++)roof({id:`tower-${i}`,project:tower,cx:tx,cz:tz,halfWidth:9-i*1.25,halfDepth:9-i*1.25,eave:10+i*8,rise:3.8});
  // Pavilion by the water.
  const pavilion:ProjectId='lotus-pavilion';const px=37,pz=12;
  box(terrain,px-6,px+6,1,1,pz-6,pz+6,M.Stone);box(terrain,px-5,px+5,2,2,pz-5,pz+5,M.Wood);
  for(const x of [-4,4])for(const z of [-4,4])column(pavilion,px+x,pz+z,3,9);
  volume(pavilion,px-4,px+4,9,9,pz-4,pz+4,M.Wood);
  for(let x=-5;x<=5;x++)for(const z of [-5,5])if(z<0||Math.abs(x)>1)block(pavilion,px+x,3,pz+z,M.Stone,'rail-x');
  for(let z=-5;z<=5;z++)for(const x of [-5,5])block(pavilion,px+x,3,pz+z,M.Stone,'rail-z');
  roof({id:'pavilion-lower',project:pavilion,cx:px,cz:pz,halfWidth:8,halfDepth:8,eave:10,rise:4});
  volume(pavilion,px-2,px+2,14,15,pz-2,pz+2,M.Wood);
  roof({id:'pavilion-upper',project:pavilion,cx:px,cz:pz,halfWidth:4,halfDepth:4,eave:16,rise:2.8});
  box(terrain,px-1,px+1,1,1,pz+6,pz+9,M.Stone);
  // The final two boardwalk spans reach the south shore without requiring a step on water.
  box(terrain,px-1,px+1,1,1,pz+10,pz+11,M.Wood);
  // Three-opening gate, with smaller flanking roofs.
  const gate:ProjectId='entrance';
  for(const x of [-17,-6,6,17])for(const z of [49,51])column(gate,x,z,1,8);
  volume(gate,-17,17,8,8,49,51,M.Wood);
  roof({id:'gate-center',project:gate,cx:0,cz:50,halfWidth:9,halfDepth:4,eave:10,rise:3.7});
  for(const x of [-13,13])roof({id:`gate-${x}`,project:gate,cx:x,cz:50,halfWidth:7,halfDepth:4,eave:8,rise:2.7});
  for(const x of [-25,25])box(terrain,x,x,1,2,-21,50,M.Wall);
  // Open-tread timber work stair: no giant solid wall hiding the building.
  for(let i=0;i<30;i++){
    for(const x of [24,25]){put(terrain,x,i+1,19-i,M.Scaffold);shapes.set(key(x,i+1,19-i),'scaffold');}
    if(i%5===0)for(const x of [24,25])box(terrain,x,x,1,i,19-i,19-i,M.Scaffold);
  }
  box(terrain,10,25,30,30,-11,-10,M.Scaffold);
  // Each high building has an accessible work stair. Keep these temporary
  // structures out of design/blueprint so saved placement coordinates are stable.
  const tread=(x:number,y:number,z:number)=>{
    const k=key(x,y,z);if(design.has(k))return;
    terrain.set(k,M.Scaffold);shapes.set(k,'scaffold');
  };
  // Three small descending treads connect the hall's high platform to its
  // upper roof. Keep them outside blueprint slots and persisted construction.
  for(let i=0;i<3;i++)for(const x of [9,10])tread(x,29-i,-9+i);
  for(const [sx,sz,height,endX] of [[-50,15,30,-37],[49,29,18,37],[22,64,14,0]]){
    for(let i=0;i<height;i++)for(const x of [sx,sx+1]){
      tread(x,i+1,sz-i);
      if(i%6===0)for(let y=1;y<=i;y++)if(!design.has(key(x,y,sz-i)))terrain.set(key(x,y,sz-i),M.Scaffold);
    }
    for(let x=Math.min(sx,endX);x<=Math.max(sx+1,endX);x++)for(const z of [sz-height,sz-height+1])tread(x,height,z);
  }
  // Reach the side plates and north eaves of the great hall from the service yard.
  for(let i=0;i<8;i++)for(const x of [19,20])tread(x,i+1,-24+i);
  for(let z=-16;z<=9;z++)for(const x of [19,20])tread(x,8,z);
  for(let x=-10;x<=18;x++)for(const z of [-16,-15])tread(x,8,z);
  for(const z of [-15,-7,1,8])for(let y=5;y<8;y++)tread(20,y,z);
  for(const x of [-10,-3,6,14])for(let y=5;y<8;y++)tread(x,y,-16);

  // Deterministic construction zones. Preserve an intact front silhouette while
  // leaving real columns, back wings and roof sections for cooperative building.
  const priority=(k:string,m:number)=>{
    const [x,y,z]=k.split(',').map(Number),owner=owners.get(k)!;
    if(x===8&&z===24)return 10000-y;
    if(owner===hall&&x===17&&z===8)return 9000-y;
    if(owner===hall&&m===M.Wood&&y===11)return 5000+x-z;
    const center=PROJECTS.find(p=>p.id===owner)!.center;
    return (z<center.z?900:0)+(x>center.x?300:0)+(owner!==hall?150:0)+x*.2-y*.1-z*.4;
  };
  const blueprint:VoxelMap=new Map();
  for(const material of [...new Set(design.values())]){
    const candidates=[...design].filter(([,m])=>m===material).map(([k])=>k).sort((a,b)=>priority(b,material)-priority(a,material)||a.localeCompare(b));
    const count=Math.min(candidates.length,Math.max(LEGACY_MINIMUM[material]??0,Math.round(candidates.length*.12)));
    for(const k of candidates.slice(0,count))blueprint.set(k,material);
  }
  // Put working openings only in the seeded structure, after choosing the historical placement slots.
  const opening=(x:number,y:number,z:number,stairwell=false)=>{
    const k=key(x,y,z);
    if(blueprint.has(k))throw new Error(`Work access overlaps a placement at ${k}`);
    const original=design.get(k);
    if(original!==undefined&&!stairwell)visitorFinish.set(k,original);
    design.delete(k);owners.delete(k);shapes.delete(k);
  };
  // The rear clerestory door leads to the middle ridge. A transom below the east beam
  // also allows repairs after the deck above it has been completely tiled.
  for(const x of [0,1])for(const y of [24,25])opening(x,y,-7);
  opening(16,10,5);
  // Interior stairwells lead up through the bell floors, with inspection openings
  // below the northeast corner where the roof encloses the cap of the balustrade.
  for(const floor of [9,17])for(const x of [-40,-39]){
    for(const z of [-8,-9,-10])opening(x,floor,z,true);
    for(let i=0;i<6;i++){
      const y=floor-6+i,z=-5-i,k=key(x,y,z);
      tread(x,y,z);
      if(terrain.get(k)===M.Scaffold)visitorFinish.set(k,M.Wood);
    }
  }
  // Two public entry steps rise from the lawn to the tower's first interior flight.
  for(const x of [-40,-39]){
    visitorFinish.set(key(x,1,-3),M.Stone);
    visitorFinish.set(key(x,2,-4),M.Stone);
  }
  for(const [x,y,z] of [[-32,9,-15],[-32,9,-16],[-33,9,-16],[-33,17,-16]])opening(x,y,z);
  // Extend the live campus only after selecting the original blueprint. Its coordinates,
  // ordering and materials are also the targets of the v1 save migration.
  const additions=buildCommunityGrounds({terrain,block,volume,column,roof,box,owners,tread});
  for(const k of additions)blueprint.set(k,design.get(k)!);
  // A new open reading porch in the western forecourt. The rear wing, benches and lamps
  // are fitted by players. Every fixed and fitted part is withheld from visitors until approval.
  const porch:ProjectId='reading-porch';
  for(const x of [-18,-12])for(const z of [33,37])column(porch,x,z,1,4);
  for(const x of [-18,-12])volume(porch,x,x,4,4,33,37,M.Wood);
  for(const z of [33,37])volume(porch,-18,-12,4,4,z,z,M.Wood);
  roof({id:'reading-porch-roof',project:porch,cx:-15,cz:35,halfWidth:4.85,halfDepth:3.6,eave:5,rise:2});
  for(const x of [-17,-16,-14,-13])block(porch,x,1,34,M.Wood,'bench');
  block(porch,-15,1,33,M.Wood,'lectern');
  for(const x of [-17,-13])block(porch,x,3,37,M.Gold,'lantern');
  for(const [cell,owner] of owners){
    if(owner!==porch)continue;
    const [x,y,z]=cell.split(',').map(Number);
    if(y===1&&z===34||z===33&&x===-15&&y===1||y===3&&z===37||z===32&&y===5)
      blueprint.set(cell,design.get(cell)!);
  }
  // Curled roof corners can touch the slope only diagonally on the voxel grid.
  // A seeded timber corbel below them makes the six-neighbour build rule valid.
  for(const k of roofCells.keys()){
    const [x,y,z]=k.split(',').map(Number),below=key(x,y-1,z);
    if(!design.has(below)&&!terrain.has(below)&&![[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>design.has(key(x+dx,y,z+dz)))){
      terrain.set(below,M.Wood);shapes.set(below,'column');
    }
  }
  for(const [k,m] of design)if(!blueprint.has(k))fixed.set(k,m);
  // If a voxel was overwritten by a later roof/tier, stale shape tags must not hide it.
  for(const k of roofCells.keys())if(design.get(k)!==M.Roof)roofCells.delete(k);
  for(const k of roofCells.keys())shapes.delete(k);
  // Add an empty quarter-grid workshop without changing any saved blueprint slot.
  for(let x=WORKSHOP.minX;x<WORKSHOP.maxX;x++)for(let z=WORKSHOP.minZ;z<WORKSHOP.maxZ;z++)put(terrain,x,0,z,M.Paving);
  for(let z=30;z<=38;z++)for(let x=-30;x<=-24;x++){put(terrain,x,0,z,M.Paving);if(x===-25)for(let y=1;y<=2;y++)terrain.delete(key(x,y,z));}
  buildCampus(terrain,shapes);
  placeAreaGate(terrain,shapes);
  installSmallSlide(terrain,shapes);
  const base=new Map([...terrain,...fixed]);
  return {terrain,design,fixed,blueprint,base,visitorFinish,projects:PROJECTS,owners,shapes,roofs,roofCells};
}
