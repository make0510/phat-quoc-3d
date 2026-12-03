import * as THREE from 'three';
import hand from './data/hand.json';

export function measuredPositions(encoded:string){
  const bytes=atob(encoded);
  const values=new Float32Array(bytes.length/2);
  for(let i=0;i<values.length;i++){
    const raw=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8);
    values[i]=(raw<<16>>16)/100000;
  }
  return values;
}

const shared=new Map<number,THREE.BufferGeometry>();
export function handShape(side:number){
  const existing=shared.get(side);
  if(existing)return existing;
  const open=measuredPositions(hand.open),closed=measuredPositions(hand.grip);
  for(let i=0;i<open.length;i+=3){open[i]*=side;closed[i]*=side;}
  const bytes=atob(hand.tri),indices=new Uint16Array(bytes.length/2);
  for(let i=0;i<indices.length;i++)indices[i]=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8);
  if(side<0)for(let i=0;i<indices.length;i+=3)[indices[i],indices[i+1]]=[indices[i+1],indices[i]];
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(open,3));
  geometry.setIndex(new THREE.BufferAttribute(indices,1));geometry.computeVertexNormals();
  const flexed=new THREE.BufferGeometry();flexed.setIndex(geometry.index);
  flexed.setAttribute('position',new THREE.BufferAttribute(closed,3));flexed.computeVertexNormals();
  geometry.morphAttributes.position=[flexed.getAttribute('position')];
  geometry.morphAttributes.normal=[flexed.getAttribute('normal')];
  geometry.userData.portraitShared=true;
  shared.set(side,geometry);
  return geometry;
}
