import type { ToolId } from '../shared/tools.js';
import { ASSIST_COOLDOWN_MS,type AutoRequest,type AutoStatus } from '../shared/auto-build.js';
import { GameError,type Identity } from './repository.js';
import type { WorldService } from './world-service.js';
import { key,type Vec3 } from '../shared/world.js';
import { idleInput,EYE_HEIGHT,PLAYER_HEIGHT,PLAYER_RADIUS,TICK,type Body,type Input } from '../shared/physics.js';
import { planAssist } from '../shared/navigation.js';
import { placementError } from '../shared/building.js';
export type AssistActor=Body&{yaw:number;pitch:number;building:boolean;tool?:ToolId};
type Entry={identity:Identity;project:AutoRequest['project'];placed:number;active:boolean;phase:AutoStatus['phase'];target?:Vec3;
  path:Vec3[];index:number;started:number;lastProgress:number;bestDistance:number;windup?:number;finishAt?:number;committing?:Promise<void>;replans:number;retryAt?:number;reservation?:string};
const RETRY_DELAYS=[1000,2000,4000,8000];
export class AutoBuilder{
  private entries=new Map<string,Entry>();private reserved=new Set<string>();private lastRequest=new Map<string,number>();private lastCommit=new Map<string,number>();private disposed=false;
  constructor(private service:WorldService,private actors:()=>Map<string,AssistActor>,private changed:()=>void){}
  state(session:string):AutoStatus{
    const e=this.entries.get(session);
    return{active:e?.active??false,placed:e?.placed??0,phase:e?.phase??'idle',project:e?.project??'main-hall',remaining:this.service.remaining,target:e?.target};
  }
  async configure(session:string,identity:Identity,request:AutoRequest){
    if(this.disposed)return;
    const old=this.entries.get(session);
    if(request.action==='cancel'){if(old){this.end(session,old,'cancelled');await old.committing;}this.changed();return;}
    if([...this.entries.values()].some(e=>(e.active||e.committing)&&e.identity.id===identity.id)){this.changed();return;}
    const now=Date.now();if(now-(this.lastRequest.get(identity.id)??-Infinity)<ASSIST_COOLDOWN_MS){this.changed();return;}
    this.lastRequest.set(identity.id,now);
    if(this.lastRequest.size>1000)for(const [id,time]of this.lastRequest)if(now-Math.max(time,this.lastCommit.get(id)??0)>60000){this.lastRequest.delete(id);this.lastCommit.delete(id);}
    const e:Entry={identity,project:request.project,placed:0,active:true,phase:'walking',path:[],index:0,started:now,lastProgress:now,bestDistance:Infinity,replans:0};
    this.entries.set(session,e);this.plan(session,e,now);this.changed();
  }
  private plan(session:string,e:Entry,now:number){
    this.release(e);
    const actors=this.actors(),actor=actors.get(session);
    if(!actor){this.end(session,e,'cancelled');return;}
    actor.building=false;
    const unavailable=new Set(this.reserved);
    // A currently occupied last cell has no valid sightline from anywhere. Skip the path search for it.
    const peers=[...actors.values()].filter(p=>p!==actor);
    for(const p of peers){
      for(let x=Math.floor(p.x-PLAYER_RADIUS);x<Math.ceil(p.x+PLAYER_RADIUS);x++)
        for(let z=Math.floor(p.z-PLAYER_RADIUS);z<Math.ceil(p.z+PLAYER_RADIUS);z++)
          for(let y=Math.floor(p.y);y<Math.ceil(p.y+PLAYER_HEIGHT);y++)unavailable.add(key(x,y,z));
    }
    const plan=planAssist(this.service.world,this.service.voxels,actor,e.project,unavailable,peers,p=>this.service.workshop.collides(p));
    if(!plan){
      for(const k of this.service.world.blueprint.keys())if(this.service.world.owners.get(k)===e.project&&!this.service.voxels.has(k)){this.retry(session,e,now);return;}
      this.end(session,e,'complete');return;
    }
    e.target=plan.target;e.path=plan.path;e.index=0;e.phase='walking';e.windup=e.finishAt=e.retryAt=undefined;e.lastProgress=now;e.bestDistance=Infinity;
    e.reservation=key(plan.target.x,plan.target.y,plan.target.z);this.reserved.add(e.reservation);
  }
  private release(e:Entry){if(e.reservation){this.reserved.delete(e.reservation);e.reservation=undefined;}}
  private retry(session:string,e:Entry,now:number){
    this.release(e);
    if(e.replans>=RETRY_DELAYS.length){this.end(session,e,'blocked');return;}
    e.phase='waiting';e.retryAt=now+RETRY_DELAYS[e.replans++];e.target=undefined;
    const actor=this.actors().get(session);if(actor)actor.building=false;
  }
  private end(session:string,e:Entry,phase:AutoStatus['phase']){
    e.active=false;e.phase=phase;this.release(e);
    const p=this.actors().get(session);if(p)p.building=false;
  }
  remove(session:string){
    const e=this.entries.get(session);if(!e)return;
    this.end(session,e,'cancelled');
    // Keep a disconnecting identity occupied until any database write already in flight settles.
    if(e.committing)void e.committing.then(()=>{if(this.entries.get(session)===e)this.entries.delete(session);});
    else this.entries.delete(session);
    this.changed();
  }
  // Called before the room's ordinary stepBody. It returns input, never a position.
  input(session:string,now=Date.now()):Input|undefined{
    const e=this.entries.get(session),p=this.actors().get(session);
    if(!e?.active||!p||this.disposed)return;
    const input={...idleInput(),yaw:p.yaw,pitch:p.pitch};
    if(e.committing)return input;
    if(e.finishAt!==undefined){
      if(now>=e.finishAt){e.finishAt=undefined;e.started=now;e.replans=0;this.plan(session,e,now);this.changed();}
      return input;
    }
    if(now-e.started>90000){this.end(session,e,'blocked');this.changed();return input;}
    if(e.retryAt!==undefined){if(now>=e.retryAt){e.retryAt=undefined;this.plan(session,e,now);this.changed();}return input;}
    const t=e.target!;
    if(this.service.voxels.has(key(t.x,t.y,t.z))){this.retry(session,e,now);this.changed();return input;}
    if(e.phase==='building'){
      input.yaw=Math.atan2(-(t.x+.5-p.x),-(t.z+.5-p.z));
      input.pitch=Math.atan2(t.y+.5-p.y-EYE_HEIGHT,Math.hypot(t.x+.5-p.x,t.z+.5-p.z));
      if(now-e.windup!>=650&&now-(this.lastCommit.get(e.identity.id)??-Infinity)>=ASSIST_COOLDOWN_MS){
        e.committing=this.service.autoPlace({...e.identity,sessionId:session,tool:p.tool},t,()=>this.actors().get(session),()=>[...this.actors().values()],()=>e.active&&!this.disposed)
          .then(event=>{if(event){e.placed++;this.lastCommit.set(e.identity.id,Date.now());if(e.active){e.phase='finishing';e.finishAt=Date.now()+850;}}})
          .catch(error=>{
            if(!e.active)return;
            if(error instanceof GameError)this.retry(session,e,Date.now());
            else{this.end(session,e,'error');console.error('Assisted build stopped: database write failed');}
          })
          .finally(()=>{e.committing=undefined;this.changed();});
      }
      return input;
    }
    let next=e.path[e.index];
    // Land before turning onto the next tread. A jump can cross its height on the way up.
    while(next&&p.grounded&&Math.hypot(next.x-p.x,next.z-p.z)<.06&&Math.abs(next.y-p.y)<.14){e.index++;e.bestDistance=Infinity;e.lastProgress=now;next=e.path[e.index];}
    if(!next){
      const error=placementError(t,p,this.service.world,this.service.voxels,[...this.actors().values()]);
      if(error){this.retry(session,e,now);this.changed();return input;}
      e.phase='building';e.windup=now;p.building=true;this.changed();return input;
    }
    const distance=Math.hypot(next.x-p.x,next.z-p.z)+Math.abs(next.y-p.y);
    if(distance<e.bestDistance-.04){e.bestDistance=distance;e.lastProgress=now;}
    if(now-e.lastProgress>3500){this.retry(session,e,now);this.changed();return input;}
    const dx=next.x-p.x,dz=next.z-p.z,planar=Math.hypot(dx,dz);
    // Directly above a stair waypoint, wait for landing with the last meaningful bearing.
    if(planar>.012){
      input.yaw=Math.atan2(-dx,-dz);
      input.forward=Math.min(.9,planar/(4.6*TICK));
    }
    input.pitch=-.08;
    input.jump=next.y>p.y+.35&&p.grounded;
    return input;
  }
  async dispose(){this.disposed=true;for(const [session,e]of this.entries)this.end(session,e,'cancelled');await Promise.all([...this.entries.values()].map(e=>e.committing));this.entries.clear();}
}
