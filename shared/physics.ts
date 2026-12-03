import { getVoxel, WORLD_LIMIT, WORLD_SOUTH_LIMIT, type Vec3, type VoxelMap } from './world.js';
export const PLAYER_RADIUS=0.28;
export const PLAYER_HEIGHT=1.72;
export const EYE_HEIGHT=1.52;
export const TICK=1/30;
export type Input = { forward:number; strafe:number; yaw:number; pitch:number; jump:boolean; sprint?:boolean; seq:number };
export type Body = Vec3 & { vy:number; grounded:boolean; climbing?:boolean };
export const idleInput=():Input=>({forward:0,strafe:0,yaw:0,pitch:0,jump:false,seq:0});
export function intersectsBlock(body:Vec3, block:Vec3) {
  return body.x+PLAYER_RADIUS>block.x && body.x-PLAYER_RADIUS<block.x+1 && body.y+PLAYER_HEIGHT>block.y && body.y<block.y+1 && body.z+PLAYER_RADIUS>block.z && body.z-PLAYER_RADIUS<block.z+1;
}
export function collides(body:Vec3, map:VoxelMap,extra?:(body:Vec3)=>boolean) {
  if(extra?.(body))return true;
  if(Math.abs(body.x)>WORLD_LIMIT||body.z< -WORLD_LIMIT||body.z>WORLD_SOUTH_LIMIT) return true;
  for(let x=Math.floor(body.x-PLAYER_RADIUS);x<=Math.floor(body.x+PLAYER_RADIUS);x++)
    for(let y=Math.floor(body.y+0.001);y<=Math.floor(body.y+PLAYER_HEIGHT-0.001);y++)
      for(let z=Math.floor(body.z-PLAYER_RADIUS);z<=Math.floor(body.z+PLAYER_RADIUS);z++) if(getVoxel(map,x,y,z)) return true;
  return false;
}
type Climb = {
  start:Vec3; end:Vec3; top:number; duration:number; time:number;
  last:Vec3; vault:boolean;
};
const climbs=new WeakMap<Body,Climb>();
const heldClimb=new WeakSet<Body>();
export function resetClimb(body:Body){
  climbs.delete(body);heldClimb.delete(body);body.climbing=false;
}

const ease=(t:number)=>t*t*(3-2*t);
function climbPoint(c:Climb,t:number):Vec3{
  const liftEnd=c.vault?.38:.56, travelEnd=c.vault?.79:1;
  const lift=ease(Math.min(1,t/liftEnd));
  const along=ease(Math.max(0,Math.min(1,(t-liftEnd)/(travelEnd-liftEnd))));
  const down=c.vault?ease(Math.max(0,(t-travelEnd)/(1-travelEnd))):0;
  return {x:c.start.x+(c.end.x-c.start.x)*along,
    y:c.start.y+(c.top-c.start.y)*lift+(c.end.y-c.top)*down,
    z:c.start.z+(c.end.z-c.start.z)*along};
}

/** Inspect the first ledge directly ahead. Only fixed world blocks support the hands;
 * workshop pieces, moving vehicles and other supplied obstacles still veto the entire path. */
function planClimb(body:Body,yaw:number,map:VoxelMap,extra?: (p:Vec3)=>boolean):Climb|undefined{
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  const floor=Math.floor(body.y+.08);
  for(let reach=.30;reach<=.87;reach+=.075){
    const x=body.x+dx*reach,z=body.z+dz*reach;
    const lower=getVoxel(map,x,floor,z),upper=getVoxel(map,x,floor+1,z);
    if(!lower&&!upper)continue;
    const top=floor+(upper?2:1)+.003,rise=top-body.y;
    if(rise<.55||rise>2.10||getVoxel(map,x,top,z))return;
    const at=(distance:number,y:number)=>({x:body.x+dx*distance,y,z:body.z+dz*distance});
    let end=at(reach+.38,top),vault=false;
    if(!getVoxel(map,end.x,top-.06,end.z))return;
    if(rise<1.25){
      // A one-block parapet can be cleared completely when level ground exists beyond it.
      for(let beyond=.45;beyond<=1.18;beyond+=.10){
        const edge=at(reach+beyond,top);
        if(getVoxel(map,edge.x,top-.06,edge.z))continue;
        const landing=at(reach+beyond+PLAYER_RADIUS+.10,floor+.003);
        if(getVoxel(map,landing.x,landing.y-.06,landing.z)&&!collides(landing,map,extra)){
          end=landing;vault=true;
        }
        break;
      }
    }
    const start={x:body.x,y:body.y,z:body.z};
    const c:Climb={start,end,top,vault,duration:vault?.82:.41+.14*rise,time:0,last:start};
    for(let i=1;i<=36;i++)if(collides(climbPoint(c,i/36),map,extra))return;
    return c;
  }
}

function advanceClimb(body:Body,c:Climb,dt:number,map:VoxelMap,extra?: (p:Vec3)=>boolean){
  const time=Math.min(c.duration,c.time+dt);
  const steps=Math.max(1,Math.ceil((time-c.time)/(c.duration/36)));
  // A live construction edit or a vehicle can block a previously valid path.
  for(let i=1;i<=steps;i++){
    const p=climbPoint(c,(c.time+(time-c.time)*i/steps)/c.duration);
    if(collides(p,map,extra)){climbs.delete(body);body.climbing=false;body.vy=0;return;}
    Object.assign(body,p);c.last=p;
  }
  c.time=time;body.grounded=false;body.vy=0;body.climbing=true;
  if(time===c.duration){
    climbs.delete(body);body.climbing=false;
    body.grounded=collides({...body,y:body.y-.03},map,extra);
  }
}

export function stepBody(body:Body,input:Input,map:VoxelMap,dt:number,extra?:(body:Vec3)=>boolean,allowClimb=true) {
  if(!input.jump)heldClimb.delete(body);
  let c=climbs.get(body);
  if(c&&(!allowClimb||Math.hypot(body.x-c.last.x,body.y-c.last.y,body.z-c.last.z)>.35)){resetClimb(body);c=undefined;}
  if(!c&&allowClimb&&input.jump&&body.grounded&&input.forward>.3&&!heldClimb.has(body)){
    c=planClimb(body,input.yaw,map,extra);
    if(c){climbs.set(body,c);heldClimb.add(body);}
  }
  if(c){if(input.jump)heldClimb.add(body);advanceClimb(body,c,dt,map,extra);return;}
  body.climbing=false;
  const speed=input.sprint&&input.forward>0 ? 7.1 : 4.6;
  const scale=speed/Math.max(1,Math.hypot(input.forward,input.strafe));
  const dx=(Math.cos(input.yaw)*input.strafe-Math.sin(input.yaw)*input.forward)*scale*dt;
  const dz=(-Math.sin(input.yaw)*input.strafe-Math.cos(input.yaw)*input.forward)*scale*dt;
  let hitStep=false;
  for(const [axis,delta] of [['x',dx],['z',dz]] as const) {
    const old=body[axis]; body[axis]+=delta;
    if(collides(body,map,extra)){body[axis]=old;if(Math.abs(delta)>.001)hitStep=true;}
  }
  if(input.jump&&body.grounded&&(!heldClimb.has(body)||(hitStep&&input.forward>.3))) { body.vy=8.6; body.grounded=false; }
  body.vy-=23*dt;
  const movement=body.vy*dt; const substeps=Math.max(1,Math.ceil(Math.abs(movement)/0.15));
  body.grounded=false;
  for(let i=0;i<substeps;i++) {
    const old=body.y; body.y+=movement/substeps;
    if(collides(body,map,extra)) { body.y=old; body.grounded=body.vy<0; body.vy=0; break; }
  }
}
export function validInput(value:unknown):value is Input {
  if(!value||typeof value!=='object') return false;
  const v=value as Input;
  return [v.forward,v.strafe,v.yaw,v.pitch,v.seq].every(Number.isFinite)
    && Math.abs(v.forward)<=1&&Math.abs(v.strafe)<=1&&Math.abs(v.yaw)<=Math.PI*2
    && Math.abs(v.pitch)<=1.55 && Number.isSafeInteger(v.seq)&&v.seq>=0&&typeof v.jump==='boolean'&&(v.sprint===undefined||typeof v.sprint==='boolean');
}
