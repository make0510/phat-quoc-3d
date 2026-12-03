import test from 'node:test';
import assert from 'node:assert/strict';
import {collides,idleInput,resetClimb,stepBody,TICK,type Body} from '../shared/physics.js';
import {key,type VoxelMap,type Vec3} from '../shared/world.js';

function obstacle(height:number,depth=1){
  const world:VoxelMap=new Map();
  for(let x=-3;x<=3;x++)for(let z=-6;z<4;z++)world.set(key(x,0,z),1);
  for(let z=-depth;z<0;z++)for(let y=1;y<=height;y++)world.set(key(0,y,z),2);
  return world;
}
const spawn=():Body=>({x:.5,y:1.003,z:.5,grounded:true,vy:0});
const grab={...idleInput(),forward:1,jump:true};

test('the same jump and forward vault a thin fence or mantle a tall reachable ledge',()=>{
  for(const [height,depth,vault] of [[1,1,true],[1,3,false],[2,2,false]] as const){
    const world=obstacle(height,depth),p=spawn(),q=spawn();
    stepBody(p,grab,world,TICK);stepBody(q,grab,world,TICK);
    assert.equal(p.climbing,true);
    for(let i=0;i<40&&p.climbing;i++){
      const before={...p};
      stepBody(p,grab,world,TICK);stepBody(q,grab,world,TICK);
      assert.deepEqual(p,q);assert.ok(!collides(p,world));
      assert.ok(Math.hypot(p.x-before.x,p.y-before.y,p.z-before.z)<.33);
    }
    assert.ok(!p.climbing&&p.grounded);
    assert.ok(Math.abs(p.y-(vault?1:1+height))<.02);
    assert.ok(vault?p.z< -1.28:p.z<-.28&&p.z>-.9);
    stepBody(p,{...grab,forward:0},world,TICK);
    assert.equal(p.grounded,true,'holding jump after the climb does not launch again');
  }
});

test('high walls, roof, dynamic obstruction and backward input prevent a climbing path',()=>{
  const wall=obstacle(3),roof=obstacle(1),clear=obstacle(1);
  roof.set(key(0,3,0),2);
  for(const [world,input,extra] of [[wall,grab,undefined],[roof,grab,undefined],
    [clear,grab,(b:Vec3)=>b.y>1.8&&b.z<.4],[clear,{...grab,forward:-1},undefined]] as const){
    const p=spawn();stepBody(p,input,world,TICK,extra);assert.ok(!p.climbing);
  }
  const p=spawn();stepBody(p,grab,clear,TICK,undefined,false);assert.ok(!p.climbing);
  const distant={...spawn(),z:1.2};stepBody(distant,grab,clear,TICK);assert.ok(!distant.climbing);
});

test('live obstacles interrupt at the last valid position and travel forgets the climb',()=>{
  const world=obstacle(2),p=spawn();
  stepBody(p,grab,world,TICK);
  const ceiling=(b:Vec3)=>b.y>1.55;
  for(let i=0;i<18&&p.climbing;i++)stepBody(p,idleInput(),world,TICK,ceiling);
  assert.ok(!p.climbing&&p.y<=1.55);
  Object.assign(p,spawn());stepBody(p,grab,world,TICK);assert.ok(p.climbing);
  resetClimb(p);Object.assign(p,{x:2,z:2,y:1.003});stepBody(p,idleInput(),world,TICK);
  assert.deepEqual([p.x,p.z],[2,2]);
});
