import * as THREE from 'three';
import type { GameArea } from '../../shared/areas.js';
import { AREA_GATE, AREA_SIGN } from '../../shared/area-gate.js';

function plaque(area:GameArea){
  const canvas=document.createElement('canvas');canvas.width=960;canvas.height=280;
  const c=canvas.getContext('2d')!;
  const gradient=c.createLinearGradient(0,0,960,280);gradient.addColorStop(0,'#26483b');gradient.addColorStop(1,'#18332c');
  c.fillStyle=gradient;c.fillRect(0,0,960,280);
  c.strokeStyle='#d7ba78';c.lineWidth=5;c.strokeRect(13,13,934,254);
  c.strokeStyle='#907949';c.lineWidth=2;c.strokeRect(24,24,912,232);
  // A brick bond for the works and a lotus for the public grounds also distinguish the two directions by shape.
  c.save();c.translate(124,140);c.lineWidth=5;c.lineJoin='round';c.lineCap='round';c.strokeStyle='#ebd7a2';
  if(area==='visit'){
    for(const [x,y,w] of [[-43,-27,38],[3,-27,38],[-43,4,18],[-18,4,38],[27,4,14]])c.strokeRect(x,y,w,23);
  }else{
    c.beginPath();c.moveTo(0,29);c.bezierCurveTo(-28,14,-28,-9,0,-39);c.bezierCurveTo(28,-9,28,14,0,29);
    c.moveTo(-4,29);c.bezierCurveTo(-33,30,-48,10,-49,-12);c.bezierCurveTo(-29,-9,-19,-3,-13,4);
    c.moveTo(4,29);c.bezierCurveTo(33,30,48,10,49,-12);c.bezierCurveTo(29,-9,19,-3,13,4);c.stroke();
  }
  c.restore();c.beginPath();c.moveTo(202,70);c.lineTo(202,210);c.stroke();
  c.fillStyle='#fff1cd';c.textAlign='center';c.textBaseline='middle';c.font='bold 85px Georgia, serif';
  c.fillText(area==='visit'?'Công Trình':'Tham Quan',571,144,678);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

/** A solid stone courtyard marker, readable from both approaches. The inlay is flush with the paving. */
export class AreaSign {
  readonly group=new THREE.Group();
  private faces={visit:plaque('visit'),build:plaque('build')};
  private inscription=new THREE.MeshBasicMaterial({map:this.faces.visit,color:'#fff8e7',toneMapped:false});

  constructor(){
    this.group.position.set(AREA_SIGN.x,AREA_SIGN.y,AREA_SIGN.z);
    const unit=new THREE.BoxGeometry(1,1,1);
    const stone=new THREE.MeshStandardMaterial({color:'#bcb6a1',roughness:.94});
    const pale=new THREE.MeshStandardMaterial({color:'#d4cab1',roughness:.9});
    const bronze=new THREE.MeshStandardMaterial({color:'#8c733e',roughness:.62,metalness:.26});
    const box=(x:number,y:number,z:number,w:number,h:number,d:number,material:THREE.Material)=>{
      const mesh=new THREE.Mesh(unit,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;this.group.add(mesh);return mesh;
    };
    box(0,.19,0,3,.38,.99,stone);
    box(0,.43,0,2.86,.13,.9,pale);
    box(0,1.14,0,2.78,1.31,.71,stone);
    box(0,1.84,0,2.95,.12,.90,pale);
    box(0,1.94,0,2.77,.09,.76,bronze);
    const face=new THREE.PlaneGeometry(2.61,.77);
    for(const side of [-1,1]){
      const plate=new THREE.Mesh(face,this.inscription);plate.position.set(0,1.19,side*.36);plate.rotation.y=side===1?0:Math.PI;this.group.add(plate);
    }
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d')!;
    c.strokeStyle='#9c8561';c.lineWidth=2;c.strokeRect(4,4,248,248);c.strokeRect(12,12,232,232);
    for(const r of [24,29]){c.beginPath();c.arc(128,128,r,0,Math.PI*2);c.stroke();}
    c.lineWidth=3;
    for(let i=0;i<4;i++){
      c.save();c.translate(128,128);c.rotate(i*Math.PI/2);c.beginPath();c.moveTo(-8,-9);c.quadraticCurveTo(-9,-21,0,-28);c.quadraticCurveTo(9,-21,8,-9);c.stroke();c.restore();
    }
    const inlay=new THREE.CanvasTexture(canvas);inlay.colorSpace=THREE.SRGBColorSpace;inlay.anisotropy=4;
    const threshold=new THREE.Mesh(new THREE.PlaneGeometry(2.93,2.93),new THREE.MeshBasicMaterial({map:inlay,transparent:true,depthWrite:false}));
    threshold.rotation.x=-Math.PI/2;threshold.position.set(AREA_GATE.x-AREA_SIGN.x,.012,AREA_GATE.z-AREA_SIGN.z);this.group.add(threshold);
  }
  setArea(area:GameArea){this.inscription.map=this.faces[area];}
}
