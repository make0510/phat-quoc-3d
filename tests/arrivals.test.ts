import test from 'node:test';
import assert from 'node:assert/strict';
import { safeArrival } from '../server/arrival.js';
import { PROJECTS, projectArrival } from '../shared/architecture.js';
import { visitorWorld } from '../shared/areas.js';
import { CAMPUS_ARRIVAL, MEDITATION_ARRIVAL } from '../shared/campus.js';
import { collides, idleInput, stepBody, TICK } from '../shared/physics.js';
import { SANCTUARY_ARRIVAL } from '../shared/protocol.js';
import { MAIN_ALTAR } from '../shared/temple-interior.js';
import { vehicleBlocksBody, VEHICLES } from '../shared/vehicles.js';
import { createWorld, key, Material, type Vec3 } from '../shared/world.js';
import { WorkshopWorld, WORKSHOP_SPAWN } from '../shared/workshop.js';

const world=createWorld(),furniture=new WorkshopWorld();
const parkedVan={...VEHICLES.find(v=>v.id==='van')!,x:-30,z:92.36,rider:'',speed:0,steer:0};

test('joins and transfers keep free stations exact and can walk after arrival beside a potentially rotated parked van',()=>{
  for(const voxels of [world.base,visitorWorld(world)]){
    for(const destination of [CAMPUS_ARRIVAL,MEDITATION_ARRIVAL,SANCTUARY_ARRIVAL,{...WORKSHOP_SPAWN,yaw:0,pitch:-.4},...PROJECTS.map(p=>projectArrival(p.id))]){
      assert.deepEqual(safeArrival(destination,voxels,world.shapes,p=>furniture.collides(p)),destination);
    }
    for(const heading of [Math.PI,0.6,-Math.PI/2]){
      const van={...parkedVan,yaw:heading};
      const obstacle=(p:Vec3)=>furniture.collides(p)||vehicleBlocksBody(van,p);
      assert(vehicleBlocksBody(van,CAMPUS_ARRIVAL));
      const dest=safeArrival(CAMPUS_ARRIVAL,voxels,world.shapes,obstacle)!;
      assert(dest&&!collides(dest,voxels,obstacle));
      assert.equal(dest.y,CAMPUS_ARRIVAL.y);assert.equal(dest.yaw,CAMPUS_ARRIVAL.yaw);
      assert(Math.hypot(dest.x-CAMPUS_ARRIVAL.x,dest.z-CAMPUS_ARRIVAL.z)<2);
      const body={...dest,grounded:true,vy:0},yaw=Math.atan2(van.x-dest.x,van.z-dest.z);
      for(let i=0;i<12;i++)stepBody(body,{...idleInput(),forward:1,yaw},voxels,TICK,obstacle);
      assert(Math.hypot(body.x-dest.x,body.z-dest.z)>1.5);
    }
    const altar=safeArrival({...MAIN_ALTAR,yaw:0,pitch:0},voxels,world.shapes,p=>furniture.collides(p))!;
    assert(altar&&!furniture.collides(altar));
  }
});

test('fallback has stable floor height, headroom and a walking exit; water or a fully obstructed station has no arrival',()=>{
  const origin={x:0.5,y:1.001,z:.5,yaw:1.2,pitch:-.2},map=new Map<string,number>(),decor=new Map<string,string>();
  for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)map.set(key(x,1,z),Material.Paving);
  const upper=safeArrival(origin,map,decor,()=>false)!;
  assert(Math.abs(upper.y-2.001)<1e-8);assert.equal(upper.x,origin.x);assert.equal(upper.z,origin.z);
  map.set(key(0,3,0),Material.Roof);
  const clear=safeArrival(origin,map,decor,()=>false)!;
  assert(clear&&!collides(clear,map));assert.notEqual(clear.x+','+clear.z,'0.5,0.5');
  assert.equal(safeArrival(origin,map,decor,()=>true),undefined);
  assert.equal(safeArrival(origin,new Map([[key(0,0,0),Material.Water]]),decor,()=>false),undefined);
});
