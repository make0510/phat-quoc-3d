import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld, key } from '../shared/world.js';
import { collides } from '../shared/physics.js';
import { PLAY_RIDE_BY_ID, PLAY_RIDES, SLIDE_SECONDS, SWING_LENGTH, SWING_PIVOT_Y, atPlayRide, playExit, playRideBuilt, playRiderPose, swingAngle } from '../shared/play-rides.js';

test('the first swing and side chute are open from the start, each community ride needs its own construction',()=>{
  const w=createWorld(),full=new Map([...w.base,...w.blueprint]);
  assert.deepEqual(PLAY_RIDES.filter(ride=>playRideBuilt(ride,w.base)).map(i=>i.id),['swing-west','slide-small']);
  assert(PLAY_RIDES.every(ride=>playRideBuilt(ride,full)));
  const east=PLAY_RIDE_BY_ID.get('swing-east')!;
  full.delete(key(36,2,40));
  assert(!playRideBuilt(east,full));
  const chute=PLAY_RIDE_BY_ID.get('slide-small')!;
  assert(!atPlayRide(chute,{x:45.5,y:1,z:44.5}),'boarding from below is invalid');
  const deck={x:45.25,y:5.005,z:42.45};
  assert(!collides(deck,full)&&atPlayRide(chute,deck),'top deck leads onto the side slide');
});

test('the seated swing follows the same pendulum as the ropes and the slide finishes at a supported, level landing',()=>{
  const w=createWorld(),swing=PLAY_RIDE_BY_ID.get('swing-west')!;
  for(let i=0;i<200;i++){
    const t=i/60,angle=swingAngle(t),rider=playRiderPose(swing.id,t)!;
    assert(Math.abs(SWING_PIVOT_Y-(rider.y+.59)-SWING_LENGTH*Math.cos(angle))<1e-8);
    assert(Math.abs(swing.entry.z-rider.z-SWING_LENGTH*Math.sin(angle))<1e-8);
  }
  for(const id of ['slide-main','slide-small']){
    const ride=PLAY_RIDE_BY_ID.get(id)!;
    let previous=playRiderPose(id,0)!;
    for(let frame=1;frame<120;frame++){
      const current=playRiderPose(id,frame/60)!;
      assert(current.z>=previous.z);
      assert(Math.hypot(current.y-previous.y,current.z-previous.z)<.13);
      previous=current;
    }
    const exit=playExit(ride,SLIDE_SECONDS,p=>!collides(p,w.base))!;
    assert(Math.hypot(exit.x-previous.x,exit.y-previous.y,exit.z-previous.z)<.001);
    assert(collides({...exit,y:exit.y-.10},w.base));
  }
});
