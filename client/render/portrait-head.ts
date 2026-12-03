import * as THREE from 'three';
import { FACE_EXPRESSIONS } from './facial-expressions.js';

// Procedural fictional avatar. No photos, scans, landmarks or captured poses.
const skin=new THREE.MeshStandardMaterial({color:0xc98f69,roughness:.88});
const dark=new THREE.MeshStandardMaterial({color:0x302620,roughness:.9});
const mouthMat=new THREE.MeshStandardMaterial({color:0x743b35,roughness:.9});
for(const material of [skin,dark,mouthMat])material.userData.portraitShared=true;
function geometry(radius:number,sx:number,sy:number,sz:number,detail=24){
  const g=new THREE.SphereGeometry(radius,detail,Math.floor(detail/2));g.scale(sx,sy,sz);
  g.userData.portraitShared=true;return g;
}
const nearGeometry=geometry(1,.09,.12,.09),farGeometry=geometry(1,.09,.12,.09,12);
function addPoses(g:THREE.BufferGeometry){
  const base=g.getAttribute('position');
  g.morphAttributes.position=FACE_EXPRESSIONS.map(expression=>{
    const a=base.clone();a.name=expression;
    for(let i=0;i<a.count;i++){
      const x=base.getX(i),y=base.getY(i),z=base.getZ(i);
      const front=Math.max(0,-z/.09),lower=Math.max(0,-y/.12);
      const shift=expression==='laugh'?-.012:expression==='smile'?.003:expression==='sad'?-.003:0;
      a.setY(i,y+shift*front*lower);
      if(expression==='pain')a.setX(i,x*.98);
    }
    return a;
  });
}
addPoses(nearGeometry);addPoses(farGeometry);
const eyeGeo=geometry(1,.009,.011,.006,12),noseGeo=geometry(1,.012,.016,.013,12);
const mouthGeo=geometry(1,.023,.004,.004,12);
const lidsGeo=geometry(1,.01,.012,.007,12);
lidsGeo.morphAttributes.position=[lidsGeo.getAttribute('position').clone()];
export function createPortraitHead():THREE.Group{
  const head=new THREE.Group();head.name='portrait-head';
  const lod=new THREE.LOD();
  for(const [g,name,distance] of [[nearGeometry,'portrait-sculpt',0],[farGeometry,'portrait-distant',7]] as const){
    const mesh=new THREE.Mesh(g,skin);mesh.name=name;mesh.position.y=.105;mesh.castShadow=true;
    const mouth=new THREE.Mesh(mouthGeo,mouthMat);mouth.name='mouth-interior';mouth.position.set(0,-.044,-.086);mouth.visible=false;mesh.add(mouth);
    lod.addLevel(mesh,distance,.12);
  }
  head.add(lod);
  for(const side of [-1,1]){
    const eye=new THREE.Mesh(eyeGeo,dark);eye.position.set(side*.031,.122,-.083);head.add(eye);
  }
  const nose=new THREE.Mesh(noseGeo,skin);nose.position.set(0,.100,-.090);head.add(nose);
  const smile=new THREE.Mesh(mouthGeo,mouthMat);smile.position.set(0,.066,-.084);head.add(smile);
  const lids=new THREE.Mesh(lidsGeo,skin);lids.name='portrait-eyelids';lids.position.set(-.031,.122,-.084);lids.visible=false;head.add(lids);
  return head;
}
