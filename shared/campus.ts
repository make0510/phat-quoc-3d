import { key, Material as M, type Vec3, type VoxelMap } from './world.js';
import type { ShapeKind } from './architecture.js';

export const CAMPUS_GARAGE={minX:-46,maxX:-13,minZ:74,maxZ:84};
export const GARAGE_BAYS=[-42,-36,-30,-24,-18].map(x=>({x,y:1.001,z:81.5,yaw:Math.PI}));
export const CAMPUS_ARRIVAL={x:-29.5,y:1.001,z:92.5,yaw:0,pitch:-.04};
export const MEDITATION_ARRIVAL={x:29.5,y:1.001,z:85.5,yaw:0,pitch:-.04};
export const CAMPUS_VIEWS={
  parking:{center:{x:-29,y:2.7,z:82},view:{x:-5,y:18,z:109}},
  'meditation-garden':{center:{x:28,y:3.1,z:82},view:{x:47,y:15,z:104}},
};

// Signed distance from the centre line of the rounded rectangular visitor circuit.
export function roadOffset(x:number,z:number){
  const dx=Math.abs(x)-47.5,dz=Math.abs(z-82.5)-6;
  return Math.hypot(Math.max(0,dx),Math.max(0,dz))+Math.min(Math.max(dx,dz),0)-8;
}
// The outer route skirts the free-build plot on the west and rejoins both ends of the short circuit.
export function scenicRoadDistance(x:number,z:number){
  const side=Math.abs(x);
  if(z>=61){
    const t=Math.max(0,Math.min(1,((side-61.5)*-6+(z-61)*16)/292));
    return Math.hypot(side-61.5+6*t,z-61-16*t);
  }
  if(z>=-53.5)return Math.abs(side-61.5);
  if(side<=52.5)return Math.abs(z+62.5);
  return Math.abs(Math.hypot(side-52.5,z+53.5)-9);
}
export function campusDriveable(x:number,z:number){
  return Math.abs(roadOffset(x,z))<=4.25 || scenicRoadDistance(x,z)<=3.25 ||
    (x>=-45 && x<=-14 && z>=75 && z<=97) ||
    (x>=54 && x<=61.5 && z>=-28 && z<=-21) || (x>=-61.5 && x<=-54 && z>=4 && z<=11);
}
export function insideMeditationGarden(p:Vec3){
  return p.x>=22&&p.x<=37&&p.z>=78&&p.z<=88&&p.y>=.9&&p.y<5.4;
}

export function buildCampus(terrain:VoxelMap,shapes:Map<string,ShapeKind>){
  const cell=(x:number,y:number,z:number,material:number,shape?:ShapeKind)=>{
    const k=key(x,y,z);terrain.set(k,material);if(shape)shapes.set(k,shape);
  };
  for(let x=-70;x<=70;x++)for(let z=-67;z<=108;z++){
    if(z>70){cell(x,-1,z,M.Dirt);cell(x,0,z,M.Grass);}
    const px=x+.5,pz=z+.5,shoulder=Math.abs(roadOffset(px,pz))<5.6 || scenicRoadDistance(px,pz)<4.25;
    const plaza=(Math.abs(px)<4 && pz>=57 && pz<94)||(px>=-43&&px<=41&&pz>=84&&pz<=88)
      ||(px>=20&&px<=39&&pz>=75&&pz<=90)||(px>=50&&px<=54&&pz>=-27&&pz<=-24);
    if(campusDriveable(px,pz))cell(x,0,z,M.Asphalt);
    else if(shoulder||plaza)cell(x,0,z,M.Paving);
  }
  const column=(x:number,z:number,top:number)=>{
    cell(x,1,z,M.Stone,'column');
    for(let y=2;y<=top;y++)cell(x,y,z,M.Wood,'column');
  };
  // Open-sided motor court. The front and rear uprights bracket all five parking bays.
  for(const x of [-46,-39,-33,-27,-21,-13]){
    for(const z of [74,83])column(x,z,5);
    for(let z=74;z<=83;z++)cell(x,5,z,M.Wood);
  }
  for(let x=-46;x<=-13;x++){
    for(const z of [74,83])cell(x,5,z,M.Wood);
    cell(x,1,74,M.Wall);
    if(x%4!==0)for(let y=2;y<=3;y++)cell(x,y,74,M.Wood,'lattice-x');
  }
  for(let x=-47;x<=-12;x++)for(let z=73;z<=84;z++){
    const height=6+Math.floor(Math.min(z-73,84-z)/2);
    cell(x,height,z,M.Roof,'campus-roof');
  }
  for(let x=-47;x<=-12;x++)cell(x,9,78,M.Wood);

  // Open meditation pavilion with rows of seats and a broad, level central path.
  for(const x of [22,36])for(const z of [77,87])column(x,z,5);
  column(29,77,5);
  for(let x=22;x<=36;x++)for(const z of [77,87])cell(x,5,z,M.Wood);
  for(const x of [22,36])for(let z=77;z<=87;z++)cell(x,5,z,M.Wood);
  for(let x=20;x<=38;x++)for(let z=75;z<=89;z++){
    const inset=Math.min(x-20,38-x,z-75,89-z);
    const corner=Math.min(Math.abs(x-20),Math.abs(x-38))<2 && Math.min(Math.abs(z-75),Math.abs(z-89))<2;
    cell(x,6+Math.floor(inset*.6)+(corner?1:0),z,M.Terracotta,'campus-roof');
  }
  for(let x=26;x<=32;x++)cell(x,11,82,M.Gold,'finial');
  for(const z of [80,84])for(const x of [24,25,26,32,33,34])cell(x,1,z,M.Wood,'bench');
  cell(29,1,78,M.Wood,'lectern');
  for(const x of [24,34])cell(x,4,87,M.Gold,'lantern');

  // A paved walking loop with shaded seats occupies the garden between both destinations.
  for(let x=2;x<=18;x++)for(let z=75;z<=90;z++){
    const distance=Math.hypot((x-10)/1.05,z-82.5);
    if(distance>=4.9&&distance<=6.7)cell(x,0,z,M.Paving);
    if(distance<3.05)cell(x,0,z,M.Stone);
    if(distance<2.35)cell(x,0,z,M.Water);
  }
  for(const z of [78,87])for(const x of [8,9,10])cell(x,1,z,M.Wood,'bench');
  for(const x of [-9,16])for(const z of [78,90]){
    column(x,z,2);cell(x,3,z,M.Gold,'lantern');
  }
}
