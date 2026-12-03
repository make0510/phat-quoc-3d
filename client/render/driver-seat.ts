import * as THREE from 'three';
import type { VehicleModel } from '../../shared/vehicles.js';

export type CarModel=Exclude<VehicleModel,'bike'|'road-bike'>;
type Seat={hip:number;scale:number;recline:number};
/** Positions use the vehicle's local metre coordinates. The same dimensions drive the seat,
 * third-person skeleton, first-person eye and both grips on the actual moving wheel. */
export const CAR_SEATS:Record<CarModel,Seat>={
  sport:{hip:.302,scale:.73,recline:.33},
  'grand-tourer':{hip:.347,scale:.77,recline:.28},
  sedan:{hip:.450,scale:.82,recline:.19},
  pickup:{hip:.484,scale:.86,recline:.17},
  suv:{hip:.548,scale:.88,recline:.16},
  van:{hip:.583,scale:.89,recline:.12},
};
export const DRIVER_X=-.32, DRIVER_Z=.12, WHEEL_TILT=-.32, WHEEL_RADIUS=.16;
const wheelReach=.40;
export const isCarModel=(model:VehicleModel):model is CarModel=>model!=='bike'&&model!=='road-bike';
export const wheelRotation=(steer:number)=>-.84*steer;
export function wheelCenter(model:CarModel,out:THREE.Vector3){
  const {hip,scale}=CAR_SEATS[model];
  return out.set(DRIVER_X,hip+.57*scale,DRIVER_Z-wheelReach*scale);
}
export function wheelGrip(model:CarModel,side:number,steer:number,out:THREE.Vector3){
  const angle=(side<0?Math.PI-.14:.14)+wheelRotation(steer);
  const a=WHEEL_RADIUS*Math.sin(angle),{hip,scale}=CAR_SEATS[model];
  return out.set(DRIVER_X+WHEEL_RADIUS*Math.cos(angle),hip+.57*scale+a*Math.cos(WHEEL_TILT),
    DRIVER_Z-wheelReach*scale+a*Math.sin(WHEEL_TILT));
}
export function driverEye(model:CarModel,out:THREE.Vector3){
  const {hip,scale,recline}=CAR_SEATS[model];
  return out.set(DRIVER_X,hip+scale*(.91*Math.cos(recline)+.14*Math.sin(recline)),
    DRIVER_Z+scale*(.91*Math.sin(recline)-.14*Math.cos(recline)));
}
export function driverFoot(model:CarModel,side:number,out:THREE.Vector3){
  const s=CAR_SEATS[model],floor=model==='suv'||model==='pickup'?.29:model==='sport'||model==='grand-tourer'?.18:.22;
  return out.set(DRIVER_X+side*.16*s.scale,Math.max(floor+.066,s.hip-s.scale*.27),DRIVER_Z-(side>0?.535:.51)*s.scale);
}
export const CYCLE_SEAT={hip:.94,z:.10};
export const cycleLean=(road:boolean)=>road?-.49:-.42;
/** Eye position follows the seated rider. A comfortable neutral gaze includes both grips and the path. */
export function cycleEye(road:boolean,out:THREE.Vector3){
  const lean=cycleLean(road);
  return out.set(0,CYCLE_SEAT.hip+.84*Math.cos(lean)+.07,CYCLE_SEAT.z+.46*Math.sin(lean)+.015);
}
export function cycleGrip(road:boolean,side:number,steer:number,out:THREE.Vector3){
  const angle=-.55*steer, x=side*(road?.23:.246), z=road?-.52:-.457, axle=-.52;
  return out.set(x*Math.cos(angle)+(z-axle)*Math.sin(angle),road?.983:1.005,
    axle-x*Math.sin(angle)+(z-axle)*Math.cos(angle));
}
export function pedalCenter(side:number,phase:number,out:THREE.Vector3){
  return out.set(side*.102,.35+side*.105*Math.cos(phase),.072+side*.105*Math.sin(phase));
}
