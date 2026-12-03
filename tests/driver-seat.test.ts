import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VEHICLES, type VehiclePose } from '../shared/vehicles.js';
import { AvatarWorkRig } from '../client/render/avatar-work.js';
import { CAR_SEATS, DRIVER_X, DRIVER_Z, cycleGrip, driverEye, isCarModel, pedalCenter, wheelGrip, wheelRotation } from '../client/render/driver-seat.js';
import { VehicleRenderer } from '../client/render/vehicles.js';
import { RideCamera } from '../client/render/ride-camera.js';

test('both palms stay on the steering controls in every seated model, from lock to lock',()=>{
  const rig=new AvatarWorkRig(new THREE.MeshStandardMaterial(),new THREE.MeshStandardMaterial());
  const body=new THREE.Group();body.add(rig.root);
  const palm=new THREE.Vector3(),target=new THREE.Vector3();
  for(const home of VEHICLES){
    const m=home.model,car=isCarModel(m),s=car?CAR_SEATS[m]:{scale:1,hip:.94};
    body.scale.setScalar(s.scale);
    body.position.set(car?DRIVER_X:0,s.hip-.68*s.scale,car?DRIVER_Z:.10);
    for(const steer of [-1,-.5,0,.5,1]){
      const pose={...home,steer,speed:4,rider:'driver'};
      rig.update(1/60,0,body.position,0,0,undefined,home.kind,0,pose);
      body.updateMatrixWorld(true);
      assert(rig.head.visible);assert(!rig.mallet.visible);
      for(const side of [-1,1]){
        rig.root.getObjectByName(side<0?'left-palm':'right-palm')!.getWorldPosition(palm);
        if(car)wheelGrip(m,side,steer,target);else cycleGrip(m==='road-bike',side,steer,target);
        assert(palm.distanceTo(target)<.03,`${m} steer ${steer} palm gap ${palm.distanceTo(target)}`);
      }
    }
  }
  rig.update(.1,0,body.position,0,0);assert(rig.mallet.visible);
});

test('cockpit stays fixed to the turning seat, steering follows the road wheels, and pedals stop at rest',()=>{
  const fleet=new VehicleRenderer(),camera=new THREE.PerspectiveCamera(60,16/9,.1,480),tracking=new RideCamera();
  const p:VehiclePose={...VEHICLES.find(v=>v.model==='sport')!,x:0,y:1,z:0,yaw:.64,speed:5,steer:.6,rider:'driver'};
  fleet.update([p],1/30);
  const car=fleet.group.getObjectByName(p.id)!;
  assert(Math.abs(car.getObjectByName('steering-wheel')!.rotation.z-wheelRotation(fleet.pose(p.id)!.steer))<1e-7);
  const expected=new THREE.Vector3();
  for(const yaw of [.64,1.23,2.64,-2.63]){
    p.yaw=yaw;tracking.update(camera,p,0,0,'first',false,1/60,()=>false);
    driverEye('sport',expected).applyAxisAngle(new THREE.Vector3(0,1,0),yaw).add(new THREE.Vector3(p.x,p.y,p.z));
    assert(camera.position.distanceTo(expected)<1e-8);
    const forward=camera.getWorldDirection(new THREE.Vector3());
    assert(Math.abs(Math.atan2(-forward.x,-forward.z)-yaw)<1e-8);
    assert(forward.y<0);
  }
  const glasses=car.children.filter(n=>n instanceof THREE.Mesh&&n.material.transparent);
  assert.equal(glasses.length,1);const glass=(glasses[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshPhysicalMaterial>).material;
  const exterior=glass.opacity;fleet.setCockpit(p.id);assert(glass.opacity<.1);fleet.setCockpit();assert.equal(glass.opacity,exterior);
  const bike={...VEHICLES.find(v=>v.model==='bike')!,speed:4,rider:'cyclist',steer:.8};
  fleet.update([bike],.05);const phase=fleet.pedalPhase(bike.id);assert(phase!==0);
  assert(pedalCenter(-1,phase,new THREE.Vector3()).distanceTo(pedalCenter(1,phase,new THREE.Vector3()))>.25);
  fleet.update([{...bike,speed:0}],.1);assert.equal(fleet.pedalPhase(bike.id),phase);
});

test('moving sports cars keep all tires on level ground and show actual speed, braking and reverse',()=>{
  const fleet=new VehicleRenderer();
  const shadows=fleet.group.getObjectByName('vehicle-contact-shadows') as THREE.InstancedMesh;
  assert.equal(shadows.count,36);assert.equal((shadows.material as THREE.Material).depthWrite,false);
  for(const home of VEHICLES.filter(v=>v.model==='sport'||v.model==='grand-tourer')){
    const root=fleet.group.getObjectByName(home.id)!;
    const needle=root.getObjectByName('speed-needle')!;
    const lamp=(id:string)=>(root.children.find(n=>n instanceof THREE.Mesh&&n.material.name===id) as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>).material;
    const brake=lamp('brake-lamps'),reverse=lamp('reversing-lamps');
    const drive={...home,steer:.67,speed:8,rider:'driver',yaw:.57,x:home.x+.2};
    const start=needle.rotation.z;
    fleet.update([drive],.05);
    assert(needle.rotation.z<start);assert.equal(reverse.emissiveIntensity,0);
    const bodyPatch=new THREE.Matrix4();shadows.getMatrixAt(VEHICLES.indexOf(home)*5,bodyPatch);
    const shown=fleet.pose(home.id)!;
    assert(new THREE.Vector3().setFromMatrixPosition(bodyPatch).distanceTo(new THREE.Vector3(shown.x,shown.y+.008,shown.z))<.00001);
    root.updateMatrixWorld(true);
    for(const wheel of root.children.filter(n=>n.name.endsWith('-wheel'))){
      const bounds=new THREE.Box3().setFromObject(wheel,true);
      assert(Math.abs(bounds.min.y-home.y)<.004,`${home.model} moving tyre rests on road`);
    }
    const rolling=brake.emissiveIntensity;
    fleet.update([{...drive,speed:7.9}],.05);assert.equal(brake.emissiveIntensity,rolling);
    fleet.update([{...drive,speed:6.9}],.05);assert(brake.emissiveIntensity>rolling);
    fleet.update([{...drive,speed:-1.4}],.05);assert(reverse.emissiveIntensity>.4);
  }
});

test('both bicycle grips stay in the landscape first-person frame under steering and the horizon stays level',()=>{
  const camera=new THREE.PerspectiveCamera(60,16/9,.05,180),tracking=new RideCamera();
  const up=new THREE.Vector3(0,1,0);
  for(const home of VEHICLES.filter(v=>v.kind==='bicycle'))for(const yaw of [0,1.2,Math.PI])for(const steer of [-1,0,1]){
    const p={...home,x:1,y:1,z:0,yaw,steer,speed:4,rider:'me'};
    tracking.update(camera,p,0,0,'first',false,1/60,()=>false);camera.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const grip=cycleGrip(p.model==='road-bike',side,steer,new THREE.Vector3()).applyAxisAngle(up,yaw).add(new THREE.Vector3(p.x,p.y,p.z)).project(camera);
      assert(Math.abs(grip.x)<.9&&grip.y>-.96&&grip.y<-.12,`${home.model} wheel lock ${steer} grip ${grip.toArray()}`);
    }
    const horizon=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)).multiplyScalar(80).add(camera.position).project(camera);
    assert(horizon.y>0&&horizon.y<.88);
  }
});
