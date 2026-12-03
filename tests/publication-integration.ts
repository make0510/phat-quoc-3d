import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { Client, type Room } from 'colyseus.js';
import { localDatabase } from '../scripts/database.js';
import { startServer } from '../server/app.js';
import { Repository } from '../server/repository.js';
import { WorldService } from '../server/world-service.js';
import { createWorld, parseKey, key } from '../shared/world.js';
import { ORIGINAL_CAMPUS, type Publication } from '../shared/publication.js';
import type { Snapshot } from '../shared/protocol.js';
import { visitorWorld } from '../shared/areas.js';

const temp=await mkdtemp('/tmp/phatquoc-publication-');
const db=await localDatabase(temp,55468);
const port=2569,base='http://127.0.0.1:'+port,admin=randomUUID();
const rooms:Room[]=[];
let server:Awaited<ReturnType<typeof startServer>>|undefined;
const project='reading-porch';
async function observe(roomId:string,token:string,station?:string){
  const room=await new Client(base).joinById(roomId,{token,station});rooms.push(room);
  const events:Publication[]=[];
  room.onMessage('project-published',(entry:Publication)=>events.push(entry));
  room.onMessage('*',()=>{});
  const snapshot=await new Promise<Snapshot>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('No room snapshot')),4000);
    room.onMessage('snapshot',(s:Snapshot)=>{clearTimeout(timer);resolve(s);});room.send('ready',{});
  });
  return {room,snapshot,events};
}
const approve=(token:string=admin)=>fetch(base+'/api/admin/projects/approve',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({project})});
const list=async()=>await fetch(base+'/api/admin/projects',{headers:{Authorization:'Bearer '+admin}}).then(r=>r.json()) as {id:string;status:string;built:number;total:number}[];
try{
  // Initialize an isolated save with all but the last brick. The final brick goes through
  // the normal placement transaction, including range, visibility, collision and support.
  const repo=new Repository(db.url),world=createWorld();
  const missing=[...world.blueprint].filter(([k])=>world.owners.get(k)===project);
  const finalCell=key(-15,1,33);
  assert(missing.some(([k])=>k===finalCell));
  await repo.init();
  const builder=await repo.guest('Người xây');
  try{
    for(const [k,material] of missing)if(k!==finalCell)
      await repo.place(builder.id,{requestId:randomUUID(),...parseKey(k)},material);
  }finally{await repo.close();}
  server=await startServer({databaseUrl:db.url,port,adminToken:admin});
  const visitor=await observe(server.visitorRoomId,builder.token);
  const worker=await observe(server.roomId,builder.token);
  assert.deepEqual(visitor.snapshot.publications,[]);
  await assert.rejects(()=>new Client(base).joinById(server!.visitorRoomId,{station:project,token:builder.token}));
  const states=await list();
  assert.equal(states.filter(s=>s.status==='open').length,ORIGINAL_CAMPUS.size);
  assert.equal(states.find(s=>s.id===project)?.status,'building');
  assert.equal((await approve('expired')).status,403);
  const incomplete=await approve();assert.equal(incomplete.status,409);assert.equal((await incomplete.json()).error,'INCOMPLETE');
  const brick=await server.service.place(builder,{requestId:randomUUID(),...parseKey(finalCell)},()=>({x:-14.5,y:1,z:36.5}),()=>[]);
  assert.equal((await list()).find(s=>s.id===project)?.status,'awaiting-approval');
  assert.deepEqual(await fetch(base+'/api/publications').then(r=>r.json()),[]);
  const results=await Promise.all([approve(),approve()]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const deadline=Date.now()+3000;
  while((!visitor.events.length||!worker.events.length)&&Date.now()<deadline)await new Promise(r=>setTimeout(r,15));
  assert.equal(visitor.events.length,1);assert.deepEqual(worker.events,visitor.events);
  const [release]=visitor.events;assert.equal(release.project,project);
  assert.equal(release.blocks.length,states.find(s=>s.id===project)!.total);
  const late=await observe(server.visitorRoomId,builder.token,project);assert.deepEqual(late.snapshot.publications,[release]);
  await server.service.undo(brick.placementId,'Kiểm tra bản công bố độc lập');
  assert(!server.service.voxels.has(finalCell));
  assert(visitorWorld(world,[release]).has(finalCell));
  for(const room of rooms.splice(0))await room.leave();
  await server.close();server=undefined;
  const next=new Repository(db.url);
  try{
    await next.init();const service=new WorldService(next);await service.init();
    assert.deepEqual(service.publications.releases.get(project),release);
    assert(!service.voxels.has(finalCell));assert(visitorWorld(world,service.publications.releases.values()).has(finalCell));
  }finally{await next.close();}
  console.log('Passed PostgreSQL approval, concurrent review, both rooms, late arrival, rollback isolation and persisted reopening.');
}finally{
  for(const room of rooms)await room.leave().catch(()=>{});if(server)await server.close();
  await db.stop();await rm(temp,{force:true,recursive:true});
}
