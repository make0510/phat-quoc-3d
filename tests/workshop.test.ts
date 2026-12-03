import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createWorld, key, neighbors } from '../shared/world.js';
import { PIECES, rotatedCells, pieceSize, pieceCells, validPiece, WorkshopWorld, fineRay, attachPiece, UNIT, type Piece } from '../shared/workshop.js';
import { collides, stepBody, idleInput } from '../shared/physics.js';
const world=createWorld(),position={x:-43.5,y:1.001,z:44.5};
const request={requestId:randomUUID(),piece:'brick',rotation:0,x:-172,y:4,z:160};
test('12 fine-grid pieces have unique connected cells and four lossless rotations',()=>{
  assert.equal(PIECES.length,12);assert.equal(UNIT,.25);
  for(const p of PIECES){
    for(let r=0;r<4;r++){
      const cells=rotatedCells(p.id,r),keys=new Set(cells.map(c=>key(c.x,c.y,c.z)));assert.equal(keys.size,cells.length);assert(cells.every(c=>c.x>=0&&c.y>=0&&c.z>=0));
      const queue=[cells[0]],seen=new Set([key(cells[0].x,cells[0].y,cells[0].z)]);
      for(const c of queue)for(const [x,y,z] of neighbors){const k=key(c.x+x,c.y+y,c.z+z);if(keys.has(k)&&!seen.has(k)){seen.add(k);queue.push({x:c.x+x,y:c.y+y,z:c.z+z});}}
      assert.equal(seen.size,cells.length,p.id);
    }
    assert.deepEqual(rotatedCells(p.id,4),rotatedCells(p.id,0));
    assert.equal(pieceSize(p.id,1).x,pieceSize(p.id,0).z);
  }
});
test('workshop rejects forged shape/rotation/score and enforces exact quarter-cell coordinates',()=>{
  assert(validPiece(request));assert(!validPiece({...request,score:100}));assert(!validPiece({...request,piece:'arbitrary-model'}));assert(!validPiece({...request,rotation:4}));assert(!validPiece({...request,x:-172.5}));assert(!validPiece({...request,material:8}));
});
test('fine-grid placement checks zone, support, overlap, reach, line of sight and players',()=>{
  const w=new WorkshopWorld();assert.equal(w.placementError(request,position,world.base,[]),null);
  assert.equal(w.placementError({...request,x:0},position,world.base,[]),'ZONE');
  assert.equal(w.placementError({...request,y:12},position,world.base,[]),'SUPPORT');
  assert.equal(w.placementError(request,{...position,z:54},world.base,[]),'REACH');
  assert.equal(w.placementError(request,position,world.base,[{x:-42.8,y:1,z:40.1}]),'PLAYER');
  const blocked=new Map(world.base);blocked.set(key(-44,2,43),3);assert.equal(w.placementError(request,position,blocked,[]),'BLOCKED');
  const p:Piece={...request,id:randomUUID(),playerId:randomUUID()};w.add(p);
  assert.equal(w.placementError({...request,rotation:1,x:request.x+1},position,world.base,[]),'OCCUPIED');
  assert.equal(w.placementError({...request,y:5},position,world.base,[]),null);
  assert.equal(w.removalError(p,position,world.base),null);assert.equal(w.removalError(p,{...position,z:55},world.base),'REACH');
  w.remove(p.id);assert.equal(w.cells.size,0);assert.equal(w.voxels.size,0);
});
test('fine DDA reports the hit face and places rotated pieces outside that face',()=>{
  const hit=fineRay({x:-43,y:3,z:40},{x:0,y:-1,z:0},5,(_x,y)=>y===3)!;
  assert(hit);assert.deepEqual(hit.normal,{x:0,y:1,z:0});assert.equal(attachPiece(hit,'stairs',1).y,4);
  const side={x:-172,y:4,z:160,distance:1,normal:{x:-1,y:0,z:0}};
  assert.equal(attachPiece(side,'brick',0).x,-174);assert.equal(attachPiece(side,'brick',1).x,-173);
  assert.equal(fineRay(position,{x:0,y:0,z:0},5,()=>false),null);
});
test('server and client physics collide with small pieces at their actual fine-grid bounds',()=>{
  const w=new WorkshopWorld();const p:Piece={...request,id:randomUUID(),playerId:randomUUID(),piece:'panel'};w.add(p);
  assert(collides({x:-42.5,y:1.001,z:40.1},world.base,b=>w.collides(b)));
  assert(!collides({x:-42.5,y:1.001,z:41},world.base,b=>w.collides(b)));
  const body={x:-42.5,y:1.001,z:42,vy:0,grounded:true};for(let i=0;i<90;i++)stepBody(body,{...idleInput(),forward:1},world.base,1/30,b=>w.collides(b));assert(body.z>=40.5);
  assert.equal(w.voxels.size,pieceCells(p).length);
});
