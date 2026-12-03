import test from 'node:test';
import assert from 'node:assert/strict';
import {RESIDENTS,residentPose} from '../shared/residents.js';
import {visitorWorld} from '../shared/areas.js';
import {createWorld,key,Material} from '../shared/world.js';
import {collides} from '../shared/physics.js';
import {groveBlocksWalker} from '../shared/banyan.js';

test('resident routes and activity positions stay clear in both areas, including completed work',()=>{
  const world=createWorld(),finished=new Map([...world.base,...world.blueprint]),visit=visitorWorld(world);
  for(const resident of RESIDENTS){
    const maps=resident.area==='build'?[world.base,finished]:resident.needsPorch?[finished]:[visit];
    for(let t=0;t<25;t+=.125){
      const pose=residentPose(resident,t);
      assert.deepEqual(residentPose(resident,t),pose);
      for(const map of maps){
        const floor=map.get(key(Math.floor(pose.x),Math.floor(pose.y)-1,Math.floor(pose.z)));
        assert(floor&&floor!==Material.Water&&floor!==Material.Asphalt,'unsafe ground: '+resident.id);
        assert(!collides(pose,map,groveBlocksWalker),'blocked: '+resident.id+' '+JSON.stringify(pose));
      }
      if(resident.period){
        const next=residentPose(resident,t+.01);
        const dx=next.x-pose.x,dz=next.z-pose.z;
        assert(Math.hypot(dx,dz)<.05&&Math.hypot(dx,dz)>.001);
        assert((-Math.sin(pose.yaw)*dx-Math.cos(pose.yaw)*dz)/Math.hypot(dx,dz)>.99);
      }
    }
  }
});
