import type { Vec3 } from './world.js';

export const BANYAN_TREE={x:-20,y:1,z:57.5};
export const BANYAN_RACK={x:-14,y:1,z:61};
export const BANYAN_BIN={x:-13,y:1,z:58.5};
export const BANYAN_ARRIVAL={x:-15,y:1.001,z:62,yaw:.5,pitch:-.18};
export const BANYAN_VIEW={center:{x:-18.35,y:4.15,z:57.8},view:{x:-8,y:4.95,z:70.5}};
export const FALL_MS=3200;
export const LEAVES_PER_PATCH=20;
export const GROUND_PATCH_LIMIT=240;
export const SWEEP_LIMIT=300;
export const PAN_CAPACITY=1200;
export const SWEEP_INTERVAL_MS=650;
export const SWEEP_REACH=2.15;
export type BanyanLeaf={id:string;x:number;z:number;seed:number;bornAt:number;carrier:string;count?:number};
export const leafCount=(leaf:Pick<BanyanLeaf,'count'>)=>leaf.count??1;
export type GroveAction='equip'|'sweep'|'empty'|'return';
export type GroveWorkEvent={actorSession:string;action:GroveAction;leafIds:string[];leafCount?:number;recitations:number;serverTime:number};

export function insideBanyan(p:Vec3){
  return p.x>=-26&&p.x<=-10&&p.z>=52&&p.z<=64&&p.y>=.7&&p.y<5.5;
}
function near(p:Vec3,spot:Vec3,distance:number){
  return Math.abs(p.y-spot.y)<.4 && Math.hypot(p.x-spot.x,p.z-spot.z)<=distance;
}
export const nearBroomRack=(p:Vec3)=>near(p,BANYAN_RACK,2.15);
export const nearLeafBasket=(p:Vec3)=>near(p,BANYAN_BIN,2.05);

/** Both simulation and prediction include the visible fixtures, with clearance for a walker's radius. */
export function groveBlocksWalker(p:Vec3){
  if(!insideBanyan(p))return false;
  if(Math.hypot(p.x-BANYAN_TREE.x,p.z-BANYAN_TREE.z)<1.25)return true;
  if(p.y<1.95&&Math.hypot(p.x-BANYAN_BIN.x,p.z-BANYAN_BIN.z)<.74)return true;
  return p.y<2.5&&Math.abs(p.x-BANYAN_RACK.x)<.73&&Math.abs(p.z-BANYAN_RACK.z)<.48;
}

export function sweepReaches(p:Vec3&{yaw:number},leaf:Pick<BanyanLeaf,'x'|'z'>){
  if(!insideBanyan(p)||Math.abs(p.y-1)>.4)return false;
  const dx=leaf.x-p.x,dz=leaf.z-p.z,distance=Math.hypot(dx,dz);
  if(distance>SWEEP_REACH)return false;
  if(distance>.42&&(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)<distance*.12)return false;
  if(distance<.001)return true;
  const t=Math.max(0,Math.min(1,((BANYAN_TREE.x-p.x)*dx+(BANYAN_TREE.z-p.z)*dz)/(distance*distance)));
  return Math.hypot(p.x+t*dx-BANYAN_TREE.x,p.z+t*dz-BANYAN_TREE.z)>1;
}

export const isGroveAction=(value:unknown):value is GroveAction=>
  value==='equip'||value==='sweep'||value==='empty'||value==='return';
