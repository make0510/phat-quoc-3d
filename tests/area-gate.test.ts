import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AREA_GATE, AREA_SIGN, nearAreaGate } from '../shared/area-gate.js';
import { collides } from '../shared/physics.js';
import { createWorld, getVoxel, key, SPAWN } from '../shared/world.js';

test('the shared courtyard gate is a solid landmark with an open approach in both areas',()=>{
  const world=createWorld();
  for(const map of [world.base,new Map([...world.base,...world.blueprint])]){
    assert(!nearAreaGate(SPAWN));assert(nearAreaGate(AREA_GATE));
    assert(!nearAreaGate({...AREA_GATE,y:3.01}));assert(!nearAreaGate({...AREA_GATE,x:16.5}));
    // Travel diagonally from the regular arrival without crossing a step or placing a brick.
    for(let i=0;i<=20;i++){
      const p={x:SPAWN.x+(AREA_GATE.x-SPAWN.x)*i/20,y:SPAWN.y,z:SPAWN.z+(AREA_GATE.z-SPAWN.z)*i/20};
      assert(getVoxel(map,p.x,0,p.z));assert(!collides(p,map));
    }
    assert(collides(AREA_SIGN,map));
  }
  for(let x=11;x<=13;x++)for(let y=1;y<=2;y++)assert(!world.design.has(key(x,y,28)));
});
