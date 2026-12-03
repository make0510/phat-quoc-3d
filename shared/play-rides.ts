import { key, type Vec3, type VoxelMap } from './world.js';
import type { ShapeKind } from './architecture.js';

export type PlayRideId='swing-west'|'swing-east'|'slide-main'|'slide-small';
export type PlayKind='swing'|'slide';
export type GardenRide={id:PlayRideId;kind:PlayKind;label:string;entry:Vec3;required:Vec3[]};
export type PlayRidePose={id:PlayRideId;kind:PlayKind;rider:string;elapsed:number};
const point=(x:number,y:number,z:number)=>({x,y,z});
function swing(id:PlayRideId,x:number):GardenRide{
  const required:Vec3[]=[];
  for(const dx of [0,1])for(const y of [1,2,3,4])required.push(point(x+dx,y,40));
  return {id,kind:'swing',label:'Xích đu',entry:point(x+1,1.001,40.5),required};
}
function slide(id:PlayRideId,x:number,columns:number,label:string):GardenRide{
  const required:Vec3[]=[];
  for(let i=0;i<4;i++)for(let j=0;j<columns;j++)required.push(point(x+j,4-i,44+i));
  return {id,kind:'slide',label,entry:point(x+columns/2,5.001,43.4),required};
}
export const PLAY_RIDES:readonly GardenRide[]=[
  swing('swing-west',33),swing('swing-east',36),
  slide('slide-main',45,2,'Cầu trượt đôi'),slide('slide-small',44,1,'Cầu trượt nhỏ')
];
export const PLAY_RIDE_BY_ID=new Map<string,GardenRide>(PLAY_RIDES.map(item=>[item.id,item]));
export const SLIDE_SECONDS=1.75;
export const SWING_PIVOT_Y=4.02, SWING_LENGTH=2.51;
export function swingAngle(elapsed:number){
  return .61*(1-Math.exp(-elapsed*1.45))*Math.sin(elapsed*Math.sqrt(9.81/SWING_LENGTH));
}
export function playRiderPose(id:string,elapsed:number){
  const ride=PLAY_RIDE_BY_ID.get(id);
  if(!ride)return;
  const {x,z}=ride.entry,time=Math.max(0,elapsed);
  if(ride.kind==='swing'){
    const angle=swingAngle(time);
    return {x,y:SWING_PIVOT_Y-SWING_LENGTH*Math.cos(angle)-.59,z:z-SWING_LENGTH*Math.sin(angle),swingTilt:angle,
      yaw:Math.PI,pitch:-.06,vy:0,grounded:false,building:false};
  }
  const t=Math.min(1,time/SLIDE_SECONDS);
  // Accelerate off the lip, then coast across the shallow runout onto the lawn.
  const s=t*t*(3-2*t), travel=5.05*s;
  const runout=Math.max(0,Math.min(1,(t-.78)/.22));
  const stand=runout*runout*(3-2*runout);
  return {x,y:Math.max(1.07,5.07-travel)-.60+.531*stand,z:44+travel,seatedWeight:1-stand,yaw:Math.PI,pitch:-.10,vy:0,grounded:false,building:false};
}
export function playRideBuilt(ride:GardenRide,voxels:VoxelMap){
  return ride.required.every(p=>voxels.has(key(p.x,p.y,p.z)));
}
export function atPlayRide(ride:GardenRide,p:Vec3){
  const e=ride.entry;
  if(ride.kind==='slide')return Math.abs(p.y-e.y)<.20 && Math.abs(p.x-e.x)<1.24 && p.z>=41.7&&p.z<=44.70;
  return Math.abs(p.y-e.y)<.6&&Math.hypot(p.x-e.x,p.z-e.z)<=2.5;
}
export function nearbyPlayRide(body:Vec3,voxels:VoxelMap,states:Iterable<PlayRidePose>):GardenRide|undefined {
  if(body.x<30||body.x>49||body.z<37||body.z>46)return;
  let candidate:GardenRide|undefined,best=Infinity;
  for(const state of states){
    if(state.rider)continue;
    const ride=PLAY_RIDE_BY_ID.get(state.id);
    if(!ride||!atPlayRide(ride,body)||!playRideBuilt(ride,voxels))continue;
    const d=Math.hypot(ride.entry.x-body.x,ride.entry.z-body.z);
    if(d<best){best=d;candidate=ride;}
  }
  return candidate;
}
export function playExit(ride:GardenRide,elapsed:number,free:(p:Vec3)=>boolean){
  const early=ride.kind==='slide'&&elapsed<SLIDE_SECONDS*.48;
  const base=ride.entry;
  const offset=ride.kind==='swing'?-SWING_LENGTH*Math.sin(swingAngle(elapsed)):0;
  const z=ride.kind==='swing'?base.z+Math.sign(offset||1)*Math.max(1.2,Math.abs(offset)+.25):early?42.5:49.05;
  const y=early?5.001:1.001;
  for(const dz of [0,.65,-.75,-1.6])for(const dx of [0,.85,-.85,1.65,-1.65]){
    const p=point(base.x+dx,y,z+dz);
    if(free(p))return p;
  }
}

// A permanent narrow chute shares the old deck and stairs, leaving every previously
// saved cell of the community-built double slide in the same place.
export function installSmallSlide(terrain:VoxelMap,shapes:Map<string,ShapeKind>){
  for(let i=0;i<4;i++){
    const k=key(44,4-i,44+i);
    terrain.set(k,5);shapes.set(k,'slide');
  }
}
