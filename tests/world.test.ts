import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, key, parseKey, raycast, SPAWN } from '../shared/world.js';
import { meshChunk, affectedChunks } from '../shared/mesher.js';
import { collides, idleInput, stepBody, validInput } from '../shared/physics.js';
import { placementError, validPlace } from '../server/world-service.js';
import { createHash, randomUUID } from 'node:crypto';
import { STARTER_BLOCK, PROJECTS, projectArrival, insideSutraHall, SUTRA_LISTENING_SPOT } from '../shared/architecture.js';
import { templateMapping } from '../server/template-migration.js';
const world=createWorld();
test('world is deterministic and all seed temple blocks belong to design',()=>{
  assert.deepEqual(createWorld().blueprint,world.blueprint);assert(world.blueprint.size>100);
  for(const [k,m] of world.fixed)assert.equal(world.design.get(k),m);
  assert.equal(world.blueprint.size+world.fixed.size,world.design.size);
  for(const k of world.blueprint.keys())assert(!world.base.has(k));
});
test('meshing removes internal faces including across chunk boundaries',()=>{
  const colors=():[number,number,number]=>[1,1,1];
  assert.equal(meshChunk('0,0,0',new Map([[key(0,0,0),1]]),colors).faces,6);
  assert.equal(meshChunk('0,0,0',new Map([[key(0,0,0),1],[key(1,0,0),1]]),colors).faces,10);
  const edge=new Map([[key(15,0,0),1],[key(16,0,0),1]]);
  assert.equal(meshChunk('0,0,0',edge,colors).faces,5);assert.equal(meshChunk('1,0,0',edge,colors).faces,5);
  assert(affectedChunks(16,3,3).has('0,0,0'));assert(affectedChunks(-1,3,3).has('0,0,0'));
  assert.equal(affectedChunks(3,3,3).size,1);
});
test('mesh triangle normals face outward',()=>{
  const g=meshChunk('0,0,0',new Map([[key(0,0,0),1]]),()=>[1,1,1]);
  for(let i=0;i<g.indices.length;i+=3){const pts=g.indices.slice(i,i+3).map(j=>g.positions.slice(j*3,j*3+3));const a=pts[1].map((v,j)=>v-pts[0][j]),b=pts[2].map((v,j)=>v-pts[0][j]);const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const normal=g.normals.slice(g.indices[i]*3,g.indices[i]*3+3);assert(cross.reduce((sum,v,j)=>sum+v*normal[j],0)>0);}
});
test('server physics stops at solids, supports jumping, and clamps diagonal speed',()=>{
  const map=new Map<string,number>();for(let x=-4;x<8;x++)for(let z=-8;z<8;z++)map.set(key(x,0,z),1);
  const p={x:0.5,y:1.001,z:4.5,vy:0,grounded:true};
  for(let y=1;y<5;y++)for(let x=-4;x<8;x++)map.set(key(x,y,0),1);
  for(let i=0;i<120;i++)stepBody(p,{...idleInput(),forward:1},map,1/30);
  assert(p.z>=1.28);assert(!collides(p,map));const before=p.y;
  stepBody(p,{...idleInput(),jump:true},map,1/30);assert(p.y>before);
  const straight={x:.5,y:1.001,z:6.5,vy:0,grounded:true},diagonal={...straight};
  for(let i=0;i<8;i++){stepBody(straight,{...idleInput(),forward:1},map,1/30);stepBody(diagonal,{...idleInput(),forward:1,strafe:1},map,1/30);}
  assert(Math.abs(Math.hypot(diagonal.x-.5,diagonal.z-6.5)-(6.5-straight.z))<.001);
  assert(!validInput({...idleInput(),forward:100}));assert(!validInput({...idleInput(),yaw:NaN}));
});
test('raycast handles zero direction components and occlusion',()=>{
  const hit=raycast({x:.5,y:2.5,z:12},{x:0,y:0,z:-1},8,(x,y,z)=>x===0&&y===2&&z===7);
  assert(hit);assert.equal(hit.z,7);assert.equal(hit.distance,4);
  assert.equal(raycast(SPAWN,{x:0,y:0,z:0},8,()=>false),null);
});
test('placement validation rejects forged fields, far targets, unsupported blocks and players',()=>{
  const request={requestId:randomUUID(),...STARTER_BLOCK};
  assert(validPlace(request));assert(!validPlace({...request,score:100}));assert(!validPlace({...request,x:0.1}));
  const p={x:8.5,y:1.01,z:29.5};
  assert.equal(placementError(request,p,world,world.base,[p]),null);
  assert.equal(placementError(request,SPAWN,world,world.base,[]),'REACH');
  assert.equal(placementError({...STARTER_BLOCK,y:3},p,world,world.base,[]),'SUPPORT');
  assert.equal(placementError(request,p,world,world.base,[{x:8.5,y:1,z:24.5}]),'PLAYER');
  const map=new Map(world.base);map.set(key(8,2,27),3);
  assert.equal(placementError(request,p,world,map,[]),'BLOCKED');
});
test('every blueprint block can connect to the seeded structure',()=>{
  const pending=new Set(world.blueprint.keys()),connected=new Set(world.base.keys());
  for(let iteration=0;iteration<100&&pending.size;iteration++){
    let added=0;for(const k of pending){const {x,y,z}=parseKey(k);if([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].some(([a,b,c])=>connected.has(key(x+a,y+b,z+c)))){pending.delete(k);connected.add(k);added++;}}if(!added)break;
  }
  assert.equal(pending.size,0,'No isolated unreachable blueprint islands');
});

test('all projects own distinct blueprint cells and migration keeps all legacy slots',()=>{
  for(const p of PROJECTS){assert([...world.owners].some(([k,id])=>id===p.id&&world.blueprint.has(k)),p.name);}
  const mapping=templateMapping();assert.equal(mapping.length,416);assert.equal(new Set(mapping.map(m=>key(m.nx,m.ny,m.nz))).size,416);
  for(const m of mapping)assert.equal(world.blueprint.get(key(m.nx,m.ny,m.nz)),m.material);
});

test('the campus extension preserves the original v2 placement coordinates and v1 migration order',()=>{
  const original=new Set(['main-hall','bell-tower','lotus-pavilion','entrance']);
  const hash=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const oldBlueprint=[...world.blueprint].filter(([k])=>original.has(world.owners.get(k)!));
  assert.equal(oldBlueprint.length,877);
  assert.equal(hash(oldBlueprint),'1cc52bce275fc52458845d97d9b2b6ec7ec8435bc8414a8941684035acda90a3');
  assert.equal(hash(templateMapping()),'cb185e7d4292e66939c91383902dc43dcabcf90c360fe2ac490cf7998daf126e');
});

test('every visit point is supported and clear both before and after building; the listening room has a walkable aisle',()=>{
  const completed=new Map([...world.base,...world.blueprint]);
  for(const map of [world.base,completed]) {
    for(const project of PROJECTS){
      const p=projectArrival(project.id);
      assert(!collides(p,map),project.id+' arrival');
      assert(map.has(key(Math.floor(p.x),Math.floor(p.y-.01),Math.floor(p.z))),project.id+' floor');
    }
    const arrival=projectArrival('sutra-hall');
    assert(insideSutraHall(arrival));
    for(let z=arrival.z;z>=SUTRA_LISTENING_SPOT.z;z-=.2)assert(!collides({...arrival,z},map));
    assert(!insideSutraHall({...arrival,y:10}));
    assert(!insideSutraHall({...arrival,z:-22}));
  }
});

test('players can climb every work stair to the upper roof platform',()=>{
  for(const [x,z,height] of [[24.5,21,30],[-49.5,17,30],[49.5,31,18],[22.5,66,14]]){
    const body={x,y:1.001,z,vy:0,grounded:true};
    for(let tick=0;tick<2000&&body.y<height+1;tick++)stepBody(body,{...idleInput(),forward:1,jump:true},world.base,1/30);
    assert(body.y>=height+1,`Work stair at ${x},${z} reaches height ${height+1}`);
  }
});
