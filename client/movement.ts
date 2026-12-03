import { resetClimb, stepBody, TICK, type Body, type Input } from '../shared/physics.js';
import type { Vec3, VoxelMap } from '../shared/world.js';
import { DashBurst } from '../shared/dash.js';

export type Pose=Body&{yaw:number;pitch:number;building:boolean};
export const blend=(rate:number,dt:number)=>1-Math.exp(-rate*Math.max(0,dt));
export const angleDelta=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const distance=(a:Vec3,b:Vec3)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

/** Manual movement intent shared by the local prediction and the outgoing input packet. */
export class TravelAxis {
  private value = { forward: 0, strafe: 0 };

  reset() {
    this.value.forward = 0;
    this.value.strafe = 0;
  }

  update(forward: number, strafe: number, dt: number): Readonly<{ forward: number; strafe: number }> {
    const length = Math.max(1, Math.hypot(forward, strafe));
    const targetForward = forward / length;
    const targetStrafe = strafe / length;
    const deltaForward = targetForward - this.value.forward;
    const deltaStrafe = targetStrafe - this.value.strafe;
    const remaining = Math.hypot(deltaForward, deltaStrafe);
    // About 75 ms to full speed and 50 ms to brake. Preserve small analog deflections.
    const braking = this.value.forward * deltaForward + this.value.strafe * deltaStrafe < 0;
    const step = (braking ? 20 : 14) * Math.max(0, dt);
    if (remaining <= step) {
      this.value.forward = targetForward;
      this.value.strafe = targetStrafe;
    } else {
      this.value.forward += deltaForward * step / remaining;
      this.value.strafe += deltaStrafe * step / remaining;
    }
    return this.value;
  }
}

/** Render in server simulation time, slightly behind the newest network sample. */
export class PoseTrack {
  private samples:{at:number;p:Pose}[]=[];
  private offset?:number;
  constructor(readonly delay=90){}
  clear(){this.samples=[];this.offset=undefined;}
  push(p:Pose,at:number,receivedAt=at){
    const last=this.samples.at(-1);
    if(last&&(at<last.at||receivedAt-last.at-this.offset!>600||distance(p,last.p)>3))this.clear();
    const observed=receivedAt-at;
    this.offset=this.offset===undefined?observed:observed<this.offset?observed:this.offset+(observed-this.offset)*.02;
    if(this.samples.at(-1)?.at===at){this.samples[this.samples.length-1]={at,p:{...p}};return;}
    this.samples.push({at,p:{...p}});if(this.samples.length>24)this.samples.shift();
  }
  sample(now:number):Pose|undefined{
    if(!this.samples.length)return;
    const time=now-this.offset!-this.delay;
    while(this.samples.length>2&&this.samples[1].at<=time)this.samples.shift();
    const a=this.samples[0],b=this.samples[1];
    if(!b||time<=a.at)return {...a.p};
    const t=Math.max(0,Math.min(1,(time-a.at)/(b.at-a.at))),p={...a.p};
    for(const k of ['x','y','z','vy','pitch'] as const)p[k]=a.p[k]+(b.p[k]-a.p[k])*t;
    p.yaw=a.p.yaw+angleDelta(a.p.yaw,b.p.yaw)*t;
    if(t>=1){p.grounded=b.p.grounded;p.climbing=b.p.climbing;p.building=b.p.building;}
    return p;
  }
}

/** Same fixed physics step as the server; interpolation is visual only. */
export class LocalMotion {
  private previous:Body;private accumulator=0;
  private offset={x:0,y:0,z:0};
  private burst?:DashBurst;
  constructor(readonly body:Body){this.previous={...body};}
  reset(){resetClimb(this.body);this.previous={...this.body};this.accumulator=0;this.offset={x:0,y:0,z:0};this.burst=undefined;}
  startDash(origin:Body,yaw:number){
    const visual=this.sample();
    Object.assign(this.body,origin);this.reset();
    if(distance(visual,origin)<1.5)this.offset={x:visual.x-origin.x,y:visual.y-origin.y,z:visual.z-origin.z};
    this.burst=new DashBurst(yaw);
  }
  advance(input:Input,dt:number,world:VoxelMap,extra?:(p:Vec3)=>boolean){
    this.accumulator+=Math.min(.15,Math.max(0,dt));
    while(this.accumulator+1e-9>=TICK){
      this.previous={...this.body};
      if(this.burst){
        if(!this.burst.advance(this.body,world,extra))this.burst=undefined;
        stepBody(this.body,{...input,forward:0,strafe:0,jump:false},world,TICK,extra,false);
      }else stepBody(this.body,input,world,TICK,extra);
      this.accumulator-=TICK;
    }
    const decay=Math.exp(-18*dt);for(const axis of ['x','y','z'] as const)this.offset[axis]*=decay;
    return this.sample();
  }
  reconcile(server:Body,ping=0){
    if(this.burst)return;
    const error=distance(this.body,server);
    if(error>2){Object.assign(this.body,{x:server.x,y:server.y,z:server.z,vy:server.vy,grounded:server.grounded});this.reset();return;}
    // A prediction normally leads the most recently received state by network latency.
    const allowance=Math.max(.28,4.6*(Math.min(ping,300)/1000+.06));
    for(const axis of ['x','y','z'] as const){
      const delta=server[axis]-this.body[axis];
      if(Math.abs(delta)<(axis==='y'?.7:allowance))continue;
      const correction=delta*.35;this.body[axis]+=correction;this.previous[axis]+=correction;this.offset[axis]-=correction;
      if(axis==='y')this.body.vy=server.vy;
    }
  }
  sample():Body{
    const t=Math.max(0,Math.min(1,this.accumulator/TICK)),p={...this.body};
    for(const axis of ['x','y','z'] as const)p[axis]=this.previous[axis]+(this.body[axis]-this.previous[axis])*t+this.offset[axis];
    return p;
  }
}

/** Distance-driven gait, with eased start/stop instead of on/off poses per packet. */
export class WalkCycle {
  phase=0;weight=0;stepLength=.60;
  update(distance:number,grounded:boolean,dt:number){
    const moved=distance>=0&&distance<1?distance:0;
    const speed=dt>0?moved/dt:0;
    // At game speeds, lengthen the stride before increasing cadence to a sprint.
    const length=.60+.20*Math.max(0,Math.min(7.1,speed)-.9);
    if(grounded&&moved>0){
      this.stepLength+=(length-this.stepLength)*blend(12,dt);
      this.phase+=moved*Math.PI/this.stepLength;
    }
    const target=grounded?Math.min(1,speed/1.25):0;
    this.weight+=(target-this.weight)*blend(target>this.weight?14:10,dt);
    return Math.sin(this.phase)*this.weight;
  }
}
