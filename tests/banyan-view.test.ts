import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BANYAN_TREE, FALL_MS, GROUND_PATCH_LIMIT, LEAVES_PER_PATCH, PAN_CAPACITY, SWEEP_LIMIT } from '../shared/banyan.js';
import { BanyanLeafField, restingOrFalling } from '../client/render/banyan.js';
import { BroomKit } from '../client/render/banyan-tools.js';
import { AvatarWorkRig } from '../client/render/avatar-work.js';
import { FirstPersonHands } from '../client/render/player-view.js';
import { BuildMotion } from '../client/render/build-motion.js';
import { banyanLeafGeometry } from '../client/render/banyan-garden.js';

test('falling leaves flutter toward their authoritative landing point and remain still when sweepable',()=>{
  const leaf={id:'ficus',x:-16,z:58,seed:.231,bornAt:10000,carrier:''};
  const obj=new THREE.Object3D();
  restingOrFalling(obj,leaf,leaf.bornAt);
  assert.ok(obj.position.y>BANYAN_TREE.y+4);
  restingOrFalling(obj,leaf,leaf.bornAt+FALL_MS*.50);
  assert.ok(obj.position.y>BANYAN_TREE.y+2&&obj.position.y<BANYAN_TREE.y+4);
  restingOrFalling(obj,leaf,leaf.bornAt+FALL_MS);
  assert.deepEqual([obj.position.x,obj.position.z],[leaf.x,leaf.z]);
  assert.ok(obj.position.y>=1.02&&obj.position.y<1.06);
  const pose=obj.position.toArray();
  restingOrFalling(obj,leaf,leaf.bornAt+FALL_MS*25);
  assert.deepEqual(obj.position.toArray(),pose);
  const geometry=banyanLeafGeometry();
  assert.ok(geometry.getAttribute('color').count===geometry.getAttribute('position').count);
});

test('the broom sweeps towards the dustpan at ground level and replaces the builder’s hammer in both views',()=>{
  const rig=new AvatarWorkRig(new THREE.MeshStandardMaterial(),new THREE.MeshStandardMaterial());
  const hands=new FirstPersonHands(),feet=new THREE.Vector3(),build=new BuildMotion().update(0,false);
  hands.camera.aspect=9/16;hands.camera.updateProjectionMatrix();
  const tip=new THREE.Vector3(0,-1.13,-.046);
  let minX=Infinity,maxX=-Infinity,contact=false;
  for(let i=0;i<=80;i++){
    const work={pose:build,material:3,broom:{stroke:i/80,load:3}};
    rig.update(1/60,0,feet,0,0,work);
    hands.update(1/60,0,true,false,false,true,work,9/16);
    const point=rig.root.getObjectByName('choi-dot')!.localToWorld(tip.clone());
    minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);
    assert.ok(point.y>-.015,'bristles must stay above the paving');
    if(point.y<.06&&point.x<.11)contact=true;
    const screen=hands.scene.getObjectByName('choi-dot')!.localToWorld(tip.clone()).project(hands.camera);
    assert.ok(Math.abs(screen.x)<.99&&screen.y>-.96&&screen.y<0);
    assert.equal(rig.mallet.visible,false);assert.equal(hands.mallet.visible,false);
    assert.equal(rig.root.getObjectByName('ki-tre')!.visible,true);
  }
  assert.ok(contact&&maxX-minX>1);
  rig.update(.016,0,feet,0,0);hands.update(.016,0,true,false);
  assert.ok(rig.mallet.visible&&hands.mallet.visible);
  assert.equal(rig.root.getObjectByName('choi-dot')!.visible,false);
});

test('dense patches settle once, sweep every represented leaf, and animate an entire full pan',()=>{
  const field=new BanyanLeafField(),now=20000;
  const leaves=Array.from({length:GROUND_PATCH_LIMIT},(_,i)=>({
    id:String(i),x:-17,z:59,seed:(i*.618+.2)%1,bornAt:now-FALL_MS,carrier:'',count:LEAVES_PER_PATCH
  }));
  leaves[0].bornAt=now;
  field.sync(leaves,now);field.update(0);
  const mesh=(name:string)=>field.group.getObjectByName(name) as THREE.InstancedMesh;
  const ground=mesh('la-da');
  assert.equal(ground.count,(GROUND_PATCH_LIMIT-1)*LEAVES_PER_PATCH);
  assert.equal(mesh('la-da-dang-bay').count,LEAVES_PER_PATCH);
  const version=ground.instanceMatrix.version;
  field.sync(leaves,now+12);field.update(.016);
  assert.equal(ground.instanceMatrix.version,version,'idle frames must leave the carpet GPU buffer alone');
  field.update(FALL_MS/1000);
  assert.equal(ground.count,GROUND_PATCH_LIMIT*LEAVES_PER_PATCH);
  const p=new THREE.Vector3(-17,1,59),ids=leaves.slice(0,SWEEP_LIMIT/LEAVES_PER_PATCH).map(l=>l.id);
  field.work('sweep',ids,p,0,SWEEP_LIMIT);field.sync(leaves,now+FALL_MS+100);field.update(.015);
  assert.equal(mesh('la-da-dang-bay').count,SWEEP_LIMIT);
  assert.equal(ground.count,GROUND_PATCH_LIMIT*LEAVES_PER_PATCH-SWEEP_LIMIT);
  for(const l of leaves.slice(0,ids.length))l.carrier='a';
  field.sync(leaves,now+FALL_MS+160);field.update(1);
  assert.equal(mesh('la-da-dang-bay').count,0);
  const unseen=Array.from({length:PAN_CAPACITY/LEAVES_PER_PATCH},(_,i)=>'missing-'+i);
  field.work('empty',unseen,p,0,PAN_CAPACITY);field.update(.03);
  assert.equal(mesh('la-da-dang-bay').count,PAN_CAPACITY);
  field.update(1);assert.equal(mesh('la-da-dang-bay').count,0);
  const pose=new THREE.Object3D();restingOrFalling(pose,leaves[1],now,0);
  const first=pose.position.clone();restingOrFalling(pose,leaves[1],now,1);
  const delta=pose.position.distanceTo(first);
  assert.ok(delta>.01&&delta<1.21,'blades in the same patch occupy distinct nearby spots');
  const left=new THREE.Group(),kit=new BroomKit(new THREE.Group(),left);
  for(const load of [0,SWEEP_LIMIT,PAN_CAPACITY,0]){
    kit.show(true,load);assert.equal((left.getObjectByName('la-trong-ki') as THREE.InstancedMesh).count,load);
  }
});
