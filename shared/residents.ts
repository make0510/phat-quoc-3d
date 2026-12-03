import type { GameArea } from './areas.js';

export type ResidentAction='walk'|'jog'|'sweep'|'read'|'pray'|'repair';
type Resident={
  id:string; area:GameArea; action:ResidentAction; x:number; z:number;
  color:number; skin:number; offset:number; height:number;
  y?:number; radiusX?:number; radiusZ?:number; period?:number; yaw?:number; needsPorch?:boolean;
};
// Pedestrians keep to the public walks. The listeners and volunteers work beside the
// interactive equipment, leaving actual seats, tools, leaf deposits and scores to players.
export const RESIDENTS:readonly Resident[]=[
  {id:'pilgrim',area:'visit',action:'walk',x:3,z:37,color:0x8d7051,skin:0xb77d58,offset:1,height:1.62,radiusX:5,radiusZ:2.8,period:22},
  {id:'companion',area:'visit',action:'walk',x:3,z:37,color:0x779189,skin:0xc49069,offset:2.1,height:1.74,radiusX:5,radiusZ:3.8,period:22},
  {id:'runner',area:'visit',action:'jog',x:8,z:58,color:0x54788a,skin:0xb78059,offset:10,height:1.77,radiusX:4.8,radiusZ:5.2,period:12},
  {id:'runner-two',area:'visit',action:'jog',x:8,z:58,color:0xa7634d,skin:0xc09570,offset:13,height:1.64,radiusX:4.1,radiusZ:4.5,period:12},
  {id:'groundskeeper',area:'visit',action:'sweep',x:-17.3,z:57.2,color:0x59816a,skin:0xb98663,offset:3,height:1.60,yaw:1.08},
  {id:'reader',area:'visit',action:'read',x:30.2,z:84.7,color:0x9a7553,skin:0xbd8a67,offset:2,height:1.58,yaw:-.38},
  {id:'hall-listener',area:'visit',action:'pray',x:38.5,y:2.001,z:-34.8,color:0x8d8299,skin:0xd59d78,offset:1.5,height:1.64,yaw:.08},
  {id:'garden-walker',area:'visit',action:'walk',x:36,z:56,color:0x697f6f,skin:0xb17d5f,offset:13,height:1.7,radiusX:3,radiusZ:1.5,period:16},
  {id:'west-listener',area:'visit',action:'read',x:-15.3,z:35.8,color:0x688182,skin:0xc9956e,offset:6,height:1.66,yaw:.25,needsPorch:true},
  {id:'foreman',area:'build',action:'walk',x:3,z:36,color:0x637c83,skin:0xb98261,offset:4,height:1.74,radiusX:4.5,radiusZ:2.3,period:19},
  {id:'carpenter',area:'build',action:'repair',x:-11.8,z:38.6,color:0x947755,skin:0xc1916c,offset:3.25,height:1.7,yaw:.3},
  {id:'yard-helper',area:'build',action:'sweep',x:14.6,z:34.4,color:0x72866b,skin:0xbd865d,offset:5,height:1.64,yaw:-.3},
  {id:'apprentice',area:'build',action:'read',x:3.5,z:29.6,color:0x8d7079,skin:0xc48d6b,offset:12,height:1.62,yaw:.6},
];
export function residentPose(r:Resident,seconds:number){
  const t=seconds+r.offset;
  if(r.period){
    const a=(t%r.period)*2*Math.PI/r.period;
    const rx=r.radiusX!,rz=r.radiusZ!;
    const stride=r.action==='jog'?.38:.59;
    const steps=Math.round(r.period/(stride*2));
    return {x:r.x+rx*Math.cos(a),y:r.y??1.001,z:r.z+rz*Math.sin(a),
      yaw:Math.atan2(rx*Math.sin(a),-rz*Math.cos(a)),phase:a*steps,walking:true};
  }
  return {x:r.x,y:r.y??1.001,z:r.z,yaw:r.yaw??0,phase:(t%12)*Math.PI/1.5,walking:false};
}
