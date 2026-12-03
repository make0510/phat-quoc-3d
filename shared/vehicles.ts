import { PLAYER_HEIGHT, PLAYER_RADIUS } from './physics.js';
import { roadOffset, scenicRoadDistance, GARAGE_BAYS } from './campus.js';
import { getVoxel, Material, WORLD_LIMIT, WORLD_SOUTH_LIMIT, type Vec3, type VoxelMap } from './world.js';

export type VehicleKind='car'|'bicycle';
export type VehicleModel='sedan'|'suv'|'van'|'pickup'|'sport'|'grand-tourer'|'bike'|'road-bike';
export type VehicleHome=Vec3&{id:string;model:VehicleModel;kind:VehicleKind;name:string;role:string;yaw:number};
export type VehiclePose=Vec3&{id:string;model:VehicleModel;kind:VehicleKind;yaw:number;speed:number;steer:number;rider:string};
export type DriveInput={seq:number;throttle:number;steer:number;brake:boolean};

function home(model:VehicleModel,name:string,role:string,pose:Vec3&{yaw:number}):VehicleHome{
  const kind=model==='bike'||model==='road-bike'?'bicycle':'car';
  return {id:model,model,kind,name,role,...pose};
}
// Five vehicles face out of the garage. The grand tourer and bicycles occupy the open apron.
export const VEHICLES:readonly VehicleHome[]=[
  home('sedan','Sen Trắng','Ô tô du lịch',GARAGE_BAYS[0]),home('suv','Thông Xanh','Xe đa dụng',GARAGE_BAYS[1]),
  home('van','An Lạc','Xe đưa đón',GARAGE_BAYS[2]),home('pickup','Đất Nâu','Xe bán tải',GARAGE_BAYS[3]),
  home('sport','Bình Minh','Xe thể thao',GARAGE_BAYS[4]),home('grand-tourer','Hoàng Hôn','Xe đường trường',{x:-40,y:1.001,z:90,yaw:Math.PI}),
  home('bike','Tre Xanh','Xe đạp dạo',{x:-24,y:1.001,z:88.5,yaw:Math.PI}),home('road-bike','Gió Sớm','Xe đạp đường trường',{x:-21,y:1.001,z:88.5,yaw:Math.PI})
];
export const VEHICLE_BOARD_REACH=3.2;
export const PARKED_INPUT:DriveInput={seq:0,throttle:0,steer:0,brake:true};
export function validDriveInput(value:unknown):value is DriveInput{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const p=value as DriveInput;
  return Object.keys(p).length===4&&Number.isSafeInteger(p.seq)&&p.seq>=0&&
    Number.isFinite(p.throttle)&&Math.abs(p.throttle)<=1&&Number.isFinite(p.steer)&&Math.abs(p.steer)<=1&&typeof p.brake==='boolean';
}
export function vehicleSeat(v:VehiclePose):Vec3{
  const car = v.kind === 'car';
  const side = car ? -0.32 : 0, along = car ? 0.12 : 0.10;
  const cos = Math.cos(v.yaw), sin = Math.sin(v.yaw);
  return {x: v.x+side*cos+along*sin, y: v.y+(car ? 0.22 : 0.28), z: v.z-side*sin+along*cos};
}
export function withinBoardReach(v:VehiclePose,body:Vec3){
  return Math.hypot(v.x-body.x,v.y-body.y,v.z-body.z)<=VEHICLE_BOARD_REACH;
}

// All widths and lengths are half-extents. Use four separating axes for rotated vehicles and voxel cells.
type Footprint={x:number;z:number;c:number;s:number;w:number;l:number};
function footprint(v:VehiclePose):Footprint{
  const car=v.kind==='car';
  return {x:v.x,z:v.z,c:Math.cos(v.yaw),s:Math.sin(v.yaw),w: car ? 0.9 : 0.31, l: car ? 1.95 : 0.92};
}
function overlaps(a:Footprint,b:Footprint){
  const dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(dx)>a.l+a.w+b.l+b.w||Math.abs(dz)>a.l+a.w+b.l+b.w)return false;
  const ca=Math.abs(a.c*b.c+a.s*b.s),sa=Math.abs(a.s*b.c-a.c*b.s);
  return Math.abs(dx*a.c-dz*a.s)<a.w+b.w*ca+b.l*sa && Math.abs(dx*a.s+dz*a.c)<a.l+b.w*sa+b.l*ca &&
    Math.abs(dx*b.c-dz*b.s)<b.w+a.w*ca+a.l*sa && Math.abs(dx*b.s+dz*b.c)<b.l+a.w*sa+a.l*ca;
}
export function vehicleBlocksBody(v:VehiclePose,p:Vec3){
  if(Math.abs(v.x-p.x)>3||Math.abs(v.z-p.z)>3||p.y>=v.y+1.65||p.y+PLAYER_HEIGHT<=v.y)return false;
  return overlaps(footprint(v),{x:p.x,z:p.z,c:1,s:0,w:PLAYER_RADIUS,l:PLAYER_RADIUS});
}
export function grassContact(v:VehiclePose,map:VoxelMap){
  const box=footprint(v);
  let soft=0;
  for(const side of [-1,1])for(const end of [-1,1]){
    const x=box.x+side*box.w*.89*box.c+end*box.l*.66*box.s;
    const z=box.z-side*box.w*.89*box.s+end*box.l*.66*box.c;
    const material=getVoxel(map,x,v.y-.08,z);
    if(material===Material.Grass||material===Material.Dirt)soft+=.25;
  }
  return soft;
}
function supportsWheel(map:VoxelMap,x:number,z:number){
  const material=getVoxel(map,x,0,z);
  if(material===Material.Asphalt||material===Material.Grass||material===Material.Dirt)return true;
  // Cross the stone verge between the asphalt and lawn. Interior pedestrian courts stay pedestrian-only.
  return material===Material.Paving&&(Math.abs(roadOffset(x+.5,z+.5))<5.8||scenicRoadDistance(x+.5,z+.5)<4.5);
}
export function vehicleFits(v:VehiclePose,map:VoxelMap,vehicles:Iterable<VehiclePose>,walkers:Iterable<Vec3>,solidFixture?:(p:Vec3)=>boolean){
  const box=footprint(v);
  for(const side of [-box.w,0,box.w])for(const along of [-box.l,0,box.l]){
    const x=box.x+side*box.c+along*box.s,z=box.z-side*box.s+along*box.c;
    if(Math.abs(x)>WORLD_LIMIT||z< -WORLD_LIMIT||z>WORLD_SOUTH_LIMIT)return false;
  }
  for(const other of vehicles)if(other.id!==v.id&&overlaps(box,footprint(other)))return false;
  for(const p of walkers)if(vehicleBlocksBody(v,p))return false;

  const rx=box.w*Math.abs(box.c)+box.l*Math.abs(box.s),rz=box.w*Math.abs(box.s)+box.l*Math.abs(box.c);
  for(let x=Math.floor(v.x-rx);x<=Math.floor(v.x+rx);x++)for(let z=Math.floor(v.z-rz);z<=Math.floor(v.z+rz);z++){
    if(!overlaps(box,{x:x+.5,z:z+.5,c:1,s:0,w:.5,l:.5}))continue;
    if(!supportsWheel(map,x,z)||getVoxel(map,x,1,z)||getVoxel(map,x,2,z))return false;
    if(solidFixture){
      for(const dx of [.25,.75])for(const dz of [.25,.75]){
        if(solidFixture({x:x+dx,y:v.y,z:z+dz})&&overlaps(box,{x:x+dx,z:z+dz,c:1,s:0,w:.25,l:.25}))return false;
      }
    }
  }
  return true;
}

const forwardLimit: Record<VehicleModel,number> = {
  sedan:10, suv:10, pickup:10, van:10, sport:13, 'grand-tourer':13, bike:5.6, 'road-bike':7
};
const approach=(a:number,b:number,amount:number)=>a+Math.sign(b-a)*Math.min(Math.abs(b-a),amount);
export type TireContact={grass:number;lateralSpeed:number};
export function stepVehicle(v:VehiclePose,input:DriveInput,dt:number,clear:(next:VehiclePose)=>boolean,contact?:TireContact){
  const bike=v.kind==='bicycle';
  const grass=contact?.grass??0;
  const limit = (input.throttle < 0 ? (bike ? 1.6 : 3.2) : forwardLimit[v.model])*(1-grass*.21);
  const requested = input.brake ? 0 : input.throttle * limit;
  const coastingDrag = bike ? 1.6 : 2.5, drivingForce = bike ? 4.5 : 7.4;
  const acceleration = input.brake ? (bike ? 10 : 17)*(1-grass*.30)
    : input.throttle ? drivingForce*(1-grass*.24) : coastingDrag*(1+grass*.64);
  const speed=approach(v.speed,requested,acceleration*dt);
  const steer=approach(v.steer,input.steer,4*dt);
  v.steer=steer;
  if(Math.abs(speed)<.001){v.speed=0;if(contact)contact.lateralSpeed=0;return;}
  // Wheel angle bends the path with signed speed. Reversing also reverses the turn.
  const turn=-speed*Math.tan(steer*(bike ? 0.55 : 0.62))/(bike ? 1.16 : 2.48)*dt;
  const heading=v.yaw+turn*.5;
  let sideStep=0;
  if(contact&&dt>0){
    const cornering=turn/dt*speed;
    const slip=grass*Math.max(-1.35,Math.min(1.35,cornering*(bike?.047:.095)));
    contact.lateralSpeed+=(slip-contact.lateralSpeed)*(1-Math.exp(-(grass?5.5:13)*dt));
    sideStep=contact.lateralSpeed*dt;
  }
  const next:VehiclePose={id:v.id,kind:v.kind,model:v.model,rider:v.rider,steer,speed,
    x:v.x-Math.sin(heading)*speed*dt+Math.cos(heading)*sideStep,y:v.y,z:v.z-Math.cos(heading)*speed*dt-Math.sin(heading)*sideStep,
    yaw:Math.atan2(Math.sin(v.yaw+turn),Math.cos(v.yaw+turn))};
  if(!clear(next)){v.speed=0;if(contact)contact.lateralSpeed=0;return;}
  v.speed=speed;v.x=next.x;v.z=next.z;v.yaw=next.yaw;
}

export function dismountPoint(v:VehiclePose,canStand:(p:Vec3)=>boolean):Vec3|undefined{
  const box=footprint(v);
  // Prefer the driver's door and then try the other side, rear and front.
  for(const gap of [.56,1.05,1.6]){
    for(const [side,along] of [[-box.w-gap,0],[box.w+gap,0],[0,box.l+gap],[0,-box.l-gap]]){
      const p={x:v.x+side*box.c+along*box.s,y:v.y,z:v.z-side*box.s+along*box.c};
      if(canStand(p))return p;
    }
  }
}
