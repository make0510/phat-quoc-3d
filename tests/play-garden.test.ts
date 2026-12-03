import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE_STUMPS } from '../shared/community-architecture.js';
import { createWorld, key } from '../shared/world.js';
import { idleInput, stepBody, TICK } from '../shared/physics.js';
import { PlayGardenActivity, balanceLength } from '../client/play-garden.js';

const world=createWorld();
const podium=(i:number)=>({x:BALANCE_STUMPS[i].x+.5,y:2.001,z:BALANCE_STUMPS[i].z+.5,grounded:true});

test('the current three-stump and completed seven-stump courses are playable using ordinary jump and walk physics',()=>{
  for(const voxels of [world.base,new Map([...world.base,...world.blueprint])]){
    const messages:string[]=[];const game=new PlayGardenActivity(message=>messages.push(message));
    const count=balanceLength(voxels);assert.equal(count,voxels===world.base?3:7);
    const actor={...podium(0),x:30.5,y:1.001,vy:0};
    // Jump from the level lawn onto each stump, then release movement to stand still.
    for(let i=0;i<count;i++){
      const goal=podium(i);
      for(let frame=0;frame<40;frame++){
        const dx=goal.x-actor.x,dz=goal.z-actor.z,distance=Math.hypot(dx,dz);
        const step=Math.max(distance,TICK*4.6);
        stepBody(actor,{...idleInput(),strafe:dx/step,forward:-dz/step,jump:frame===0},voxels,TICK);
        game.update(actor,voxels);
      }
      assert(actor.grounded && Math.abs(actor.y-2)<.18);
      assert(Math.hypot(actor.x-goal.x,actor.z-goal.z)<.01);
    }
    assert.equal(messages.filter(s=>s.startsWith('Về đích')).length,1);
    assert(messages.at(-1)?.includes(`${count} bục`));
  }
});

test('a fall, a skipped landing, leaving, and a missing intermediate stump cannot finish a run',()=>{
  const messages:string[]=[];const game=new PlayGardenActivity(s=>messages.push(s)),map=new Map(world.base);
  const land=(i:number)=>game.update(podium(i),map);
  land(0);land(2);land(1);land(2);
  land(0);game.update({...podium(1),y:1.01},map);land(1);land(2);
  land(0);game.update(undefined,map);land(1);land(2);
  assert(!messages.some(s=>s.startsWith('Về đích')));
  const later=BALANCE_STUMPS[4];map.set(key(later.x,later.y,later.z),5);assert.equal(balanceLength(map),3);
  land(0);land(1);land(2);land(2);assert.equal(messages.filter(s=>s.startsWith('Về đích')).length,1);
});
