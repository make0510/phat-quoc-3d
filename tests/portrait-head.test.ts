import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createPortraitHead } from '../client/render/portrait-head.js';

test('the public avatar is procedural and shares GPU resources without photo textures',()=>{
  const first=createPortraitHead(),second=createPortraitHead();
  const a=first.getObjectByName('portrait-sculpt') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  const b=second.getObjectByName('portrait-sculpt') as typeof a;
  assert.equal(a.geometry,b.geometry);assert.equal(a.material,b.material);assert.equal(a.material.map,null);
  assert.equal(a.material.userData.portraitShared,true);
  const size=new THREE.Box3().setFromBufferAttribute(a.geometry.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3());
  assert.ok(size.x>.15&&size.x<.25&&size.y>.20&&size.y<.30);
  for(const path of ['client/render/data/portrait-surface.json','client/render/data/face-captures.json','client/public/models/portrait-an-lac.jpg','client/public/models/expression-faces.webp'])assert.equal(fs.existsSync(path),false,path);
});

test('each viewer sees the 3D face across a complete orbit while the pose, tool and other viewer stay independent',async()=>{
  const {AvatarWorkRig,PORTRAIT_SCALE}=await import('../client/render/avatar-work.js');
  const {BuilderAction}=await import('../client/construction.js');
  const rig=new AvatarWorkRig(new THREE.MeshStandardMaterial(),new THREE.MeshStandardMaterial());
  const body=new THREE.Group();body.add(rig.root);body.position.set(3,1,-8);body.rotation.y=1.15;
  rig.update(.016,.6,body.position,1.15,.27,new BuilderAction().update(.1,true));
  const shoulder=rig.root.getObjectByName('right-palm')!;
  const camera=new THREE.PerspectiveCamera(),eye=new THREE.Vector3(),grip=new THREE.Vector3();
  rig.head.getWorldPosition(eye);shoulder.getWorldPosition(grip);
  const initial=body.quaternion.clone();
  for(const elevation of [-.15,.05,.77,1.48])for(let i=0;i<24;i++){
    const angle=i*Math.PI/12;
    camera.position.copy(eye).add(new THREE.Vector3(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)).multiplyScalar(4));
    rig.faceCamera(camera);
    const forward=new THREE.Vector3(0,0,-1).applyQuaternion(rig.head.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(forward.dot(camera.position.clone().sub(eye).normalize())>.998);
    assert.ok(shoulder.getWorldPosition(new THREE.Vector3()).distanceTo(grip)<1e-8);
    assert.ok(body.quaternion.equals(initial));
  }
  assert.equal(rig.head.scale.x,PORTRAIT_SCALE);assert(PORTRAIT_SCALE>1.25);
  assert.equal(rig.head.scale.x,rig.head.scale.y);
  const lod=rig.head.getObjectByName('portrait-distant') as THREE.Mesh;
  assert((lod.geometry.index?.count??Infinity)/3<3500);
});
