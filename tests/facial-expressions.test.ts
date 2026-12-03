import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPortraitHead} from '../client/render/portrait-head.js';
import {FACE_EXPRESSIONS,FacePerformance} from '../client/render/facial-expressions.js';

test('both portrait LODs share expression geometry but two players animate independently and return to neutral',()=>{
  const a=createPortraitHead(),b=createPortraitHead();
  const near=a.getObjectByName('portrait-sculpt') as THREE.Mesh;
  const far=a.getObjectByName('portrait-distant') as THREE.Mesh;
  const other=b.getObjectByName('portrait-sculpt') as THREE.Mesh;
  const lids=a.getObjectByName('portrait-eyelids') as THREE.Mesh;
  const lining=near.children[0] as THREE.Mesh;
  const performance=new FacePerformance(a,lids);
  for(const expression of FACE_EXPRESSIONS){
    performance.play(expression);
    for(let i=0;i<30;i++)performance.update(1/60,0);
    const index=near.morphTargetDictionary![expression],weight=near.morphTargetInfluences![index];
    assert.ok(weight>.99);assert.equal(far.morphTargetInfluences![index],weight);
    assert.equal(other.morphTargetInfluences![index],0);assert.ok(!lids.visible);
    if(expression==='laugh')assert.ok(lining.visible);
    if(expression==='pain')assert.ok(a.rotation.x<-.13);
    if(expression==='annoyed')assert.ok(a.rotation.x<-.055);
    assert.equal(b.rotation.x,0);
    performance.update(0,1);
    if(expression==='pain')assert.ok(lids.morphTargetInfluences![0]<.01);
    else assert.equal(lids.morphTargetInfluences![0],1);
    performance.update(3,0);
    assert.equal(performance.active,false);assert.ok(!lining.visible&&!lids.visible);
    assert.ok(near.morphTargetInfluences!.every(x=>x===0));assert.equal(a.rotation.x,0);
  }
});
