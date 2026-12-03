import * as THREE from 'three';
import { PROJECTS } from '../../shared/architecture.js';
import { WORKSHOP, WORKSHOP_VIEW } from '../../shared/workshop.js';
import { campusDetails } from './campus.js';
import { scenicRoadDistance } from '../../shared/campus.js';
const random=(a:number,b:number)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);};
const smooth=(t:number)=>t*t*(3-2*t);
function noise(x:number,z:number) {
  const ix=Math.floor(x),iz=Math.floor(z),fx=smooth(x-ix),fz=smooth(z-iz);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(random(ix,iz),random(ix+1,iz),fx),THREE.MathUtils.lerp(random(ix,iz+1),random(ix+1,iz+1),fx),fz);
}
function mountainHeight(x:number,z:number) {
  const peaks=[[-85,-132,68,44,43],[-23,-159,91,40,45],[40,-146,70,37,43],[108,-132,82,49,46],[-145,-98,55,45,49]];
  let h=0;
  for(const [cx,cz,height,wx,wz] of peaks)h=Math.max(h,height*Math.exp(-Math.pow(((x-cx)/wx)**2+((z-cz)/wz)**2,1.4)));
  const ridge=(noise(x*.1,z*.1)-.5)*4+(noise(x*.27,z*.27)-.5)*1.3;
  return Math.max(0,Math.floor((h+ridge)*.65)/.65)*THREE.MathUtils.smoothstep(-z,65,83);
}
export class Landscape {
  group=new THREE.Group();clouds=new THREE.Group();private water:THREE.Mesh;
  readonly workshopSign:THREE.Mesh;
  constructor() {
    const sky=new THREE.Mesh(new THREE.SphereGeometry(380,32,18),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
      uniforms:{top:{value:new THREE.Color('#70b4e0')},bottom:{value:new THREE.Color('#c2dfeb')}},
      vertexShader:'varying vec3 vPosition; void main(){vPosition=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform vec3 top; uniform vec3 bottom; varying vec3 vPosition; void main(){float h=clamp(normalize(vPosition).y*.9+.08,0.,1.);gl_FragColor=vec4(mix(bottom,top,pow(h,.55)),1.);\n#include <colorspace_fragment>\n}',
    }));sky.renderOrder=-10;this.group.add(sky);
    const hills=new THREE.PlaneGeometry(390,220,195,110);hills.rotateX(-Math.PI/2);hills.translate(0,0,-151);
    const p=hills.attributes.position;const colors:number[]=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),h=mountainHeight(x,z);p.setY(i,h+.5);
      const slope=Math.abs(mountainHeight(x+2,z)-h)+Math.abs(mountainHeight(x,z+2)-h);
      const rock=slope>7.2||(h>20&&noise(x*.14,z*.18)>.78);
      const c=new THREE.Color(rock?'#92968a':'#3e6e39');c.multiplyScalar(.78+noise(x*.4,z*.4)*.37);colors.push(c.r,c.g,c.b);
    }
    hills.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));hills.computeVertexNormals();
    const hillMesh=new THREE.Mesh(hills,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true}));hillMesh.receiveShadow=true;this.group.add(hillMesh);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshStandardMaterial({color:'#759252',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=.65;this.group.add(ground);
    // Tree silhouettes are instanced in three geometry batches, including distant woodland.
    const trees:{x:number;y:number;z:number;scale:number}[]=[];
    for(let i=0;i<1800;i++){
      const x=(random(i,1)-.5)*310,z=-190+random(i,2)*255;
      if(x>WORKSHOP.minX-5&&x<WORKSHOP.maxX+5&&z>WORKSHOP.minZ-4&&z<WORKSHOP.maxZ+9)continue;
      if(z>60&&Math.abs(x)<64)continue;
      if(scenicRoadDistance(x,z)<7 || (Math.abs(x)>51&&Math.abs(x)<63&&((z>=1&&z<=14)||(z>=-31&&z<=-18))))continue;
      // Keep the community buildings, the pond and their pedestrian approaches clear.
      if((z>=-57&&z<=-22&&x>=-48&&x<=54)||(x>=28&&x<=53&&z>=33&&z<=56)
        ||(x>=48&&x<=55&&z>=-26&&z<=50))continue;
      // Keep the designed overview sightlines open; trees still surround the grounds.
      if([...PROJECTS,{center:{x:-43,z:33},view:WORKSHOP_VIEW}].some(p=>{
        const dx=p.view.x-p.center.x,dz=p.view.z-p.center.z;
        const t=Math.max(0,Math.min(1,((x-p.center.x)*dx+(z-p.center.z)*dz)/(dx*dx+dz*dz)));
        return Math.hypot(x-p.center.x-t*dx,z-p.center.z-t*dz)<7;
      }))continue;
      const near=z>-66&&Math.abs(x)<67;
      if(near){if(Math.abs(x)<30||((x+37)**2+(z+11)**2<180)||((x-37)**2+(z-12)**2<240))continue;}
      if(!near&&z>-65&&Math.abs(x)<74)continue;
      const y=z<-65?mountainHeight(x,z)+1:1;
      if(y>96)continue;
      trees.push({x,y,z,scale:near?2.4+random(i,3)*2.2:2+random(i,3)*2.8});
    }
    // Perimeter planting leaves the open garage, circuit and contemplative garden unobstructed.
    for(let x=-59;x<=61;x+=10)trees.push({x,y:1,z:104,scale:2.5+random(x,1)});
    for(const x of [-64,64])for(let z=72;z<=92;z+=10)trees.push({x,y:1,z,scale:2.8});
    for(const [x,z] of [[3,76],[17.8,78],[17.8,90.2],[42,77],[43,88],[-8,81],[-49,88]])trees.push({x,y:1,z,scale:1.65});
    const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.2,1,7),new THREE.MeshStandardMaterial({color:'#63503b',roughness:1}),trees.length);
    const leaves=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1,flatShading:true}),trees.length*4);
    const temp=new THREE.Object3D();
    trees.forEach((t,i)=>{
      temp.position.set(t.x,t.y+t.scale*.55,t.z);temp.scale.set(1,t.scale*1.1,1);temp.rotation.set(0,0,0);temp.updateMatrix();trunks.setMatrixAt(i,temp.matrix);
      for(let j=0;j<4;j++){
        const a=j*Math.PI*.67;temp.position.set(t.x+Math.sin(a)*t.scale*.45,t.y+t.scale*(j===3?1.6:1.15),t.z+Math.cos(a)*t.scale*.45);temp.scale.set(t.scale*.83,t.scale*.6,t.scale*.78);temp.rotation.set(0,random(i,j)*6,0);temp.updateMatrix();leaves.setMatrixAt(i*4+j,temp.matrix);
        const c=new THREE.Color().setHSL(.25+random(i,j)*.07,.28+random(i+1,j)*.16,.22+random(i,j+1)*.13);leaves.setColorAt(i*4+j,c);
      }
    });trunks.castShadow=true;leaves.castShadow=true;leaves.receiveShadow=true;this.group.add(trunks,leaves);
    // Low planting beds around the terrace, softened with clustered foliage.
    const shrubs=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:'#688d3d',roughness:1}),170);
    for(let i=0;i<170;i++){
      const side=i<85?-1:1,t=i%85;temp.position.set(side*(22.4+random(i,4)*.7),1.3+random(i,5)*.25,-17+t*.37);temp.scale.set(.45,.5,.46);temp.updateMatrix();shrubs.setMatrixAt(i,temp.matrix);
    }shrubs.castShadow=true;this.group.add(shrubs);
    const waterMaterial=new THREE.MeshPhysicalMaterial({color:'#77a89c',metalness:.28,roughness:.23,transparent:true,opacity:.8,clearcoat:1});
    const newPond=new THREE.Mesh(new THREE.PlaneGeometry(19,19),waterMaterial);
    newPond.rotation.x=-Math.PI/2;newPond.position.set(-35.5,1.035,-42.5);this.group.add(newPond);
    const gardenPond=new THREE.Mesh(new THREE.CircleGeometry(2.26,32),waterMaterial);
    gardenPond.rotation.x=-Math.PI/2;gardenPond.position.set(10.5,1.035,83);this.group.add(gardenPond);
    this.water=new THREE.Mesh(new THREE.PlaneGeometry(19,23,32,32),waterMaterial);this.water.rotation.x=-Math.PI/2;this.water.position.set(37,1.035,12);this.group.add(this.water);
    const lily=new THREE.InstancedMesh(new THREE.CircleGeometry(.5,10),new THREE.MeshStandardMaterial({color:'#62894a',side:THREE.DoubleSide,roughness:1}),77);
    const petals=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshStandardMaterial({color:'#e7b0ad',roughness:.85}),77*7);
    for(let i=0;i<77;i++){
      let x=28.3+random(i,8)*18,z=1.4+random(i,9)*21;
      if(Math.abs(x-37)<6&&Math.abs(z-12)<6){x=28.5+random(i,10)*2;}
      if(i>=38){
        // Leave the central pier and entry bridge visible, with lotus patches around the banks.
        x=-35.5+(i%2===0?-1:1)*(5.4+random(i,8)*3.3);z=-50.9+random(i,9)*16.5;
      }
      if(i>=70){const a=i*2.39,r=.55+random(i,8)*1.12;x=10.5+Math.cos(a)*r;z=83+Math.sin(a)*r;}
      temp.position.set(x,1.06,z);temp.scale.set(.8+random(i,1)*.5,.8+random(i,1)*.5,1);temp.rotation.set(-Math.PI/2,0,0);temp.updateMatrix();lily.setMatrixAt(i,temp.matrix);
      for(let j=0;j<7;j++){const a=j/7*Math.PI*2;temp.position.set(x+Math.sin(a)*.13,1.2,z+Math.cos(a)*.13);temp.scale.set(.09,.23,.11);temp.rotation.set(Math.cos(a)*.6,0,-Math.sin(a)*.6);temp.updateMatrix();petals.setMatrixAt(i*7+j,temp.matrix);}
    }this.group.add(lily,petals);
    // Soft geometric clouds high above the valley.
    const cloudGeometry=new THREE.IcosahedronGeometry(1,2),cloudMaterial=new THREE.MeshBasicMaterial({color:'#fffaf0',transparent:true,opacity:.72,depthWrite:false});
    for(let i=0;i<9;i++)for(let j=0;j<5;j++){
      const cloud=new THREE.Mesh(cloudGeometry,cloudMaterial);cloud.position.set(-150+i*39+j*5,97+random(i,3)*38+random(i,j)*4,-100-random(i,4)*90);cloud.scale.set(9+j%2*3,2.5+j%3,6);this.clouds.add(cloud);
    }this.group.add(this.clouds);
    // Bronze bell in the tower, an original revolved profile.
    const bellGeometry=new THREE.LatheGeometry([new THREE.Vector2(1.1,0),new THREE.Vector2(1.15,.15),new THREE.Vector2(.94,.3),new THREE.Vector2(.8,1.8),new THREE.Vector2(.55,2.2),new THREE.Vector2(.16,2.4)],24);
    const bell=new THREE.Mesh(bellGeometry,new THREE.MeshStandardMaterial({color:'#99815a',metalness:.6,roughness:.55}));bell.position.set(-36.5,20,-10.5);bell.castShadow=true;this.group.add(bell);
    for(const y of [20.25,21,21.7]){const ring=new THREE.Mesh(new THREE.TorusGeometry(y===20.25?1.08:.88,.035,6,28),new THREE.MeshStandardMaterial({color:'#b9a477',metalness:.5,roughness:.5}));ring.rotation.x=Math.PI/2;ring.position.set(-36.5,y,-10.5);this.group.add(ring);}
    // Two bamboo groves flank Trúc Lâm, set well outside both its promenade and the camera approach.
    const stalks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.12,1,7),
      new THREE.MeshStandardMaterial({color:'#708354',roughness:.86}),26);
    const leavesBamboo=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5,0),
      new THREE.MeshStandardMaterial({color:'#738c52',roughness:.9}),26*6);
    for(let i=0;i<26;i++){
      const side=i%2?-1:1,x=side*(14.8+random(i,40)*2.5),z=-54+random(i,41)*6;
      const h=4+random(i,42)*4;
      temp.position.set(x,1+h/2,z);temp.rotation.set(0,0,side*.045);temp.scale.set(1,h,1);temp.updateMatrix();
      stalks.setMatrixAt(i,temp.matrix);
      for(let j=0;j<6;j++){
        const a=j*2.4+i,r=.63+random(i,j)*.38;
        temp.position.set(x+Math.sin(a)*r,1+h-j*.36,z+Math.cos(a)*r);
        temp.scale.set(.8,.31,2);temp.rotation.set(-.28,a,0,'YXZ');temp.updateMatrix();
        leavesBamboo.setMatrixAt(i*6+j,temp.matrix);
      }
    }
    stalks.castShadow=true;leavesBamboo.castShadow=true;this.group.add(stalks,leavesBamboo);
    this.sign('LIÊN HOA',-35.5,9.45,-39.52,3.1,.61);
    this.sign('TRÚC LÂM TỰ',.5,6.90,-41.42,4.55,.72);
    this.sign('PHÁP ĐƯỜNG',38.5,5.83,-30.43,4.6,.75);
    this.sign('TỊNH ÂM',38.5,4.69,-39.96,3.0,.76);
    this.sign('AN LẠC TỰ',0,10.1,8.65,6.5,1.25);
    this.sign('BỒ ĐỀ MÔN',0,8.4,52.15,4.7,.92);
    this.workshopSign=this.sign('XƯỞNG KIẾN TRÚC',-43,2.7,21.7,10,1);
    this.group.add(campusDetails());
    this.sign('NHÀ XE AN LẠC',-29.5,5.53,84.03,9,1.15);
    this.sign('VƯỜN TỊNH TÂM',29.5,5.58,88.04,5.4,.87);
  }
  private sign(text:string,x:number,y:number,z:number,width:number,height:number){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=200;const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='#372115';ctx.fillRect(0,0,1024,200);ctx.strokeStyle='#bfa467';ctx.lineWidth=7;ctx.strokeRect(12,12,1000,176);ctx.lineWidth=2;ctx.strokeRect(23,24,978,152);ctx.fillStyle='#d5ba76';ctx.font='500 93px Georgia, serif';ctx.textAlign='center';ctx.fillText(text,512,136);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
    const plaque=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshStandardMaterial({map:texture,roughness:.8}));plaque.position.set(x,y,z);this.group.add(plaque);return plaque;
  }
  update(time:number){this.clouds.position.x=Math.sin(time*.007)*7;this.water.position.y=1.035+Math.sin(time*.8)*.008;}
}
