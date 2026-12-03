import assert from 'node:assert/strict';
import test from 'node:test';
import { SceneBlocks } from '../client/render/scene-blocks.js';
import { visitorWorld } from '../shared/areas.js';
import { STARTER_BLOCK } from '../shared/architecture.js';
import { PLAY_RIDES, playRideBuilt } from '../shared/play-rides.js';
import { createWorld, key, parseKey, Material } from '../shared/world.js';
import { chunkKey, meshChunk } from '../shared/mesher.js';

const world=createWorld();
const site=key(STARTER_BLOCK.x,STARTER_BLOCK.y,STARTER_BLOCK.z);
const brick={...STARTER_BLOCK,material:world.blueprint.get(site)!};

test('switching areas reuses physical cells and keeps server construction independent of a finished visit',()=>{
  const blocks=new SceneBlocks(world),cells=blocks.voxels,ghosts=blocks.ghosts;
  const untouched=blocks.projectProgress('main-hall'),completed=visitorWorld(world);
  assert.equal(blocks.area,'visit');
  assert.equal(ghosts.size,0);
  assert.deepEqual(cells,completed);
  assert(![...cells.values()].includes(Material.Scaffold));
  assert(PLAY_RIDES.every(ride=>playRideBuilt(ride,cells)));
  assert(untouched.built<untouched.total);

  assert.deepEqual(blocks.reset([brick]),[]);
  assert.deepEqual(blocks.setBlock(brick,false),[]);
  assert.equal(blocks.projectProgress('main-hall').built,untouched.built+1);
  blocks.setArea('build');
  assert.equal(blocks.voxels,cells);assert.equal(blocks.ghosts,ghosts);
  assert.deepEqual(cells,new Map([...world.base,[site,brick.material]]));
  assert.deepEqual(ghosts,new Map([...world.blueprint].filter(([k])=>k!==site)));
  assert.deepEqual(blocks.setArea('build'),[]);

  blocks.setArea('visit');
  assert.deepEqual(blocks.setBlock(brick,true),[]);
  assert.deepEqual(cells,completed);
  assert.deepEqual(blocks.projectProgress('main-hall'),untouched);
  blocks.setArea('build');
  assert.deepEqual(cells,world.base);
  assert.deepEqual(ghosts,world.blueprint);
  assert.deepEqual(blocks.setBlock(brick,true),[]);
});

test('reconnects and positive/negative mesh changes use authoritative construction in either area',()=>{
  const blocks=new SceneBlocks(world);
  const roof=[...world.blueprint].find(([k])=>world.roofCells.has(k))!;
  const applied={...parseKey(roof[0]),material:roof[1]};
  const section=chunkKey(brick.x,brick.y,brick.z);
  const brickFaces=()=>meshChunk(section,blocks.voxels,()=>[1,1,1],blocks.voxels,k=>k===site).faces;
  const completeFaces=brickFaces();
  assert(completeFaces>0);
  blocks.reset([applied]);blocks.setArea('build');
  assert.equal(brickFaces(),0);
  assert.deepEqual(blocks.setBlock(brick,false),[site]);
  assert(brickFaces()>0);
  assert.deepEqual(blocks.reset([applied]),[site]);
  assert.equal(brickFaces(),0);
  blocks.setArea('visit');
  assert.equal(brickFaces(),completeFaces);
  blocks.reset([]);blocks.setArea('build');
  assert(!blocks.voxels.has(roof[0]));
  assert.equal(blocks.ghosts.get(roof[0]),roof[1]);
  blocks.setArea('visit');
  assert.equal(blocks.voxels.get(roof[0]),roof[1]);
  assert.equal(blocks.ghosts.size,0);
});
