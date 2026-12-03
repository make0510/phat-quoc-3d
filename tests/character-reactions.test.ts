import test from 'node:test';
import assert from 'node:assert/strict';
import {ReactionMotion,ReactionTiming} from '../client/character-reactions.js';

test('fall reactions distinguish an ordinary jump, a hard landing, travel and playground seats',()=>{
  const actor=new ReactionMotion();
  let at=0;
  const pose=(y:number,vy=0,grounded=true,vehicle='',ride='')=>
    actor.observe({x:1,z:1,y,vy,grounded},at+=100,vehicle,ride);
  assert.equal(pose(5),undefined);
  assert.equal(pose(6.5,1,false),undefined);
  assert.equal(pose(5.4,-7,false),undefined);
  assert.equal(pose(5),undefined);
  assert.equal(pose(4,-7,false),undefined);
  assert.equal(pose(2.8,-10,false),undefined);
  assert.equal(pose(2),'pain');
  assert.equal(pose(2),undefined);
  assert.equal(pose(18,0,false),undefined);
  assert.equal(pose(2),undefined);
  assert.equal(pose(2,0,true,'bike'),undefined);
  assert.equal(pose(2),undefined);
  assert.equal(pose(2,0,true,'','slide-1'),'laugh');
  assert.equal(pose(1,0,true,'','slide-1'),undefined);
  assert.equal(pose(1),undefined);
});

test('auto-build and repeated misses leave a neutral beat, a hard landing takes priority',()=>{
  const timing=new ReactionTiming();
  assert.ok(timing.accept('smile',100)); assert.equal(timing.accept('smile',3900),false);
  assert.ok(timing.accept('annoyed',3920)); assert.equal(timing.accept('annoyed',3970),false);
  assert.ok(timing.accept('pain',4000)); assert.equal(timing.accept('smile',5000),false);
  assert.ok(timing.accept('sad',5900));
});
