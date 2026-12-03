import * as THREE from 'three';
import type { VehiclePose } from '../../shared/vehicles.js';
import { angleDelta, blend } from '../movement.js';
import { clipCamera, type Perspective, type SolidPoint } from './player-view.js';
import { cycleEye, driverEye, isCarModel } from './driver-seat.js';

export class RideCamera {
  private id='';
  private yaw=0;
  private boom=0;
  private eye=new THREE.Vector3();
  private desired=new THREE.Vector3();
  private forward=new THREE.Vector3();
  private focus=new THREE.Vector3();
  private angles=new THREE.Euler(0,0,0,'YXZ');
  reset(){this.id='';this.boom=0;}
  update(camera:THREE.PerspectiveCamera,pose:VehiclePose,look:number,tilt:number,view:Perspective,portrait:boolean,dt:number,solid:SolidPoint){
    const first=view==='first',cycle=pose.kind==='bicycle',snap=this.id!==pose.id;
    this.id=pose.id;
    if(snap)this.yaw=pose.yaw;
    this.yaw+=angleDelta(this.yaw,pose.yaw)*blend(12,dt);
    const angle=(first?pose.yaw:this.yaw)+look;
    const fov=first&&cycle?(portrait?89:86):portrait?(first?78:70):first?72:56;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    if(first){
      if(isCarModel(pose.model))driverEye(pose.model,camera.position);
      else cycleEye(pose.model==='road-bike',camera.position);
      camera.position.applyEuler(this.angles.set(0,pose.yaw,0,'YXZ'));
      camera.position.x+=pose.x;camera.position.y+=pose.y;camera.position.z+=pose.z;
      const sightline=cycle?(pose.model==='road-bike'?.64:.61):.085;
      camera.rotation.set(tilt-sightline,angle,0,'YXZ');this.boom=0;return;
    }
    const tall=pose.model==='van'||pose.model==='suv';
    this.eye.set(pose.x,pose.y+(cycle||tall?1.47:1.18),pose.z);
    this.forward.set(0,0,-1).applyEuler(this.angles.set(THREE.MathUtils.clamp(tilt-.18,-.65,.18),angle,0,'YXZ'));
    this.desired.copy(this.eye).addScaledVector(this.forward,-(cycle?(portrait?5.8:4.6):(portrait?8.25:6.15)));
    this.desired.y+=1.1;
    const clipped=clipCamera(this.eye,this.desired,solid);
    const clearance=clipped.distanceTo(this.eye);
    this.boom=snap||!this.boom?clearance:Math.min(clearance,THREE.MathUtils.lerp(this.boom,clearance,blend(5,dt)));
    camera.position.copy(clipped).sub(this.eye).setLength(this.boom).add(this.eye);
    this.focus.copy(this.eye).addScaledVector(this.forward,portrait?1.15:1.95);
    camera.lookAt(this.focus);
  }
}
