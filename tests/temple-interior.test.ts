import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import { TempleInterior } from '../client/render/temple-interior.js';
import { createWorld, parseKey } from '../shared/world.js';
import { HALL_BENCHES, MAIN_ALTAR, SUTRA_ALTAR, nearbyTempleInstrument, templeFurnitureOverlaps } from '../shared/temple-interior.js';
import { WorkshopWorld } from '../shared/workshop.js';

test('both museum sculptures ship as complete local glTF files with an upright, grounded mesh',()=>{
  for(const file of ['tuong-phat-thep-vang','tuong-phat-phap-duong']){
    const bytes=readFileSync(new URL(`../client/public/models/${file}.glb`,import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'glTF');
    assert.equal(bytes.readUInt32LE(4),2);
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    const end=20+bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,end));
    assert.equal(gltf.buffers.length,1);assert(!gltf.buffers[0].uri);
    assert.equal(bytes.toString('ascii',end+4,end+7),'BIN');
    assert(gltf.images.every((image:{bufferView?:number;uri?:string})=>Number.isInteger(image.bufferView)&&!image.uri));
    assert(!gltf.extensionsRequired?.length);
    const positions=gltf.meshes.flatMap((mesh:{primitives:{attributes:{POSITION:number}}[]})=>mesh.primitives.map(p=>gltf.accessors[p.attributes.POSITION]));
    assert(Math.abs(Math.min(...positions.map((p:{min:number[]})=>p.min[1])))<.001);
    assert(Math.abs(Math.max(...positions.map((p:{max:number[]})=>p.max[1]))-1)<.001);
  }
});

test('temple furnishings use shared solids and leave every placement and the central aisle available',()=>{
  const world=createWorld(),occupancy=new WorkshopWorld();
  for(const center of [MAIN_ALTAR,SUTRA_ALTAR,...HALL_BENCHES])assert(occupancy.collides(center));
  for(let z=-5.5;z<5;z+=.4)assert(!occupancy.collides({x:.5,y:5.001,z}));
  for(const k of world.blueprint.keys()){
    const {x,y,z}=parseKey(k);
    assert(!templeFurnitureOverlaps({x:x+.5,y:y+.002,z:z+.5},.498,.996),k);
  }
  assert.equal(nearbyTempleInstrument({x:7.8,y:5.001,z:-3.2}),'bell');
  assert.equal(nearbyTempleInstrument({x:-4.4,y:5.001,z:-4.5}),'wooden-fish');
  assert.equal(nearbyTempleInstrument({x:7.8,y:12,z:-5}),undefined);
  assert.equal(nearbyTempleInstrument({x:.5,y:5.001,z:-3}),undefined);
});

test('native sanctuary meshes fit the listening-room wall and stay batched across repeated instrument strikes',()=>{
  const room=new TempleInterior();
  const small=room.group.getObjectByName('Pháp đường')!;
  const bounds=new THREE.Box3().setFromObject(small);
  assert(bounds.min.z>=-40&&bounds.max.z<=-39);
  let count=0,triangles=0;
  room.group.traverse(node=>{if(node instanceof THREE.Mesh){count++;triangles+=node.geometry.attributes.position.count/3;}});
  assert(count<=10);assert(triangles>300&&triangles<90000);
  for(const id of ['bell','wooden-fish'] as const){room.strike(id);room.update(1/60);room.strike(id);room.update(1/30);}
  for(let i=0;i<200;i++)room.update(1/60);
  assert(room.group.children.every(node=>node.quaternion.angleTo(new THREE.Quaternion())<1e-7));
});
