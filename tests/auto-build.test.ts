import test from 'node:test';import assert from 'node:assert/strict';import{randomUUID}from'node:crypto';
import{AutoBuilder,type AssistActor}from'../server/auto-builder.js';import{WorldService}from'../server/world-service.js';import type{Repository}from'../server/repository.js';
import{validAutoRequest,ASSIST_COOLDOWN_MS}from'../shared/auto-build.js';import{SPAWN,key}from'../shared/world.js';import{stepBody,TICK,collides,idleInput}from'../shared/physics.js';import{placementError}from'../shared/building.js';import{PROJECTS,type ProjectId}from'../shared/architecture.js';
import { PLAYER_HEIGHT, PLAYER_RADIUS, EYE_HEIGHT } from '../shared/physics.js';
import { BUILD_REACH } from '../shared/world.js';
import { planAssist } from '../shared/navigation.js';
const alice={id:randomUUID(),name:'An'},bob={id:randomUUID(),name:'Bình'};
function fixture(){let revision=0;const stored=new Set<string>(),points=new Map<string,number>();
 const service=new WorldService({place:async(id:string,p:{x:number;y:number;z:number},m:number,source:string)=>{assert.equal(source,'automatic');const k=key(p.x,p.y,p.z);assert(!stored.has(k));stored.add(k);points.set(id,(points.get(id)??0)+1);return{revision:++revision,score:points.get(id)!,placementId:randomUUID()};}}as unknown as Repository);
 const actors=new Map<string,AssistActor>([['a',{...SPAWN,vy:0,grounded:true,yaw:0,pitch:0,building:false}]]);
 const builder=new AutoBuilder(service,()=>actors,()=>{});return{service,stored,points,actors,builder};}
async function run(f:ReturnType<typeof fixture>,clock:{now:number},until:()=>boolean,max=3000){for(let i=0;i<max;i++){clock.now+=TICK*1000;for(const[id,p]of f.actors){const input=f.builder.input(id,clock.now)??idleInput();stepBody(p,input,f.service.voxels,TICK,b=>f.service.workshop.collides(b),false);p.yaw=input.yaw;p.pitch=input.pitch;assert(!collides(p,f.service.voxels));}await Promise.resolve();await Promise.resolve();if(until())return;}throw new Error('assist did not finish: '+JSON.stringify(f.builder.state('a')));}
test('continuous assist accepts only start or cancel and a known project',()=>{assert(validAutoRequest({action:'place',project:'main-hall'}));assert(validAutoRequest({action:'cancel',project:'main-hall'}));for(const value of[null,[],{enabled:true,project:'main-hall'},{action:'place',project:'workshop'},{action:'place',project:'main-hall',score:99}])assert(!validAutoRequest(value));});
test('one start completes every project using legal physical placements and leaves no further work queued',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);
 for(const project of PROJECTS){const f=fixture(),actor=f.actors.get('a')!;let distance=0,last={...actor};let gestures=0;
  let lastBuilt=-Infinity;
  const persist=f.service.repo.place.bind(f.service.repo);
  f.service.repo.place=(...args)=>{
    assert.equal(placementError(args[1],actor,f.service.world,f.service.voxels,[actor]),null);
    return persist(...args);
  };
  f.service.on('built',e=>{
    assert.equal(e.project,project.id);assert.equal(e.automatic,true);assert.equal(actor.building,true);
    assert(clock.now-lastBuilt>=ASSIST_COOLDOWN_MS);
    lastBuilt=clock.now;
  });
  await f.builder.configure('a',alice,{action:'place',project:project.id});
  const targetCount=[...f.service.world.blueprint.keys()].filter(k=>f.service.world.owners.get(k)===project.id).length;
  await run(f,clock,()=>{distance+=Math.hypot(actor.x-last.x,actor.z-last.z);last={...actor};if(actor.building)gestures++;return !f.builder.state('a').active;},90000);
  assert.equal(f.builder.state('a').phase,'complete',project.name);assert.equal(f.stored.size,targetCount);assert(distance>1);assert(gestures>0);
  for(let i=0;i<180;i++){clock.now+=TICK*1000;f.builder.input('a',clock.now);}assert.equal(f.stored.size,targetCount);await f.builder.dispose();
 }
});
test('start spam and same-identity tabs cannot start parallel runs or bypass pacing after a restart',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);const f=fixture();f.actors.set('a2',{...f.actors.get('a')!});
 for(let i=0;i<20;i++){await f.builder.configure('a',alice,{action:'place',project:'main-hall'});await f.builder.configure('a2',alice,{action:'place',project:'main-hall'});}
 await run(f,clock,()=>f.builder.state('a').placed===2);assert.equal(f.stored.size,2);assert.equal(f.builder.state('a2').active,false);
 const lastHit=clock.now;
 await f.builder.configure('a',alice,{action:'cancel',project:'main-hall'});
 await f.builder.configure('a',alice,{action:'place',project:'main-hall'});
 assert.equal(f.builder.state('a').placed,0);
 await run(f,clock,()=>f.builder.state('a').placed===1);
 assert(clock.now-lastHit>=ASSIST_COOLDOWN_MS);assert.equal(f.points.get(alice.id),3);await f.builder.dispose();
});
test('two identities reserve different destinations; cancelling and disconnect prevent a future build',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);const f=fixture();f.actors.set('b',{...f.actors.get('a')!,x:6});
 await f.builder.configure('a',alice,{action:'place',project:'main-hall'});await f.builder.configure('b',bob,{action:'place',project:'main-hall'});
 assert.notDeepEqual(f.builder.state('a').target,f.builder.state('b').target);
 await f.builder.configure('a',alice,{action:'cancel',project:'main-hall'});f.builder.remove('b');await run(f,clock,()=>false,20).catch(()=>{});assert.equal(f.stored.size,0);await f.builder.dispose();
});
test('a builder waiting for the final reserved brick can take it after the other builder leaves',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);const f=fixture();
 f.actors.set('b',{...f.actors.get('a')!,x:6});
 await f.builder.configure('a',alice,{action:'place',project:'main-hall'});
 const target=f.builder.state('a').target!,cell=key(target.x,target.y,target.z);
 for(const k of f.service.world.blueprint.keys())if(k!==cell)f.service.world.blueprint.delete(k);
 await f.builder.configure('b',bob,{action:'place',project:'main-hall'});
 assert.equal(f.builder.state('b').phase,'waiting');
 f.builder.remove('a');f.actors.delete('a');
 await run(f,clock,()=>!f.builder.state('b').active);
 assert.equal(f.builder.state('b').phase,'complete');assert.equal(f.points.get(bob.id),1);
 await f.builder.dispose();
});
test('a permanently occupied final brick ends the run after bounded retries',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);const f=fixture();
 await f.builder.configure('a',alice,{action:'place',project:'main-hall'});
 const target=f.builder.state('a').target!,cell=key(target.x,target.y,target.z);
 await f.builder.configure('a',alice,{action:'cancel',project:'main-hall'});
 for(const k of f.service.world.blueprint.keys())if(k!==cell)f.service.world.blueprint.delete(k);
 f.actors.set('b',{...f.actors.get('a')!,x:target.x+.5,y:target.y,z:target.z+.5});
 clock.now+=ASSIST_COOLDOWN_MS;
 await f.builder.configure('a',alice,{action:'place',project:'main-hall'});
 assert.equal(f.builder.state('a').phase,'waiting');
 for(let i=0;i<600;i++)f.builder.input('a',clock.now+=TICK*1000);
 assert.equal(f.builder.state('a').phase,'blocked');assert.equal(f.stored.size,0);
 await f.builder.dispose();
});
test('database failure creates no brick or success event and stops the run',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);const f=fixture();f.service.repo.place=async()=>{throw new Error('injected');};let events=0;f.service.on('built',()=>events++);
 await f.builder.configure('a',alice,{action:'place',project:'main-hall'});await run(f,clock,()=>!f.builder.state('a').active);assert.equal(events,0);assert.equal(f.service.revision,0);assert.equal(f.builder.state('a').phase,'error');await f.builder.dispose();
});
test('cancel waits for an already committing brick, records it once, and cannot continue automatically',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);const f=fixture();let release!:()=>void;const gate=new Promise<void>(r=>release=r),place=f.service.repo.place.bind(f.service.repo);let started=false;
 f.service.repo.place=async(...args)=>{started=true;await gate;return place(...args);};await f.builder.configure('a',alice,{action:'place',project:'main-hall'});await run(f,clock,()=>started);
 let cancelled=false;const stop=f.builder.configure('a',alice,{action:'cancel',project:'main-hall'}).then(()=>cancelled=true);await Promise.resolve();assert(!cancelled);release();await stop;assert.equal(f.builder.state('a').placed,1);assert.equal(f.builder.state('a').phase,'cancelled');clock.now+=10000;f.builder.input('a',clock.now);assert.equal(f.stored.size,1);await f.builder.dispose();
});
test('disconnect during the database commit allows that write but no second worker for its identity',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);const f=fixture();
 f.actors.set('a2',{...f.actors.get('a')!});
 let started=false,release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);
 const place=f.service.repo.place.bind(f.service.repo);
 f.service.repo.place=async(...args)=>{started=true;await gate;return place(...args);};
 await f.builder.configure('a',alice,{action:'place',project:'main-hall'});
 await run(f,clock,()=>started);
 f.builder.remove('a');f.actors.delete('a');clock.now+=ASSIST_COOLDOWN_MS;
 await f.builder.configure('a2',alice,{action:'place',project:'main-hall'});assert.equal(f.builder.state('a2').active,false);
 release();await f.service.drain();
 await run(f,clock,()=>f.builder.state('a').phase==='idle');
 for(let i=0;i<180;i++)f.builder.input('a2',clock.now+=TICK*1000);
 assert.equal(f.stored.size,1);assert.equal(f.points.get(alice.id),1);await f.builder.dispose();
});
test('assist reaches the highest remaining detail at each site using the work stairs on the tall temples',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);
 for(const project of PROJECTS){const f=fixture();const candidates=[...f.service.world.blueprint.keys()].filter(k=>f.service.world.owners.get(k)===project.id).map(k=>k.split(',').map(Number)).sort((a,b)=>b[1]-a[1]);const[x,y,z]=candidates[0],target=key(x,y,z);
  for(const[k,m]of f.service.world.blueprint)if(k!==target){const[a,b,c]=k.split(',').map(Number);f.service.voxels.set(k,m);f.service.blocks.set(k,{x:a,y:b,z:c,material:m});}
  await f.builder.configure('a',alice,{action:'place',project:project.id});assert.equal(f.builder.state('a').phase,'walking');
  await run(f,clock,()=>!f.builder.state('a').active);assert.equal(f.builder.state('a').phase,'complete');assert.equal(f.service.remaining,0);
  const actor=f.actors.get('a')!;
  assert(Math.hypot(actor.x-x-.5,actor.y+EYE_HEIGHT-y-.5,actor.z-z-.5)<=BUILD_REACH);
  if(['main-hall','bell-tower','lotus-pavilion','entrance'].includes(project.id))assert(actor.y>8);
  assert.equal(f.stored.size,1);await f.builder.dispose();
 }
});

test('builders climb the stone staircase beside both solid and unfinished balustrades',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);
 for(const railsBuilt of [false,true]){
  const f=fixture(),{world,voxels}=f.service,actor=f.actors.get('a')!;
  const beam=key(7,11,3);assert(world.blueprint.has(beam));
  for(const k of world.blueprint.keys())if(k!==beam)world.blueprint.delete(k);
  for(const [k,shape] of world.shapes)if(shape==='rail-x'||shape==='rail-z'){
    if(railsBuilt)voxels.set(k,3);else voxels.delete(k);
  }
  // Start directly in line with the centre balustrade at the bottom of the front stairs.
  Object.assign(actor,{x:3.5,y:1.001,z:23.5});
  await f.builder.configure('a',alice,{action:'place',project:'main-hall'});
  const treads=new Set<number>();
  await run(f,clock,()=>{
    for(let x=Math.floor(actor.x-PLAYER_RADIUS);x<=Math.floor(actor.x+PLAYER_RADIUS);x++)
      for(let z=Math.floor(actor.z-PLAYER_RADIUS);z<=Math.floor(actor.z+PLAYER_RADIUS);z++)
        for(let y=Math.floor(actor.y-.08);y<actor.y+PLAYER_HEIGHT-.001;y++){
          const shape=world.shapes.get(key(x,y,z));
          assert(!shape||shape==='scaffold',`body crossed ${shape} at ${x},${y},${z}`);
        }
    if(actor.grounded&&actor.z>=13&&actor.z<=21&&actor.x>4&&actor.x<12)treads.add(Math.round(actor.y));
    return f.builder.state('a').placed===1;
  });
  assert.deepEqual([...treads],[2,3,4,5]);
  await f.builder.dispose();
 }
});

test('an avatar starting on a finished railing steps directly onto a legitimate surface',()=>{
 const f=fixture(),{world,voxels}=f.service,beam=key(7,11,3);
 for(const k of world.blueprint.keys())if(k!==beam)world.blueprint.delete(k);
 const at={x:3.5,y:2,z:21.5};
 const plan=planAssist(world,voxels,at,'main-hall',new Set(),[]);
 assert(plan&&plan.path.length>0);
 assert(Math.hypot(plan.path[0].x-at.x,plan.path[0].z-at.z)===1);
 for(const point of plan.path){
   const shape=world.shapes.get(key(Math.floor(point.x),point.y-1,Math.floor(point.z)));
   assert(!shape||shape==='scaffold');
 }
});

test('older enclosed beam and balustrade repairs can be reached with the surrounding roof already complete',async t=>{
 const clock={now:100000};t.mock.method(Date,'now',()=>clock.now);
 const repairs=new Map<ProjectId,string[]>([
   ['main-hall',['16,11,5','0,25,-2','6,25,-2']],
   ['bell-tower',['-32,10,-15','-32,10,-16','-33,10,-16','-33,18,-16','-35,18,-16']]
 ]);
 for(const [project,repairsNeeded] of repairs){
   const f=fixture(),pending=new Set(repairsNeeded);
   for(const [k,material] of f.service.world.blueprint){
     if(pending.has(k))continue;
     const [x,y,z]=k.split(',').map(Number);
     f.service.voxels.set(k,material);f.service.blocks.set(k,{x,y,z,material});
   }
   await f.builder.configure('a',alice,{action:'place',project});
   await run(f,clock,()=>!f.builder.state('a').active,9000);
   assert.equal(f.builder.state('a').phase,'complete');
   assert.deepEqual(f.stored,pending);
   await f.builder.dispose();
 }
});
