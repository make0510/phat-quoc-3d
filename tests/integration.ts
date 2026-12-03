import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { Client, type Room } from 'colyseus.js';
import { localDatabase } from '../scripts/database.js';
import type { TempleState } from '../server/room.js';
import { collides, idleInput } from '../shared/physics.js';
import { SANCTUARY_ARRIVAL } from '../shared/protocol.js';
import type { BuildEvent, Snapshot, PracticeEvent, RingEvent, Station } from '../shared/protocol.js';
import pg from 'pg';
import { createWorld } from '../shared/world.js';
import { playRiderPose } from '../shared/play-rides.js';
import { INSTRUMENTS } from '../shared/temple-interior.js';
import { VEHICLES, vehicleSeat, withinBoardReach, vehicleBlocksBody } from '../shared/vehicles.js';
import { STARTER_BLOCK, PROJECTS, projectArrival, insideSutraHall } from '../shared/architecture.js';
import type { PieceEvent } from '../shared/workshop.js';
import type { AutoStatus } from '../shared/auto-build.js';
import type { GameArea } from '../shared/areas.js';
import { CAMPUS_ARRIVAL } from '../shared/campus.js';
import { DASH_DISTANCE, type DashReply } from '../shared/dash.js';
import { BANYAN_ARRIVAL, LEAVES_PER_PATCH, SWEEP_LIMIT, type GroveWorkEvent } from '../shared/banyan.js';
import { Repository } from '../server/repository.js';
const port=2568,base=`http://127.0.0.1:${port}`,admin=randomUUID();
const temp=await mkdtemp('/tmp/phatquoc-test-');
const db=await localDatabase(temp,55433);
let processHandle:ChildProcess|undefined;let output='';
const rooms:Room<TempleState>[]=[];
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(check:()=>boolean|Promise<boolean>,message:string,timeout=7000) {const start=Date.now();while(Date.now()-start<timeout){if(await check())return;await wait(25);}throw new Error(`Timeout: ${message}\n${output.slice(-2500)}`);}
async function start() {
  const entry=process.env.PHATQUOC_SERVER_ENTRY??'server/index.ts';
  output='';processHandle=spawn(process.execPath,entry.endsWith('.ts')?['--import','tsx',entry]:[entry],{env:{...process.env,DATABASE_URL:db.url,PORT:String(port),ADMIN_TOKEN:admin},stdio:['ignore','pipe','pipe']});
  processHandle.stdout?.on('data',d=>output+=String(d));processHandle.stderr?.on('data',d=>output+=String(d));
  await until(async()=>{try{return (await fetch(`${base}/api/world`).then(r=>r.json()) as {roomId:string}).roomId.length>0;}catch{return false;}},'server starts');
}
async function stop() {if(!processHandle||processHandle.exitCode!==null)return;const child=processHandle;await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>{child.kill('SIGKILL');reject(new Error('Shutdown timeout'));},7000);child.once('exit',()=>{clearTimeout(timer);resolve();});child.kill('SIGTERM');});processHandle=undefined;}
async function guest(name:string){const r=await fetch(`${base}/api/session`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});assert.equal(r.status,200);return r.json() as Promise<{id:string;name:string;token:string}>;}
async function join(token:string,tool?:string,station?:Station,area:GameArea='build'){
  const {roomId,visitorRoomId}=await fetch(`${base}/api/world`).then(r=>r.json()) as {roomId:string;visitorRoomId:string};
  const room=await new Client(base).joinById<TempleState>(area==='visit'?visitorRoomId:roomId,{token,tool,station:station??(area==='build'?'temple':undefined)});
  rooms.push(room);
  const events:{built:BuildEvent[];rejected:{code:string}[];snapshot?:Snapshot;auto?:AutoStatus;undone:unknown[];
    pieces:PieceEvent[];removed:PieceEvent[];practice:PracticeEvent[];rings:RingEvent[];grove:GroveWorkEvent[]}={built:[],rejected:[],undone:[],pieces:[],removed:[],practice:[],rings:[],grove:[]};
  room.onMessage('grove-work',(event:GroveWorkEvent)=>events.grove.push(event));
  room.onMessage('auto-status',(s:AutoStatus)=>events.auto=s);
  room.onMessage('temple-ring',(event:RingEvent)=>events.rings.push(event));
  room.onMessage('practice',(event:PracticeEvent)=>events.practice.push(event));
  room.onMessage('built',e=>events.built.push(e));
  room.onMessage('piece-built',e=>events.pieces.push(e));
  room.onMessage('piece-removed',e=>events.removed.push(e));
  room.onMessage('travelled',()=>{});
  room.onMessage('rejected',e=>events.rejected.push(e));
  room.onMessage('undone',e=>events.undone.push(e));
  room.onMessage('snapshot',(s:Snapshot)=>events.snapshot=s);
  room.send('ready',{});
  await until(()=>!!events.snapshot,'initial snapshot');
  return {room,events};
}
async function walk(room:Room<TempleState>,forward:number,ms:number,seqStart=0){let seq=seqStart;for(let t=0;t<ms;t+=34){room.send('input',{...idleInput(),forward,seq:++seq});await wait(34);}room.send('input',{...idleInput(),seq:++seq});await wait(150);return seq;}
async function undo(placementId:string,token:string=admin){return fetch(`${base}/api/admin/undo`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({placementId,reason:'Kiểm thử hoàn tác có audit'})});}
async function approachVehicle(room:Room<TempleState>,id:string,seq=0){
  const started=Date.now();
  while(Date.now()-started<9000){
    const actor=room.state.players.get(room.sessionId),car=room.state.vehicles.get(id);
    if(actor&&car){
      if(withinBoardReach(car,actor)){
        room.send('input',{...idleInput(),seq:++seq});
        return seq;
      }
      const yaw=Math.atan2(actor.x-car.x,actor.z-car.z);
      room.send('input',{...idleInput(),yaw,forward:1,seq:++seq});
    }
    await wait(40);
  }
  throw new Error('Could not approach '+id);
}
async function visitPoint(room:Room<TempleState>,x:number,z:number,jump:boolean,seq:number){
  const start=Date.now();
  while(Date.now()-start<9000){
    const p=room.state.players.get(room.sessionId);
    if(p){
      const yaw=Math.atan2(p.x-x,p.z-z);
      if(Math.hypot(p.x-x,p.z-z)<.45){room.send('input',{...idleInput(),yaw,seq:++seq});return seq;}
      room.send('input',{...idleInput(),forward:1,sprint:true,yaw,jump,seq:++seq});
    }
    await wait(40);
  }
  throw new Error('Cannot walk to waypoint '+x+','+z);
}
async function settleOnSlideDeck(room:Room<TempleState>,seq:number){
  const p=room.state.players.get(room.sessionId)!;
  await until(()=>p.seq===seq&&p.grounded&&Math.abs(p.y-5)<.20,'standing on the slide deck after the last jump input was released');
  return p;
}
async function driveFor(room:Room<TempleState>,ms:number,throttle:number,steer:number,brake:boolean,seq=0){
  for(let t=0;t<ms;t+=40){room.send('vehicle-drive',{seq:++seq,throttle,steer,brake});await wait(40);}
  return seq;
}
let passed=0;const ok=(label:string)=>{passed++;console.log(`✓ ${label}`);};
try {
  await start();
  const alice=await guest('An Nhiên'),bob=await guest('Thiện Tâm');
  const a=await join(alice.token),b=await join(bob.token,'mallet');
  assert.equal(a.room.roomId,b.room.roomId);await until(()=>a.room.state.players.size===2&&b.room.state.players.size===2,'two players synced');
  ok('Two independent clients join the same world and see each other');
  const athlete=await guest('Người đi công quả');
  {
    const runner=await join(athlete.token),wallet=new Repository(db.url);
    try{
      const replies:DashReply[]=[];
      runner.room.onMessage('dash-result',(reply:DashReply)=>replies.push(reply));
      const actor=()=>a.room.state.players.get(runner.room.sessionId);
      await until(()=>!!actor()?.grounded,'walker grounded before dash');
      const startZ=actor()!.z;
      runner.room.send('dash',{yaw:0,requestId:randomUUID()});
      await until(()=>replies.length===1,'no balance response');
      assert.deepEqual(replies.shift(),{ok:false,reason:'merit'});
      assert.equal(actor()!.z,startZ);
      await wallet.depositLeaves(athlete.id,Array.from({length:6},()=>randomUUID()));
      const id=randomUUID();
      runner.room.send('dash',{yaw:0,requestId:id});
      await until(()=>replies[0]?.ok===true&&Math.abs(actor()!.z-startZ+DASH_DISTANCE)<.02,'peer observes one dash');
      runner.room.send('dash',{yaw:0,requestId:randomUUID()});
      await until(()=>replies.length===2,'cooldown response');
      assert.ok(!replies[1].ok&&replies[1].reason==='cooldown');
      assert.equal(await wallet.spentMerit(athlete.id),1);
      assert.equal(actor()!.meritSpent,1);
      const visitor=await join(athlete.token,undefined,undefined,'visit');
      await until(()=>visitor.room.state.players.get(visitor.room.sessionId)?.meritSpent===1,'same wallet in Tham Quan');
      await visitor.room.leave();rooms.splice(rooms.indexOf(visitor.room),1);
      await assert.rejects(wallet.spendDash(athlete.id,id,()=>true),/REPLAY/);
      await runner.room.leave();rooms.splice(rooms.indexOf(runner.room),1);
      ok('Server debits a funded 4.2 m dash once, checks shared balance across rooms and rejects unfunded and repeated moves');
    }finally{await wallet.close();}
  }
  const volunteer=await join(alice.token,undefined,'banyan-grove','visit');
  const vId=volunteer.room.sessionId;
  await until(()=>volunteer.room.state.players.get(vId)?.grounded===true,'arrive at the grove on foot');
  assert.equal(volunteer.room.state.players.get(vId)?.x,BANYAN_ARRIVAL.x);
  volunteer.room.send('grove-action',{action:'empty',leafIds:['forged'],recitations:999});
  await until(()=>volunteer.events.rejected.at(-1)?.code==='INVALID','forged leaf credit rejected');
  volunteer.room.send('grove-action','equip');
  await until(()=>volunteer.room.state.players.get(vId)?.broom===true,'collect broom from rack');
  await wait(700);volunteer.room.send('grove-action','sweep');
  await until(()=>volunteer.events.grove.some(e=>e.action==='sweep'&&e.leafIds.length>0),'broom reaches real starter leaves');
  const {leafIds:swept,leafCount:sweptCount}=volunteer.events.grove.find(e=>e.action==='sweep')!;
  assert.equal(sweptCount,SWEEP_LIMIT);
  assert.equal(swept.length*LEAVES_PER_PATCH,sweptCount);
  const groveWitness=await join(bob.token,undefined,'banyan-grove','visit');
  await until(()=>swept.every(id=>groveWitness.room.state.leaves.get(id)?.carrier===vId),'late joiner sees leaves in the other pan');
  assert.equal(swept.reduce((sum,id)=>sum+groveWitness.room.state.leaves.get(id)!.count,0),sweptCount);
  assert.equal(volunteer.room.state.players.get(vId)?.recitations,0);
  const seqToBin=await visitPoint(volunteer.room,-15.7,60.5,false,0);
  await visitPoint(volunteer.room,-14.2,59.3,false,seqToBin);
  for(let i=0;i<4;i++)volunteer.room.send('grove-action','empty');
  await until(()=>groveWitness.events.grove.some(e=>e.action==='empty')&&a.room.state.players.get(a.room.sessionId)?.recitations===sweptCount,'deposited leaves committed across both rooms');
  assert.equal(groveWitness.events.grove.filter(e=>e.action==='empty').length,1);
  assert.deepEqual(groveWitness.events.grove.find(e=>e.action==='empty')!.leafIds.sort(),[...swept].sort());
  assert.equal(groveWitness.events.grove.find(e=>e.action==='empty')!.leafCount,sweptCount);
  await until(()=>swept.every(id=>!groveWitness.room.state.leaves.has(id)),'basket removes each leaf from shared yard');
  assert.equal(a.room.state.players.get(a.room.sessionId)?.score,0);
  for(const r of [volunteer.room,groveWitness.room]){await r.leave();rooms.splice(rooms.indexOf(r),1);}
  ok('Leaves, broom and dustpan replicate to late joiners; only a validated basket deposit earns one niệm per leaf despite repeated requests');
  const ledger=new Repository(db.url);
  try{
    const sameAccount=await ledger.guest('Hai phiên công quả'),ids=[randomUUID(),randomUUID(),randomUUID()];
    const receipts=await Promise.all([ledger.depositLeaves(sameAccount.id,ids.slice(0,2)),ledger.depositLeaves(sameAccount.id,ids.slice(1))]);
    assert.deepEqual(receipts.map(r=>r.recitations).sort(),[2,3]);
    assert.deepEqual(receipts.flatMap(r=>r.leafIds).sort(),[...ids].sort());
    assert.equal(await ledger.recitations(sameAccount.id),3);
    assert.deepEqual(await ledger.depositLeaves(bob.id,ids),{leafIds:[],recitations:0});
    const challenger=await ledger.guest('Người cùng quét');
    const patch=randomUUID();
    const competing=await Promise.all([sameAccount,challenger].map(account=>ledger.depositLeaves(account.id,[patch],[LEAVES_PER_PATCH])));
    assert.deepEqual(competing.map(r=>r.leafCount).sort((a,b)=>a!-b!),[0,LEAVES_PER_PATCH]);
    assert.equal(await ledger.recitations(sameAccount.id)+await ledger.recitations(challenger.id),3+LEAVES_PER_PATCH);
    assert.equal((await ledger.depositLeaves(challenger.id,[patch],[LEAVES_PER_PATCH])).leafCount,0);
    await assert.rejects(ledger.depositLeaves(challenger.id,[randomUUID()],[]),/INVALID/);
    await assert.rejects(ledger.depositLeaves(challenger.id,[randomUUID()],[LEAVES_PER_PATCH+1]),/INVALID/);
    const funded=await ledger.guest('Một cụm lá đủ công đức');
    await ledger.depositLeaves(funded.id,[randomUUID()],[LEAVES_PER_PATCH]);
    assert.equal(await ledger.spendDash(funded.id,randomUUID(),()=>true),1);
  }finally{await ledger.close();}
  ok('Simultaneous deposits for one identity are serialized by PostgreSQL and an overlapping leaf UUID can only be credited once');
  {
    const books=new Repository(db.url);
    try{
      const walker=await books.guest('Kiểm tra sổ công đức');
      await books.depositLeaves(walker.id,Array.from({length:3},()=>randomUUID()));
      await assert.rejects(books.spendDash(walker.id,randomUUID(),()=>false),/BLOCKED/);
      assert.equal(await books.spentMerit(walker.id),0);
      const ids=[randomUUID(),randomUUID()];
      const results=await Promise.allSettled(ids.map(id=>books.spendDash(walker.id,id,()=>true)));
      assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
      const committed=ids[results.findIndex(r=>r.status==='fulfilled')];
      assert.equal(await books.spentMerit(walker.id),1);
      assert.equal(await books.cancelDash(walker.id,committed),0);
      assert.equal(await books.spentMerit(walker.id),0);
      await assert.rejects(books.spendDash(walker.id,committed,()=>true),/REPLAY/);
      ok('Blocked and interrupted dashes keep the balance, concurrent requests can spend the same unit only once');
    }finally{await books.close();}
  }
  const publicA=await join(alice.token,undefined,undefined,'visit'),publicB=await join(bob.token,undefined,'play-garden','visit');
  assert.notEqual(publicA.room.roomId,a.room.roomId);assert.equal(publicA.room.roomId,publicB.room.roomId);
  await until(()=>publicA.room.state.players.size===2&&publicB.room.state.players.size===2,'visitors see each other');
  assert(!publicA.room.state.players.has(a.room.sessionId));assert(!a.room.state.players.has(publicA.room.sessionId));
  assert.equal(publicA.room.state.players.get(publicA.room.sessionId)!.z,CAMPUS_ARRIVAL.z);
  assert.equal(publicA.events.snapshot!.area,'visit');assert.equal(a.events.snapshot!.area,'build');
  assert.deepEqual(publicA.events.snapshot!.blocks,[]);assert.equal(publicA.events.snapshot!.score,0);
  const forbiddenVisitorActions=[['place',{...STARTER_BLOCK,requestId:randomUUID()}],['auto-build',{action:'place',project:'main-hall'}],
    ['practice',undefined],['piece-place',{piece:'brick',rotation:0,x:-172,y:4,z:172,requestId:randomUUID()}],['piece-remove',{id:randomUUID()}]] as const;
  for(const [type,payload] of forbiddenVisitorActions)publicA.room.send(type,payload);
  await until(()=>publicA.events.rejected.length===forbiddenVisitorActions.length,'every visitor construction operation rejected');
  assert(publicA.events.rejected.every(e=>e.code==='VISIT_ONLY'));assert.equal(publicB.events.practice.length,0);
  assert.deepEqual(publicA.events.built,[]);assert.equal(publicA.events.auto?.active,false);
  // Both the vehicle fleet and the fully assembled play equipment belong to the visitor room.
  const [visitorWalkSeq,swingSeq]=await Promise.all([approachVehicle(publicA.room,'van'),(async()=>{
    const room=publicB.room,id=room.sessionId;
    let seq=await visitPoint(room,39.5,51.35,false,0);
    await until(()=>{const actor=room.state.players.get(id);return !!actor?.grounded&&actor.seq>=seq;},'ready at balance log');
    room.send('input',{...idleInput(),forward:1,jump:true,seq:++seq});
    await until(()=>!!publicA.room.state.players.get(id)?.climbing,'peer sees vault');
    room.send('input',{...idleInput(),seq:++seq});
    await until(()=>{const actor=publicA.room.state.players.get(id);return !!actor?.grounded&&!actor.climbing&&actor.z<50;},'peer sees clear landing beyond the log');
    ok('A forward jump vaults a low balance log and the other player sees the climb and landing');
    seq=await visitPoint(room,39.5,46,true,seq);return visitPoint(room,37,42.3,false,seq);
  })()]);
  publicA.room.send('vehicle-board',{id:'van'});publicB.room.send('play-board',{id:'swing-east'});
  await until(()=>publicB.room.state.vehicles.get('van')?.rider===publicA.room.sessionId&&publicA.room.state.playRides.get('swing-east')?.rider===publicB.room.sessionId,'visitors ride on the finished campus');
  assert.equal(a.room.state.vehicles.get('van')!.rider,'');assert.equal(a.room.state.playRides.get('swing-east')!.rider,'');
  const visitorVan=publicA.room.state.vehicles.get('van')!;
  let garageDriveSeq=0;
  const driveDeadline=Date.now()+5000;
  while(visitorVan.z<92&&Date.now()<driveDeadline){
    publicA.room.send('vehicle-drive',{seq:++garageDriveSeq,throttle:1,steer:0,brake:false});
    await wait(35);
  }
  assert(vehicleBlocksBody(visitorVan,CAMPUS_ARRIVAL),'van now covers the named parking arrival');
  publicA.room.send('travel',{station:'parking'});
  await until(()=>!visitorVan.rider,'travel from driver seat parks the van');
  const publicWalker=publicA.room.state.players.get(publicA.room.sessionId)!;
  assert(!vehicleBlocksBody(visitorVan,publicWalker));
  const parkingZ=publicWalker.z;
  await walk(publicA.room,-1,450,visitorWalkSeq);
  assert(publicWalker.z>parkingZ+1,'the driver can immediately walk away from the parked van');
  const freshPassenger=await join(alice.token,undefined,undefined,'visit');
  await until(()=>!!freshPassenger.room.state.players.get(freshPassenger.room.sessionId),'new arrival matched');
  assert(!vehicleBlocksBody(visitorVan,freshPassenger.room.state.players.get(freshPassenger.room.sessionId)!));
  assert.equal(freshPassenger.events.snapshot!.score,0);
  await freshPassenger.room.leave();rooms.splice(rooms.indexOf(freshPassenger.room),1);
  ok('Garage travel, dismount by travel, and new joins arrive on clear walkable ground when a van covers the station');
  publicB.room.send('travel',{station:'play-garden'});
  await until(()=>publicB.room.state.players.get(publicB.room.sessionId)!.z>53,'public slide entrance reached');
  let publicSeq=swingSeq;
  for(const [x,z,jump] of [[49.4,54,0],[49.4,35.7,0],[45.5,35.7,0],[45.5,42.5,1]])publicSeq=await visitPoint(publicB.room,x,z,!!jump,publicSeq);
  const publicGuest=await settleOnSlideDeck(publicB.room,publicSeq);
  publicB.room.send('play-board',{id:'slide-main'});
  await until(()=>publicA.room.state.playRides.get('slide-main')!.rider===publicB.room.sessionId||publicB.events.rejected.length>0,'public double slide ready on a new save');
  assert.deepEqual(publicB.events.rejected,[],JSON.stringify({x:publicGuest.x,y:publicGuest.y,z:publicGuest.z,grounded:publicGuest.grounded,errors:publicB.events.rejected}));
  await until(()=>publicB.room.state.players.get(publicB.room.sessionId)!.z>48.6&&!publicB.room.state.players.get(publicB.room.sessionId)!.playRideId,'public slide releases on the lawn');
  ok('Visitors share an independent completed playground and fleet; construction, score farming and cross-room avatars are isolated');
  assert.equal(b.room.state.players.get(a.room.sessionId)!.tool,'hammer');
  assert.equal(a.room.state.players.get(b.room.sessionId)!.tool,'mallet');
  const distant=await join(bob.token,'invalid-tool','workshop');
  await until(()=>a.room.state.players.get(distant.room.sessionId)?.tool==='hammer','unknown join preference defaults to hammer');
  a.room.send('tool','trowel');
  await until(()=>b.room.state.players.get(a.room.sessionId)?.tool==='trowel','replicated selected tool');
  a.room.send('tool',{tool:'brush',session:b.room.sessionId});
  await until(()=>a.events.rejected.at(-1)?.code==='INVALID','malformed tool switch rejected');
  assert.equal(b.room.state.players.get(a.room.sessionId)?.tool,'trowel');
  assert.equal(a.room.state.players.get(b.room.sessionId)?.tool,'mallet');
  a.room.send('outfit','brown');
  await until(()=>b.room.state.players.get(a.room.sessionId)?.outfit==='brown','peers see the selected outfit');
  const beforeInvalidOutfit=a.events.rejected.length;
  a.room.send('outfit',{session:b.room.sessionId,outfit:'linen'});
  await until(()=>a.events.rejected.length>beforeInvalidOutfit,'malformed outfit change rejected');
  assert.equal(b.room.state.players.get(a.room.sessionId)?.outfit,'brown');
  assert.equal(b.room.state.players.get(b.room.sessionId)?.outfit,'indigo');
  const beforeForged=a.events.rejected.length;
  a.room.send('practice',{actorSession:b.room.sessionId,tool:'brush',score:900});
  await until(()=>a.events.rejected.length>beforeForged,'practice accepts no actor or score from the client');
  for(let i=0;i<8;i++)a.room.send('practice');
  await until(()=>b.events.practice.length>0,'nearby peer sees a practice swing');
  await wait(250);
  assert.deepEqual(b.events.practice,[{actorSession:a.room.sessionId,tool:'trowel'}]);
  assert.equal(a.events.practice.length,0);assert.equal(distant.events.practice.length,0);
  assert.equal(a.events.built.length,0);assert.equal(a.room.state.players.get(a.room.sessionId)!.score,0);
  const garden=projectArrival('garden-temple'),hall=projectArrival('sutra-hall');
  const visitor=await join(bob.token,'hammer','garden-temple');
  await until(()=>Math.abs((a.room.state.players.get(visitor.room.sessionId)?.x??Infinity)-garden.x)<.02,'fresh visitor arrives at the named garden');
  assert.equal(a.room.state.players.get(visitor.room.sessionId)?.z,garden.z);
  visitor.room.send('travel',{station:'unknown-site'});
  await until(()=>visitor.events.rejected.at(-1)?.code==='INVALID','unknown named travel rejected');
  visitor.room.send('travel',{station:'sutra-hall'});
  await until(()=>Math.abs((a.room.state.players.get(visitor.room.sessionId)?.z??Infinity)-hall.z)<.02,'peer sees the visitor at the lecture hall entrance');
  const arrived=a.room.state.players.get(visitor.room.sessionId)!;
  assert.equal(arrived.x,hall.x);assert.equal(arrived.yaw,hall.yaw);assert(Math.abs(arrived.pitch-hall.pitch)<.001);
  assert(insideSutraHall(arrived));
  await walk(visitor.room,1,500);
  await until(()=>a.room.state.players.get(visitor.room.sessionId)!.z<hall.z-1,'can walk along the hall aisle after arrival');
  assert(insideSutraHall(a.room.state.players.get(visitor.room.sessionId)!));
  await visitor.room.leave();rooms.splice(rooms.indexOf(visitor.room),1);
  const siteWorld=createWorld(),finishedMap=new Map([...siteWorld.base,...siteWorld.blueprint]);
  for(const project of PROJECTS){
    const arrival=projectArrival(project.id);
    for(const map of [siteWorld.base,finishedMap]){
      assert(!collides(arrival,map),project.name+' arrival has head and body clearance');
      assert(collides({...arrival,y:arrival.y-.06},map),project.name+' arrival is supported');
    }
  }
  ok('Named destinations support safe initial joins and travel, including walking inside the sutra hall');
  await distant.room.leave();rooms.splice(rooms.indexOf(distant.room),1);
  ok('Validated equipment replicates per avatar. A practice swing reaches nearby peers once and cannot place blocks or score');
  const firstTick=a.room.state.tick;
  assert.ok(Number.isSafeInteger(firstTick)&&firstTick>0);
  await until(()=>a.room.state.tick>=firstTick+3&&b.room.state.tick>=firstTick+3,'simulation timestamps reach both clients');
  ok('Monotonic simulation timestamps synchronize rendering across both clients');
  const world=await fetch(`${base}/api/world`).then(r=>r.json()) as {roomId:string};
  await assert.rejects(()=>new Client(base).joinById(world.roomId,{token:'forged'}));
  await assert.rejects(()=>new Client(base).joinById(world.roomId,{token:alice.token,station:'unknown-site'}));
  await assert.rejects(()=>new Client(base).joinById(world.roomId,{token:alice.token,station:'sutra-hall',x:90}));
  await assert.rejects(()=>new Client(base).create('temple',{worldId:'forged',maxClients:1000}));
  ok('Invalid identity and alternate world creation rejected');
  const place={...STARTER_BLOCK,requestId:randomUUID()};
  a.room.send('place',place);await until(()=>a.events.rejected.at(-1)?.code==='REACH','far placement rejected');assert.equal(a.events.rejected.at(-1)?.code,'REACH');
  let aseq=await walk(a.room,1,1400),bseq=await walk(b.room,1,1400);
  const apos=a.room.state.players.get(a.room.sessionId)!;
  assert(apos.z<30&&apos.z>24);await until(()=>Math.abs(b.room.state.players.get(a.room.sessionId)!.z-apos.z)<.1,'movement broadcast');
  ok('Server simulates movement and remote position updates');
  a.room.send('input',{...idleInput(),strafe:.1,yaw:.75,pitch:-.25,seq:++aseq});
  const observedPlayer=()=>b.room.state.players.get(a.room.sessionId)!;
  await until(()=>observedPlayer().seq===aseq&&observedPlayer().yaw===.75,'peer observes the last live direction');
  await wait(450); // The input lease expires after 300 ms of silence.
  const {x:stoppedX,z:stoppedZ}=observedPlayer();
  const stoppedTick=b.room.state.tick;
  await until(()=>b.room.state.tick>=stoppedTick+4,'several simulation ticks after input expired');
  assert.equal(observedPlayer().x,stoppedX);assert.equal(observedPlayer().z,stoppedZ);
  assert.equal(observedPlayer().yaw,.75);assert.equal(observedPlayer().pitch,-.25);
  ok('Interrupted controls stop movement while preserving the facing direction seen by other players');
  a.room.send('teleport',{x:0,y:100,z:0,score:99999});a.room.send('input',{...idleInput(),forward:Infinity,seq:++aseq});
  await wait(100);assert(a.room.state.players.get(a.room.sessionId)!.y<2);assert.equal(a.room.state.players.get(a.room.sessionId)!.score,0);
  const requestA={...place,requestId:randomUUID()},requestB={...place,requestId:randomUUID()};
  a.room.send('place',requestA);b.room.send('place',requestB);
  // Changing after the request must not substitute a new tool in its committed event.
  a.room.send('tool','brush');b.room.send('tool','hammer');
  await until(()=>a.events.built.length===1&&b.events.built.length===1,'single winner for simultaneous build');
  const event=a.events.built[0];assert.equal(event.placementId,b.events.built[0].placementId);
  assert(event.requestId===requestA.requestId||event.requestId===requestB.requestId);
  const winningSession=event.requestId===requestA.requestId?a.room.sessionId:b.room.sessionId;
  for(const received of [event,b.events.built[0]]){
    assert.equal(received.actorSession,winningSession);
    assert.equal(received.tool,winningSession===a.room.sessionId?'trowel':'mallet');
  }
  await wait(300);assert.equal(a.room.state.players.get(a.room.sessionId)!.score+b.room.state.players.get(b.room.sessionId)!.score,1);
  ok('Concurrent placement on the same coordinate commits exactly once and awards one point');
  a.room.send('place',requestA);await wait(250);assert.equal(a.events.built.length,1);
  a.room.send('place',{requestId:randomUUID(),...STARTER_BLOCK,y:STARTER_BLOCK.y+1,score:500,material:8});await until(()=>a.events.rejected.at(-1)?.code==='INVALID','forged fields rejected');
  await wait(250);b.room.send('place',{requestId:randomUUID(),x:30,y:1,z:30});await until(()=>b.events.rejected.at(-1)?.code==='BLUEPRINT','non-blueprint rejected');
  assert.equal(a.events.built.length,1);
  ok('Replay, arbitrary blocks, forged score/material and position cannot change progress');
  await wait(250);a.room.send('place',{requestId:randomUUID(),...STARTER_BLOCK,y:STARTER_BLOCK.y+1});
  await until(()=>a.events.built.length===2&&b.events.built.length===2,'second block persisted');
  await until(()=>publicA.room.state.players.get(publicA.room.sessionId)?.score===a.room.state.players.get(a.room.sessionId)?.score &&
    publicB.room.state.players.get(publicB.room.sessionId)?.score===b.room.state.players.get(b.room.sessionId)?.score,'the same identities keep their real contribution across rooms');
  const previousPublicSnapshot=publicA.events.snapshot;
  publicA.room.send('ready',{});
  await until(()=>publicA.events.snapshot!==previousPublicSnapshot,'refresh visitor progress from storage');
  assert.equal(publicA.events.snapshot!.built,2);assert.equal(publicA.events.snapshot!.blocks.length,2);
  assert.equal(publicA.events.built.length,0);assert.equal(publicB.events.built.length,0);
  assert.equal(b.events.built[1].actorSession,a.room.sessionId);assert.equal(b.events.built[1].tool,'brush');
  a.room.send('place',{requestId:randomUUID(),...STARTER_BLOCK,y:STARTER_BLOCK.y+2});await until(()=>a.events.rejected.at(-1)?.code==='RATE_LIMIT','rapid build rejected');
  ok('Rate limit prevents rapid point farming');
  await wait(250);a.room.send('place',{requestId:a.events.built[1].requestId,...STARTER_BLOCK,y:STARTER_BLOCK.y+2});
  await until(()=>a.events.rejected.at(-1)?.code==='REPLAY','request id reused at another coordinate');
  ok('Reusing a committed request ID at another valid position cannot earn a second point');
  const fault=new pg.Client({connectionString:db.url});await fault.connect();
  try {
    await fault.query("CREATE FUNCTION test_fail_score() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected test failure'; END $$");
    await fault.query('CREATE TRIGGER test_fail_score BEFORE UPDATE ON contributions FOR EACH ROW EXECUTE FUNCTION test_fail_score()');
    await wait(250);a.room.send('place',{requestId:randomUUID(),...STARTER_BLOCK,y:STARTER_BLOCK.y+2});
    await until(()=>a.events.rejected.at(-1)?.code==='DATABASE','failed transaction rejected');
    assert.equal((await fault.query('SELECT count(*)::int AS n FROM blocks')).rows[0].n,2);
    assert.equal((await fault.query('SELECT count(*)::int AS n FROM placements')).rows[0].n,2);
    assert.equal((await fault.query('SELECT sum(score)::int AS n FROM contributions')).rows[0].n,2);
    assert.equal((await fault.query('SELECT revision FROM worlds')).rows[0].revision,2);
    assert.equal(a.events.built.length,2);
    await fault.query('DROP TRIGGER test_fail_score ON contributions');await fault.query('DROP FUNCTION test_fail_score()');
  } finally {await fault.end();}
  ok('Database failure rolls back block, history, score and revision without broadcasting success');
  const response=await undo(event.placementId,'incorrect');assert.equal(response.status,403);
  const history=await fetch(`${base}/api/admin/history`,{headers:{Authorization:`Bearer ${admin}`}}).then(r=>r.json()) as {placements:{id:string}[]};assert.equal(history.placements.length,2);
  ok('Admin history is authenticated; unauthorized undo is denied');
  const winner=event.playerId===alice.id?alice:bob;
  const beforeScore=event.playerId===alice.id?2:1;
  for(const r of rooms.splice(0))await r.leave();
  await stop();await start();
  const returningRunner=await join(athlete.token);
  await until(()=>returningRunner.room.state.players.get(returningRunner.room.sessionId)?.meritSpent===1,'dash expense survives process restart');
  await returningRunner.room.leave();rooms.splice(rooms.indexOf(returningRunner.room),1);
  const restored=await join(winner.token);assert.equal(restored.events.snapshot!.blocks.length,2);assert.equal(restored.events.snapshot!.score,beforeScore);assert.equal(restored.events.snapshot!.revision,2);
  assert(restored.events.snapshot!.blocks.every(block=>!Object.hasOwn(block,'actorSession')&&!Object.hasOwn(block,'tool')));
  ok('Server process restart restores PostgreSQL blocks, revision and guest score');
  const returningVolunteer=await join(alice.token,undefined,'banyan-grove','visit');
  assert.equal(returningVolunteer.events.snapshot!.recitations,sweptCount);
  await returningVolunteer.room.leave();rooms.splice(rooms.indexOf(returningVolunteer.room),1);
  ok('The volunteer keeps the exact leaf recitation count after a PostgreSQL-backed game server restart');
  assert.equal((await undo(event.placementId)).status,200);await until(()=>restored.events.undone.length===1,'undo broadcast');
  assert.equal(Object.hasOwn(restored.events.undone[0] as object,'actorSession'),false);
  assert.equal((await undo(event.placementId)).status,409);
  restored.room.send('ready',{});await until(()=>restored.events.snapshot?.revision===3,'undo snapshot');assert.equal(restored.events.snapshot!.blocks.length,1);assert.equal(restored.events.snapshot!.score,beforeScore-1);
  const audit=await fetch(`${base}/api/admin/history`,{headers:{Authorization:`Bearer ${admin}`}}).then(r=>r.json()) as {placements:{id:string;undone_at:string;undo_reason:string}[]};assert(audit.placements.find(p=>p.id===event.placementId)?.undone_at);assert.equal(audit.placements.find(p=>p.id===event.placementId)?.undo_reason,'Kiểm thử hoàn tác có audit');
  ok('Undo broadcasts, decrements once, retains original history and audit reason');
  await restored.room.leave();rooms.splice(0);await stop();await start();const final=await join(alice.token);assert.equal(final.events.snapshot!.blocks.length,1);assert.equal(final.events.snapshot!.revision,3);
  ok('Undo remains durable after a second server restart');
  // Separate process with same DB must fail its advisory lock rather than split the world.
  const competing=spawn(process.execPath,['--import','tsx','server/index.ts'],{env:{...process.env,DATABASE_URL:db.url,PORT:'2569'},stdio:'ignore'});
  const exit=await new Promise<number|null>(resolve=>competing.once('exit',resolve));assert.notEqual(exit,0);
  ok('PostgreSQL advisory lock prevents a second world owner');
  const c=final,d=await join(bob.token,'mallet');
  c.room.send('tool','brush');
  await until(()=>d.room.state.players.get(c.room.sessionId)?.tool==='brush','workshop builders carry their tools');
  c.room.send('travel',{station:'workshop',x:100,y:100,z:100});await until(()=>c.events.rejected.at(-1)?.code==='INVALID','forged travel');
  c.room.send('travel',{station:'workshop'});d.room.send('travel',{station:'workshop'});
  await until(()=>c.room.state.players.get(c.room.sessionId)!.x<-40&&d.room.state.players.get(d.room.sessionId)!.x<-40,'travel to fixed workshop spawn');
  await walk(c.room,1,700);await walk(d.room,1,700);
  ok('Travel only accepts named server-defined stations, never client coordinates');
  const piece={piece:'brick',rotation:0,x:-174,y:4,z:170},ca={...piece,requestId:randomUUID()},da={...piece,requestId:randomUUID()};
  c.room.send('piece-place',ca);d.room.send('piece-place',da);
  await until(()=>c.events.pieces.length===1&&d.events.pieces.length===1,'shared fine brick');
  const brick=c.events.pieces[0];assert.equal(brick.piece.id,d.events.pieces[0].piece.id);
  const owner=brick.playerId===alice.id?c:d,other=owner===c?d:c,winningRequest=owner===c?ca:da;
  for(const received of [brick,d.events.pieces[0]]){
    assert.equal(received.actorSession,owner.room.sessionId);assert.equal(received.tool,owner===c?'brush':'mallet');
  }
  await wait(260);other.room.send('piece-remove',{id:brick.piece.id});await until(()=>other.events.rejected.at(-1)?.code==='FORBIDDEN','unauthorized piece removal');
  assert.equal(c.events.removed.length,0);
  ok('Two clients race on quarter-grid cells: one piece, one point; others cannot remove it');
  await wait(260);owner.room.send('piece-place',{...winningRequest,x:-168});await until(()=>owner.events.rejected.at(-1)?.code==='REPLAY','workshop request replay at another coordinate');
  await wait(260);other.room.send('piece-place',{...piece,x:-173,rotation:1,requestId:randomUUID()});await until(()=>other.events.rejected.at(-1)?.code==='OCCUPIED','partial rotated overlap');
  c.room.send('piece-place',{...piece,x:-168,requestId:randomUUID(),score:900});await until(()=>c.events.rejected.at(-1)?.code==='INVALID','forged piece score');
  ok('Rotated partial overlap, replay at another cell and forged piece fields are rejected');
  const fault2=new pg.Client({connectionString:db.url});await fault2.connect();
  try{
    const before=(await fault2.query('SELECT revision FROM worlds')).rows[0].revision;
    await fault2.query("CREATE FUNCTION test_workshop_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected workshop failure'; END $$");
    await fault2.query('CREATE TRIGGER test_workshop_failure BEFORE UPDATE ON contributions FOR EACH ROW EXECUTE FUNCTION test_workshop_failure()');
    await wait(260);c.room.send('piece-place',{...piece,x:-168,requestId:randomUUID()});await until(()=>c.events.rejected.at(-1)?.code==='DATABASE','piece transaction rollback');
    assert.equal((await fault2.query('SELECT count(*)::int AS n FROM workshop_history')).rows[0].n,1);
    assert.equal((await fault2.query('SELECT count(*)::int AS n FROM workshop_cells')).rows[0].n,2);
    assert.equal((await fault2.query('SELECT revision FROM worlds')).rows[0].revision,before);
    await fault2.query('DROP TRIGGER test_workshop_failure ON contributions');await fault2.query('DROP FUNCTION test_workshop_failure()');
  }finally{await fault2.end();}
  ok('Piece SQL failure rolls back occupancy cells, history, contribution and world revision');
  await wait(260);const beforeColumn=c.room.state.players.get(c.room.sessionId)!.score;
  c.room.send('piece-place',{...piece,piece:'column',x:-168,requestId:randomUUID()});await until(()=>c.events.pieces.length===2&&d.events.pieces.length===2,'column visible to both');
  await wait(260);c.room.send('piece-remove',{id:c.events.pieces[1].piece.id});await until(()=>c.events.removed.length===1&&d.events.removed.length===1,'owner removal synced');
  for(const received of [c.events.removed[0],d.events.removed[0]]){
    assert.equal(received.actorSession,c.room.sessionId);assert.equal(received.tool,'brush');
    assert.notEqual(received.administrative,true);
  }
  await until(()=>c.room.state.players.get(c.room.sessionId)!.score===beforeColumn,'score returned after removal');
  await wait(260);c.room.send('piece-place',{...piece,piece:'column',x:-168,requestId:randomUUID()});await until(()=>c.events.pieces.length===3,'replace own column');
  await wait(260);c.room.send('piece-remove',{id:c.events.pieces[2].piece.id});await until(()=>c.events.removed.length===2,'remove replacement');
  await until(()=>c.room.state.players.get(c.room.sessionId)!.score===beforeColumn,'no score farming');
  ok('Removing and rebuilding own pieces is synchronized and cannot farm net points');
  await wait(260);c.room.send('piece-place',{...piece,piece:'window',rotation:1,x:-164,requestId:randomUUID()});await until(()=>c.events.pieces.length===4,'rotated window built');
  const window=c.events.pieces[3];await until(()=>c.room.state.players.get(c.room.sessionId)!.score===beforeColumn+1,'window score');
  for(const r of rooms.splice(0))await r.leave();await stop();await start();
  const restoredKit=await join(alice.token);assert.equal(restoredKit.events.snapshot!.pieces.length,2);assert.equal(restoredKit.events.snapshot!.score,beforeColumn+1);
  const visitingOwner=await join(alice.token,undefined,undefined,'visit');
  assert.deepEqual(visitingOwner.events.snapshot!.pieces,restoredKit.events.snapshot!.pieces);
  assert.deepEqual(visitingOwner.events.snapshot!.blocks,restoredKit.events.snapshot!.blocks);
  assert.equal(visitingOwner.events.snapshot!.score,beforeColumn+1);
  assert(restoredKit.events.snapshot!.pieces.every(piece=>!Object.hasOwn(piece,'actorSession')&&!Object.hasOwn(piece,'tool')));
  assert.equal(restoredKit.events.snapshot!.pieces.find(p=>p.id===window.piece.id)?.rotation,1);
  assert.equal(restoredKit.events.snapshot!.blocks.length,1);
  ok('Restart restores custom shapes, rotation, owners and points alongside original temple blocks');
  const kitHistory=await fetch(`${base}/api/admin/workshop/history`,{headers:{Authorization:`Bearer ${admin}`}}).then(r=>r.json()) as {placements:{undone_at:string|null;undo_reason:string}[]};
  assert.equal(kitHistory.placements.length,4);assert.equal(kitHistory.placements.filter(p=>p.undone_at&&p.undo_reason==='Người xây tự gỡ').length,2);
  const adminRemove=()=>fetch(`${base}/api/admin/workshop/undo`,{method:'POST',headers:{Authorization:`Bearer ${admin}`,'Content-Type':'application/json'},body:JSON.stringify({placementId:window.piece.id,reason:'Kiểm thử hoàn tác cấu kiện'})});
  assert.equal((await adminRemove()).status,200);await until(()=>restoredKit.events.removed.length===1,'admin piece removal broadcast');assert.equal((await adminRemove()).status,409);
  assert.equal(restoredKit.events.removed[0].administrative,true);
  assert.equal(restoredKit.events.removed[0].actorSession,undefined);assert.equal(restoredKit.events.removed[0].tool,undefined);
  await until(()=>visitingOwner.room.state.players.get(visitingOwner.room.sessionId)?.score===beforeColumn,'visitor sees own score after workshop undo');
  assert.deepEqual(visitingOwner.events.removed,[]);
  await visitingOwner.room.leave();rooms.splice(rooms.indexOf(visitingOwner.room),1);
  await restoredKit.room.leave();rooms.splice(0);await stop();await start();const lastKit=await join(alice.token);assert.equal(lastKit.events.snapshot!.pieces.length,1);assert.equal(lastKit.events.snapshot!.score,beforeColumn);
  ok('Workshop admin audit and undo persist through another restart; repeat undo is rejected');
  const autoPeer=await join(bob.token,'mallet'),sameIdentity=await join(alice.token,'trowel');
  await until(()=>!!sameIdentity.room.state?.players?.has(sameIdentity.room.sessionId)&&!!autoPeer.room.state?.players?.has(sameIdentity.room.sessionId),'second tab has a distinct live avatar');
  lastKit.room.send('auto-build',{action:'place',project:'main-hall',score:500,x:10});
  await until(()=>lastKit.events.rejected.at(-1)?.code==='INVALID','forged auto fields');
  lastKit.room.send('auto-build',{action:'place',project:'workshop'});
  await until(()=>lastKit.events.rejected.length===2,'unknown automatic blueprint');
  assert.equal(lastKit.events.built.length,0);
  ok('Automatic mode rejects client coordinates, scores, and unknown designs');
  const startZ=sameIdentity.room.state.players.get(sameIdentity.room.sessionId)!.z;
  const startScore=lastKit.events.snapshot!.score;
  const autoCommand={action:'place',project:'main-hall'};
  const stopCommand={action:'cancel',project:'main-hall'};
  const observedCount=(session:string)=>lastKit.events.built.filter(build=>build.actorSession===session).length;
  const aliceSession=sameIdentity.room.sessionId,bobSession=autoPeer.room.sessionId;
  for(const participant of [sameIdentity,autoPeer])participant.room.send('auto-build',autoCommand);
  await until(()=>sameIdentity.events.auto?.active===true&&autoPeer.events.auto?.active===true,'both automatic builders active');
  // Duplicate start messages and another tab with Alice's token must not gain an extra builder.
  for(let i=0;i<4;i++)for(const participant of [lastKit,autoPeer,sameIdentity])participant.room.send('auto-build',autoCommand);
  lastKit.room.send('auto-build',stopCommand);
  let sawWalking=false,sawBuilding=false;
  await until(()=>{
    const remote=autoPeer.room.state.players.get(aliceSession);
    if(remote){sawWalking||=Math.abs(remote.z-startZ)>.5;sawBuilding||=remote.building;}
    return observedCount(aliceSession)>=2&&sameIdentity.events.auto?.phase==='finishing'&&observedCount(bobSession)>=1;
  },'one start repeatedly walks, gestures and builds on the selected design',35000);
  assert(sawWalking&&sawBuilding);
  assert.equal(sameIdentity.events.auto?.active,true);
  sameIdentity.room.send('auto-build',stopCommand);
  await until(()=>sameIdentity.events.auto?.phase==='cancelled','stop acknowledged for the initiating tab');
  const aliceStoppedAt=observedCount(aliceSession),bobAtStop=observedCount(bobSession);
  await until(()=>observedCount(bobSession)>bobAtStop&&autoPeer.events.auto?.phase==='finishing','peer keeps building after the first player stops',22000);
  assert.equal(observedCount(aliceSession),aliceStoppedAt);
  assert.equal(lastKit.events.auto?.active,false);
  assert.equal(autoPeer.events.auto?.active,true);
  // Taking control via ordinary movement cancels the other session as well.
  autoPeer.room.send('input',{...idleInput(),seq:1,strafe:.2});
  await until(()=>autoPeer.events.auto?.phase==='cancelled','manual movement takes over automatic control');
  const automatic=lastKit.events.built.slice();
  assert(automatic.every(e=>e.automatic&&e.project==='main-hall'));
  assert.equal(new Set(automatic.map(e=>[e.block.x,e.block.y,e.block.z].join(','))).size,automatic.length);
  assert.equal(new Set(automatic.map(e=>e.playerId)).size,2);
  for(const observer of [lastKit,autoPeer,sameIdentity]){
    await until(()=>observer.events.built.length===automatic.length,'all placements reach every observer');
    assert.deepEqual(observer.events.built.map(e=>e.placementId),automatic.map(e=>e.placementId));
    for(const build of observer.events.built){
      assert.equal(build.actorSession,build.playerId===alice.id?aliceSession:bobSession);
      assert.equal(build.tool,build.playerId===alice.id?'trowel':'mallet');
    }
  }
  await until(()=>lastKit.room.state.players.get(lastKit.room.sessionId)?.score===startScore+aliceStoppedAt,'points shared across both tabs for the same identity');
  assert.equal(lastKit.room.state.players.get(lastKit.room.sessionId)!.z,startZ);
  await wait(3300);
  assert.equal(lastKit.events.built.length,automatic.length);
  ok('One start per builder places multiple distinct bricks, peers see the correct avatar, and stopping one leaves the other running');
  ok('Duplicate starts and another tab cannot multiply points, and taking manual control stops future placements');
  const automaticAudit=await fetch(`${base}/api/admin/history`,{headers:{Authorization:`Bearer ${admin}`}}).then(r=>r.json()) as {placements:{id:string;source:string}[]};
  assert(automatic.every(e=>automaticAudit.placements.find(p=>p.id===e.placementId)?.source==='automatic'));
  sameIdentity.room.send('auto-build',{action:'place',project:'bell-tower'});
  await until(()=>sameIdentity.events.auto?.active===true,'player can start again after explicit stop');
  await sameIdentity.room.leave();rooms.splice(rooms.indexOf(sameIdentity.room),1);
  await until(()=>!autoPeer.room.state.players.has(aliceSession),'disconnected builder leaves the world');
  const afterLeave=autoPeer.events.built.length;
  await wait(3500);
  assert.equal(autoPeer.events.built.length,afterLeave);
  ok('Automatic placements retain an audit source, and leaving cancels the builder even with another tab open');

  const sql=new pg.Client({connectionString:db.url});await sql.connect();
  try{
    // Fail the next transaction after one real success in the same session.
    const beforeStart=lastKit.events.built.length;
    lastKit.room.send('auto-build',autoCommand);
    await until(()=>lastKit.events.auto?.phase==='finishing'&&lastKit.events.built.length>beforeStart,'automatic brick before injected failure',25000);
    const beforeFailure=lastKit.events.built.length;
    const totals=async()=>(await sql.query(`SELECT revision,
      (SELECT count(*) FROM blocks) AS blocks,
      (SELECT count(*) FROM placements) AS placements,
      (SELECT sum(score) FROM contributions) AS points FROM worlds`)).rows[0];
    await sql.query("CREATE FUNCTION test_auto_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected automatic failure'; END $$");
    await sql.query('CREATE TRIGGER test_auto_failure BEFORE INSERT OR UPDATE ON contributions FOR EACH ROW EXECUTE FUNCTION test_auto_failure()');
    const before=await totals();
    await until(()=>lastKit.events.auto?.phase==='error','continuous builder stops after its next SQL transaction fails',22000);
    assert.equal(lastKit.events.auto?.active,false);
    assert.deepEqual(await totals(),before);
    assert.equal(lastKit.events.built.length,beforeFailure);
    await sql.query('DROP TRIGGER test_auto_failure ON contributions');await sql.query('DROP FUNCTION test_auto_failure()');
    await wait(3000);
    assert.equal(lastKit.events.built.length,beforeFailure);
  }finally{await sql.end();}
  ok('A SQL failure during continuous building preserves earlier placements and stops without adding points or retrying');
  lastKit.room.send('ready',{});await until(()=>lastKit.events.snapshot?.revision===(lastKit.events.built.at(-1)?.revision),'current revision before automatic undo');
  const beforeUndo=lastKit.events.snapshot!.revision;
  const undoAuto=automatic[0];assert.equal((await undo(undoAuto.placementId)).status,200);
  await until(()=>lastKit.events.undone.length===1,'automatic brick admin undo');
  lastKit.room.send('ready',{});await until(()=>lastKit.events.snapshot?.revision===beforeUndo+1,'auto undo snapshot');
  const saved=lastKit.events.snapshot!;
  for(const r of rooms.splice(0))await r.leave();await stop();await start();const autoRestored=await join(alice.token);
  const sortedBlocks=(snapshot:Snapshot)=>snapshot.blocks.slice().sort((a,b)=>a.x-b.x||a.y-b.y||a.z-b.z);
  assert.deepEqual(sortedBlocks(autoRestored.events.snapshot!),sortedBlocks(saved));
  assert.equal(autoRestored.events.snapshot!.revision,saved.revision);assert.equal(autoRestored.events.snapshot!.score,saved.score);
  assert(autoRestored.events.snapshot!.blocks.every(block=>!Object.hasOwn(block,'actorSession')&&!Object.hasOwn(block,'tool')));
  assert.equal(autoRestored.events.auto?.active,false);await wait(3300);assert.equal(autoRestored.events.built.length,0);
  ok('Automatic progress, points and admin undo survive restart; automation requires a new click');
  // Dedicated visitors keep ride tests independent from the construction accounts.
  const driverGuest=await guest('Khách lái xe'),cyclistGuest=await guest('Khách đạp xe');
  const one=await join(driverGuest.token,'hammer','parking'),two=await join(cyclistGuest.token,'hammer','parking');
  await until(()=>one.room.state.vehicles.size===VEHICLES.length&&two.room.state.vehicles.size===VEHICLES.length,'fleet synchronized');
  const fleetRevision=one.events.snapshot!.revision;
  autoRestored.room.send('vehicle-board',{id:'van'});
  await until(()=>autoRestored.events.rejected.at(-1)?.code==='RIDE_NEAR','boarding from the temple rejected');
  one.room.send('vehicle-board',{id:'van',x:-30});
  await until(()=>one.events.rejected.at(-1)?.code==='INVALID','boarding coordinates rejected');
  let [oneSeq,twoSeq]=await Promise.all([approachVehicle(one.room,'van'),approachVehicle(two.room,'van')]);
  one.room.send('vehicle-board',{id:'van'});two.room.send('vehicle-board',{id:'van'});
  await until(()=>!!one.room.state.vehicles.get('van')?.rider&&one.room.state.vehicles.get('van')?.rider===two.room.state.vehicles.get('van')?.rider,'one shared driver seat');
  const driver=one.room.state.vehicles.get('van')!.rider===one.room.sessionId?one:two,peer=driver===one?two:one;
  const parked=peer.room.state.vehicles.get('van')!,originalZ=parked.z;
  const horns:{x:number;z:number;bicycle:boolean}[]=[];
  peer.room.onMessage('vehicle-horn',e=>horns.push(e));
  peer.room.send('vehicle-horn');driver.room.send('vehicle-horn');driver.room.send('vehicle-horn');
  await until(()=>horns.length>0,'nearby players hear the van horn');
  await wait(90);assert.equal(horns.length,1);assert.equal(horns[0].bicycle,false);

  await until(()=>peer.events.rejected.at(-1)?.code==='RIDE_TAKEN','second visitor cannot claim an occupied seat');
  peer.room.send('vehicle-drive',{seq:500,throttle:1,steer:0,brake:false});
  driver.room.send('input',{...idleInput(),forward:1,jump:true,seq:1000});
  driver.room.send('vehicle-drive',{seq:1,throttle:1,steer:0,brake:false,x:12});
  await until(()=>driver.events.rejected.at(-1)?.code==='INVALID','drive packet refuses client coordinates');
  driver.room.send('place',{...STARTER_BLOCK,requestId:randomUUID()});
  await until(()=>driver.events.rejected.at(-1)?.code==='RIDING','seated player cannot place from the car');
  const rejectedBefore=driver.events.rejected.length;
  driver.room.send('auto-build',{action:'place',project:'main-hall'});
  await until(()=>driver.events.rejected.length>rejectedBefore,'assisted walking cannot take over while driving');
  assert.equal(driver.events.rejected.at(-1)?.code,'RIDING');
  await wait(250);
  assert.equal(parked.z,originalZ);assert.equal(parked.speed,0);
  // The unsuccessful driver walks away from the bumper, leaving the road clear.
  peer.room.send('travel',{station:'meditation-garden'});
  await until(()=>driver.room.state.players.get(peer.room.sessionId)!.x>20,'peer left garage');
  let controlsSeq=await driveFor(driver.room,850,1,.15,false);
  await until(()=>parked.z>originalZ+1&&parked.speed>1,'passenger van moves and steers on both clients');
  const occupied=peer.room.state.players.get(driver.room.sessionId)!,seat=vehicleSeat(parked);
  assert.equal(occupied.vehicleId,'van');
  assert(Math.hypot(occupied.x-seat.x,occupied.y-seat.y,occupied.z-seat.z)<.025);
  controlsSeq=await driveFor(driver.room,200,0,0,true,controlsSeq);
  await until(()=>parked.speed===0,'braking and expiration of the input lease stop the van');
  const parkedZ=parked.z;
  driver.room.send('vehicle-drive',{seq:controlsSeq-1,throttle:1,steer:1,brake:false});
  await wait(250);assert.equal(parked.z,parkedZ);

  await wait(2100);
  peer.room.send('travel',{station:'parking'});
  await until(()=>driver.room.state.players.get(peer.room.sessionId)!.z>90,'visitor returned to garage');
  if(peer===one)oneSeq=await approachVehicle(peer.room,'bike',oneSeq);
  else twoSeq=await approachVehicle(peer.room,'bike',twoSeq);
  peer.room.send('vehicle-board',{id:'bike'});
  await until(()=>driver.room.state.vehicles.get('bike')?.rider===peer.room.sessionId,'bicycle and van have independent riders');
  const bike=driver.room.state.vehicles.get('bike')!,bikeZ=bike.z;
  peer.room.send('vehicle-horn');
  await until(()=>horns.some(e=>e.bicycle),'bicycle bell rings for the rider');
  ok('Server sends a nearby van horn and bicycle bell, suppressing unseated and repeated requests');
  await driveFor(peer.room,850,1,0,false);
  await until(()=>bike.z>bikeZ+1&&bike.speed>0,'the other client sees the cyclist riding');
  const cyclist=driver.room.state.players.get(peer.room.sessionId)!,saddle=vehicleSeat(bike);
  assert.equal(cyclist.vehicleId,'bike');assert(Math.hypot(cyclist.x-saddle.x,cyclist.y-saddle.y,cyclist.z-saddle.z)<.025);
  ok('Car and bicycle movement, steering and seats replicate to peers; walking, forged packets and other drivers cannot move them');

  driver.room.send('vehicle-exit');
  await until(()=>!parked.rider&&!peer.room.state.players.get(driver.room.sessionId)!.vehicleId,'driver safely dismounted');
  const onFoot=peer.room.state.players.get(driver.room.sessionId)!;
  assert(!vehicleBlocksBody(parked,onFoot));assert(!collides(onFoot,siteWorld.base));
  driver.room.send('vehicle-board',{id:'van'});
  await until(()=>parked.rider===driver.room.sessionId,'parked vehicle can be boarded again');
  driver.room.send('travel',{station:'temple'});
  await until(()=>!parked.rider&&peer.room.state.players.get(driver.room.sessionId)!.z<40,'named travel releases the seat');
  await peer.room.leave();rooms.splice(rooms.indexOf(peer.room),1);
  await until(()=>!bike.rider&&bike.speed===0,'disconnect stops the bicycle and frees its seat');
  const riderToken=peer===one?driverGuest.token:cyclistGuest.token;
  const back=await join(riderToken,'hammer','parking');
  await until(()=>back.room.state.players.get(back.room.sessionId)?.vehicleId==='','new session starts on foot');
  assert.equal(back.events.snapshot!.revision,fleetRevision);assert.equal(back.events.snapshot!.score,0);
  assert.equal(driver.events.built.length,0);
  ok('Safe dismount, travel and disconnect return vehicles to the community; riding leaves durable construction and scores untouched');
  const bellPlayer=await join((await guest('Thỉnh chuông')).token),listener=await join((await guest('Nghe chuông')).token,'hammer','sanctuary');
  bellPlayer.room.send('ring',{instrument:'bell',x:8,y:5,z:-5});
  await until(()=>bellPlayer.events.rejected.at(-1)?.code==='INVALID','forged instrument position rejected');
  bellPlayer.room.send('ring');
  await wait(180);assert.equal(bellPlayer.events.rings.length,0);
  for(const map of [siteWorld.base,finishedMap]){
    assert(!collides(SANCTUARY_ARRIVAL,map));
    assert(collides({...SANCTUARY_ARRIVAL,y:SANCTUARY_ARRIVAL.y-.05},map));
  }
  bellPlayer.room.send('travel',{station:'sanctuary'});
  await until(()=>listener.room.state.players.get(bellPlayer.room.sessionId)?.z===SANCTUARY_ARRIVAL.z,'both visitors reach the worship mats safely');
  let bellSeq=await visitPoint(bellPlayer.room,.5,-2,false,0);
  bellSeq=await visitPoint(bellPlayer.room,7.5,-3.7,false,bellSeq);
  for(let i=0;i<5;i++)bellPlayer.room.send('ring');
  await until(()=>listener.events.rings.length===1&&bellPlayer.events.rings.length===1,'both nearby listeners hear one bell');
  const heard=listener.events.rings[0];
  assert.deepEqual(heard,{actorSession:bellPlayer.room.sessionId,instrument:'bell',...INSTRUMENTS.bell});
  assert.equal(back.events.rings.length,0);
  await visitPoint(bellPlayer.room,-4.4,-4.4,false,bellSeq);
  bellPlayer.room.send('ring');
  await until(()=>listener.events.rings.length===2,'nearby player hears the wooden fish');
  assert.deepEqual(listener.events.rings[1],{actorSession:bellPlayer.room.sessionId,instrument:'wooden-fish',...INSTRUMENTS['wooden-fish']});
  assert.equal(back.events.rings.length,0);assert.equal(bellPlayer.room.state.players.get(bellPlayer.room.sessionId)?.score,0);
  ok('Walking into the hall allows shared bell and wooden-fish strikes, limited by distance and cooldown with no points');
  const gardenA=await join((await guest('Khách sân chơi')).token,'hammer','play-garden');
  const gardenB=await join((await guest('Bạn cùng chơi')).token,'brush','play-garden');
  const gardenRevision=gardenA.events.snapshot!.revision;
  gardenA.room.send('play-board',{id:'slide-small'});
  await until(()=>gardenA.events.rejected.at(-1)?.code==='PLAY_NEAR','cannot slide from the ground');
  const reachSwing=async(room:Room<TempleState>)=>{
    const seq=await visitPoint(room,39.5,46,false,0);
    return visitPoint(room,34,42.3,false,seq);
  };
  const [seqA,seqB]=await Promise.all([reachSwing(gardenA.room),reachSwing(gardenB.room)]);
  gardenA.room.send('play-board',{id:'swing-west'});gardenB.room.send('play-board',{id:'swing-west'});
  await until(()=>!!gardenB.room.state.playRides.get('swing-west')?.rider,'one shared swing has one rider');
  const rider=gardenB.room.state.playRides.get('swing-west')!.rider===gardenA.room.sessionId?gardenA:gardenB;
  const viewer=rider===gardenA?gardenB:gardenA;
  const swing=viewer.room.state.playRides.get('swing-west')!;
  await until(()=>viewer.events.rejected.at(-1)?.code==='RIDE_TAKEN'&&swing.elapsed>.65,'swing occupancy and phase visible to peers');
  const swinging=viewer.room.state.players.get(rider.room.sessionId)!,seatOnArc=playRiderPose(swing.id,swing.elapsed)!;
  assert.equal(swinging.playRideId,'swing-west');assert(Math.abs(swinging.z-seatOnArc.z)<.025);
  assert(Math.abs(swinging.z-40.5)>.4,'ride has visibly moved away from the still seat');
  rider.room.send('place',{...STARTER_BLOCK,requestId:randomUUID()});
  await until(()=>rider.events.rejected.at(-1)?.code==='RIDING','playground rides use no build actions');
  rider.room.send('play-exit');
  await until(()=>!swing.rider&&!swinging.playRideId,'swing released at a safe position');
  assert(!collides(swinging,siteWorld.base));
  let visitorSeq=viewer===gardenA?seqA:seqB;
  visitorSeq=await visitPoint(viewer.room,37,42.3,false,visitorSeq);
  viewer.room.send('play-board',{id:'swing-east'});
  await until(()=>viewer.events.rejected.at(-1)?.code==='PLAY_BUILD','unfinished second swing stays locked');
  rider.room.send('travel',{station:'play-garden'});
  await until(()=>viewer.room.state.players.get(rider.room.sessionId)!.z>53,'back at the playground entrance');
  let riderSeq=rider===gardenA?seqA:seqB;
  for(const [x,z,jump] of [[49.4,54,0],[49.4,35.7,0],[45.5,35.7,0],[45.5,42.5,1]]){
    riderSeq=await visitPoint(rider.room,x,z,!!jump,riderSeq);
  }
  await settleOnSlideDeck(rider.room,riderSeq);
  rider.room.send('play-board',{id:'slide-main'});
  await until(()=>rider.events.rejected.at(-1)?.code==='PLAY_BUILD','unfinished double chute stays locked');
  riderSeq=await visitPoint(rider.room,45.05,42.55,false,riderSeq);
  await settleOnSlideDeck(rider.room,riderSeq);
  rider.room.send('play-board',{id:'slide-small'});
  const slide=viewer.room.state.playRides.get('slide-small')!;
  await until(()=>slide.rider===rider.room.sessionId&&slide.elapsed>.35,'peer sees the slide in motion');
  const high=swinging.y,topZ=swinging.z;
  await until(()=>swinging.y<high-.55&&swinging.z>topZ+.5,'rider descends down the slope');
  await until(()=>!slide.rider&&!swinging.playRideId&&swinging.z>48.6,'slide auto-releases at the grass');
  assert(!collides(swinging,siteWorld.base));assert(swinging.y>0.99&&swinging.y<1.10);
  const snapshotBefore=rider.events.snapshot;
  rider.room.send('ready',{});
  await until(()=>rider.events.snapshot!==snapshotBefore,'world after both playground activities');
  assert.equal(rider.events.snapshot!.revision,gardenRevision);assert.equal(rider.events.snapshot!.score,0);
  ok('Only nearby visitors board completed play equipment, peers see the moving swing and seated slide, and riders return safely without points');
  console.log(`\n${passed} integration checks passed against native PostgreSQL.`);
} finally {
  for(const r of rooms)try{await r.leave();}catch{}
  await stop();await db.stop();await rm(temp,{recursive:true,force:true});
}
