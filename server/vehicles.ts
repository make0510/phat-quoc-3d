import { Schema, MapSchema, defineTypes } from '@colyseus/schema';
import { collides, PLAYER_RADIUS, TICK, type Body } from '../shared/physics.js';
import { getVoxel, raycast, type Vec3, type VoxelMap } from '../shared/world.js';
import {
  VEHICLES, PARKED_INPUT, grassContact, type TireContact, dismountPoint, stepVehicle, vehicleSeat, vehicleBlocksBody, vehicleFits, withinBoardReach,
  type DriveInput, type VehicleKind, type VehicleModel, type VehiclePose
} from '../shared/vehicles.js';

export class VehicleState extends Schema implements VehiclePose {
  id='';model:VehicleModel='sedan';kind:VehicleKind='car';rider='';
  x=0;y=1.001;z=0;yaw=0;speed=0;steer=0;
}
defineTypes(VehicleState,{id:'string',model:'string',kind:'string',rider:'string',x:'number',y:'number',z:'number',yaw:'number',speed:'number',steer:'number'});

type Rider=Body&{vehicleId:string;yaw:number;pitch:number;building:boolean};
type Control={input:DriveInput;at:number;contact:TireContact};
export class VehicleFleet {
  private controls=new Map<string,Control>();
  constructor(readonly vehicles:MapSchema<VehicleState>,private players:Pick<Map<string,Rider>,'get'|'values'|typeof Symbol.iterator>,
    private map:VoxelMap,private solidKit:(body:Vec3)=>boolean){
    for(const home of VEHICLES){
      const v=new VehicleState();
      v.id=home.id;v.model=home.model;v.kind=home.kind;v.x=home.x;v.y=home.y;v.z=home.z;v.yaw=home.yaw;
      vehicles.set(v.id,v);
    }
  }
  private attach(p:Rider,v:VehicleState){
    Object.assign(p,vehicleSeat(v),{yaw:v.yaw,pitch:-.08,vy:0,grounded:false,building:false});
  }
  board(session:string,id:string):string|undefined{
    const p=this.players.get(session),v=this.vehicles.get(id);
    if(!p||!v)return 'INVALID';
    if(p.vehicleId)return 'RIDING';
    if(!withinBoardReach(v,p))return 'RIDE_NEAR';
    if(v.rider)return 'RIDE_TAKEN';
    const eye={x:p.x,y:p.y+1.2,z:p.z};
    const direction={x:v.x-eye.x,y:v.y+1.05-eye.y,z:v.z-eye.z};
    if(raycast(eye,direction,Math.hypot(direction.x,direction.y,direction.z),(x,y,z)=>!!getVoxel(this.map,x,y,z)))return 'RIDE_NEAR';
    p.vehicleId=v.id;v.rider=session;this.attach(p,v);
    this.controls.set(session,{input:{...PARKED_INPUT,seq:-1},at:-Infinity,contact:{grass:0,lateralSpeed:0}});
  }
  drive(session:string,input:DriveInput,now:number){
    const control=this.controls.get(session);
    if(!control||input.seq<=control.input.seq||now-control.at<15)return;
    control.input=input;control.at=now;
  }
  blocksWalker(p:Vec3){
    for(const v of this.vehicles.values())if(vehicleBlocksBody(v,p))return true;
    return false;
  }
  private canStand(point:Vec3,session:string){
    if(!getVoxel(this.map,point.x,point.y-.1,point.z)||collides(point,this.map,this.solidKit)||this.blocksWalker(point))return false;
    for(const [id,p] of this.players){
      if(id!==session&&!p.vehicleId&&Math.hypot(p.x-point.x,p.z-point.z)<2*PLAYER_RADIUS&&Math.abs(p.y-point.y)<1.7)return false;
    }
    return true;
  }
  exit(session:string):string|undefined{
    const p=this.players.get(session),v=p&&this.vehicles.get(p.vehicleId);
    if(!v||!p||v.rider!==session)return 'RIDE_REQUIRED';
    const point=dismountPoint(v,point=>this.canStand(point,session));
    if(!point)return 'RIDE_EXIT';
    this.release(session);
    Object.assign(p,point,{vy:0,grounded:true,yaw:v.yaw,pitch:-.12,building:false});
  }
  // Leaving the room or travelling elsewhere releases a seat without choosing an exit point.
  release(session:string){
    const p=this.players.get(session),v=p&&this.vehicles.get(p.vehicleId);
    if(v?.rider===session){v.rider='';v.speed=0;v.steer=0;}
    if(p)p.vehicleId='';
    this.controls.delete(session);
  }
  tick(now:number){
    if(!this.controls.size)return;
    const walkers=Array.from(this.players.values()).filter(p=>!p.vehicleId);
    for(const [session,control] of this.controls){
      const p=this.players.get(session),v=p&&this.vehicles.get(p.vehicleId);
      if(!p||!v||v.rider!==session)continue;
      const input=now-control.at<320?control.input:PARKED_INPUT;
      control.contact.grass=grassContact(v,this.map);
      stepVehicle(v,input,TICK,next=>vehicleFits(next,this.map,this.vehicles.values(),walkers,this.solidKit),control.contact);
      this.attach(p,v);
    }
  }
}
