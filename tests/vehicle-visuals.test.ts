import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VehicleRenderer } from '../client/render/vehicles.js';
import { VEHICLES, vehicleSeat } from '../shared/vehicles.js';

test('every parked vehicle has human-scale bodywork and the registered number of rolling wheels',()=>{
  const fleet=new VehicleRenderer();
  for(const home of VEHICLES){
    const root=fleet.group.getObjectByName(home.model)!;
    assert.deepEqual(root.position.toArray(),[home.x,home.y,home.z]);
    const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3());
    assert.ok(Math.abs(bounds.min.y-home.y)<.012,home.id+' tires meet the road');
    assert.ok(size.x<(home.kind==='bicycle'?.70:2.04) && size.z<(home.kind==='bicycle'?2:4.10),'includes projecting mirrors and exhaust tips');
    assert.ok(size.y>(home.kind==='bicycle'?.90:1.1));
    assert.equal(root.children.filter(c=>c.name.endsWith('-wheel')).length,home.kind==='bicycle'?2:4);
  }
});

test('driver seat, wheels and camera share the smoothed vehicle pose',()=>{
  const fleet=new VehicleRenderer(),home=VEHICLES.find(v=>v.model==='sport')!;
  const root=fleet.group.getObjectByName(home.model)!;
  const front=root.getObjectByName('front-wheel')!,back=root.getObjectByName('rear-wheel')!;
  const net={...home,x:home.x+1.2,yaw:home.yaw-.12,speed:3.5,steer:1,rider:'driver'};
  fleet.update([net],1/60);
  const shown=fleet.pose(home.id)!;
  assert.ok(shown.x>home.x && shown.x<net.x);
  assert.deepEqual(root.position.toArray(),[shown.x,shown.y,shown.z]);
  assert.equal(root.rotation.y,shown.yaw);
  const seat=vehicleSeat(shown),localSeat=root.worldToLocal(new THREE.Vector3(seat.x,seat.y,seat.z));
  assert.ok(localSeat.distanceTo(new THREE.Vector3(-.32,.22,.12))<1e-6);
  assert.ok(front.rotation.y<0 && back.rotation.y===0);
  assert.ok(front.getObjectByName('wheel-spin')!.rotation.x<0);
  assert.equal(fleet.pose('missing'),undefined);
});
