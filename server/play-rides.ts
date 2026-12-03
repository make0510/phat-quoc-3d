import { Schema, MapSchema, defineTypes } from '@colyseus/schema';
import { collides, TICK, type Body } from '../shared/physics.js';
import { getVoxel, type VoxelMap, type Vec3 } from '../shared/world.js';
import { PLAY_RIDES, PLAY_RIDE_BY_ID, SLIDE_SECONDS, atPlayRide, playExit, playRideBuilt, playRiderPose, type PlayRideId, type PlayKind, type PlayRidePose } from '../shared/play-rides.js';

export class PlayRideState extends Schema implements PlayRidePose {
  id:PlayRideId='swing-west';kind:PlayKind='swing';rider='';elapsed=0;
}
defineTypes(PlayRideState,{id:'string',kind:'string',rider:'string',elapsed:'number'});
type Player=Body&{playRideId:string;vehicleId:string;yaw:number;pitch:number;building:boolean};
type Residents=Pick<Map<string,Player>,'get'|'values'>;

export class Playground {
  constructor(private rides:MapSchema<PlayRideState>,private players:Residents,private voxels:VoxelMap,
    private extraSolid:(p:Vec3)=>boolean,private travelled:(session:string,p:Player)=>void){
    for(const spec of PLAY_RIDES){
      const state=new PlayRideState();state.id=spec.id;state.kind=spec.kind;
      rides.set(spec.id,state);
    }
  }
  board(session:string,id:string){
    const state=this.rides.get(id),ride=PLAY_RIDE_BY_ID.get(id),p=this.players.get(session);
    if(!p||!state||!ride)return 'INVALID';
    if(p.vehicleId||p.playRideId)return 'RIDING';
    if(!atPlayRide(ride,p)||!p.grounded)return 'PLAY_NEAR';
    if(!playRideBuilt(ride,this.voxels))return 'PLAY_BUILD';
    if(state.rider)return 'RIDE_TAKEN';
    state.rider=session;state.elapsed=0;p.playRideId=id;
    Object.assign(p,playRiderPose(id,0));this.travelled(session,p);
  }
  release(session:string){
    const p=this.players.get(session),state=p&&this.rides.get(p.playRideId);
    if(state?.rider===session){state.rider='';state.elapsed=0;}
    if(p)p.playRideId='';
  }
  exit(session:string){
    const p=this.players.get(session),state=p&&this.rides.get(p.playRideId);
    const ride=state&&PLAY_RIDE_BY_ID.get(state.id);
    if(!p||!state||!ride||state.rider!==session)return 'PLAY_INACTIVE';
    const exit=playExit(ride,state.elapsed,pos=>{
      if(!getVoxel(this.voxels,pos.x,pos.y-.08,pos.z)||collides(pos,this.voxels,this.extraSolid))return false;
      for(const other of this.players.values()){
        if(other!==p&&Math.abs(other.y-pos.y)<1.7&&Math.hypot(other.x-pos.x,other.z-pos.z)<.57)return false;
      }
      return true;
    });
    if(!exit)return 'RIDE_EXIT';
    this.release(session);
    Object.assign(p,exit,{grounded:true,vy:0,pitch:-.12});this.travelled(session,p);
  }
  tick(){
    for(const state of this.rides.values()){
      if(!state.rider)continue;
      const p=this.players.get(state.rider),spec=PLAY_RIDE_BY_ID.get(state.id)!;
      if(!p)continue;
      if(!playRideBuilt(spec,this.voxels)){this.exit(state.rider);continue;}
      state.elapsed=state.kind==='slide'?Math.min(SLIDE_SECONDS,state.elapsed+TICK):state.elapsed+TICK;
      Object.assign(p,playRiderPose(state.id,state.elapsed));
      if(state.kind==='slide'&&state.elapsed>=SLIDE_SECONDS)this.exit(state.rider);
    }
  }
}
