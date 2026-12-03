import * as THREE from 'three';
import { BANYAN_BIN, BANYAN_RACK, BANYAN_TREE } from '../../shared/banyan.js';
import { makeBroom, makeDustpan, PaintedParts, type Point } from './banyan-tools.js';

const tau=Math.PI*2;
export function sample(n:number){ const x=Math.sin(n*73.384+19.731)*7293.338;return x-Math.floor(x); }

/** A folded elliptic banyan leaf with a pointed apex, copper petiole and branching veins. */
export function banyanLeafGeometry(detailed=true){
  const positions:number[]=[],colors:number[]=[];
  const tri=(a:Point,b:Point,c:Point,light:number)=>{
    for(const p of [a,b,c]){positions.push(...p);colors.push(light,light,light*.93);}
  };
  const rows=[[-.16,0],[-.104,.06],[-.031,.083],[.035,.081],[.094,.050],[.151,.012],[.187,0]];
  for(let i=0;i<rows.length-1;i++){
    const [z0,w0]=rows[i],[z1,w1]=rows[i+1];
    for(const side of [-1,1]){
      const o0:Point=[w0*side,.006+w0*.025,z0],o1:Point=[w1*side,.006+w1*.025,z1];
      const c0:Point=[0,.010+w0*.15,z0],c1:Point=[0,.010+w1*.15,z1];
      if(!detailed){
        tri(c0,c1,o1,side>0?.86:.72);tri(c0,o1,o0,side>0?.86:.74);
        continue;
      }
      const m0:Point=[side*w0*.62,.007+w0*.05,z0+w0*.12],m1:Point=[side*w1*.62,.007+w1*.05,z1+w1*.12];
      tri(c0,c1,m1,side>0?.86:.68);tri(c0,m1,m0,side>0?.83:.72);
      tri(m0,m1,o1,side>0?.86:.77);tri(m0,o1,o0,side>0?.82:.80);
      if(w0>.012)tri([0,c0[1]+.001,z0-.002],[0,c0[1]+.001,z0+.002],[w0*side*.84,m0[1]+.004,z0+w0*.40],1.07);
    }
    if(detailed)tri([-.002,.011+w0*.15,z0],[.002,.011+w0*.15,z0],[0,.011+w1*.15,z1],1.16);
  }
  tri([-.004,.007,-.153],[.004,.007,-.153],[-.004,.012,-.191],.65);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();return geometry;
}

// A tapered, striated woody limb. Adjacent rings use the same normal frame to prevent gaps at joints.
function limb(parts:PaintedParts,nodes:Point[],radii:number[],tints:string[],seed:number,sides=9){
  const verts:number[]=[],normals:number[]=[],colors:number[]=[],rings:THREE.Vector3[][]=[];
  let previousNormal=new THREE.Vector3(.15,0,1);
  const points=nodes.map(p=>new THREE.Vector3(...p));
  for(const [i,center] of points.entries()){
    const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
    const normal=previousNormal.clone().addScaledVector(tangent,-previousNormal.dot(tangent)).normalize();
    const binormal=new THREE.Vector3().crossVectors(tangent,normal).normalize();
    previousNormal=normal;
    rings.push(Array.from({length:sides},(_,j)=>{
      const a=tau*j/sides;
      const r=radii[i]*(.92+.17*sample(seed+11*j));
      return center.clone().addScaledVector(normal,Math.cos(a)*r).addScaledVector(binormal,Math.sin(a)*r);
    }));
  }
  for(let i=1;i<rings.length;i++)for(let j=0;j<sides;j++){
    const k=(j+1)%sides,a=rings[i-1][j],b=rings[i-1][k],c=rings[i][k],d=rings[i][j];
    const color=new THREE.Color(tints[Math.floor(sample(j*15+seed)*tints.length)]);
    for(const [v,center] of [[a,points[i-1]],[b,points[i-1]],[c,points[i]],[a,points[i-1]],[c,points[i]],[d,points[i]]]){
      verts.push(v.x,v.y,v.z);const n=v.clone().sub(center).normalize();normals.push(n.x,n.y,n.z);colors.push(color.r,color.g,color.b);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));parts.addPainted(g);
}
const bark=['#625847','#786953','#87775d','#6e6350','#8e8164','#746652'];

// Dappled clusters preserve a natural leaf silhouette at mid-distance without thousands of separate meshes.
function canopySurface(){
  const geometry=new THREE.IcosahedronGeometry(1,2);
  const position=geometry.getAttribute('position'),color=new Float32Array(position.count*3);
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const d=1+.052*Math.sin(x*17+z*7)*Math.sin(y*8-z*9)+.034*Math.sin(z*13+y*16);
    position.setXYZ(i,x*d,y*d,z*d);
    const tone=.84+.12*y+.065*Math.sin(15*x+18*z-6*y);
    color.set([tone,tone+.024,tone*.92],i*3);
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(color,3));
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#cfdbba';ctx.fillRect(0,0,256,128);
  const flecks=['#b1c19d','#d6dfbd','#e6e9cb','#bdc99f','#f3efd3','#c3d2aa'];
  for(let j=0;j<940;j++){
    const x=sample(7*j+8)*256,y=sample(j*23+55)*128,r=1.1+sample(j*31+11)*3.6;
    ctx.fillStyle=flecks[j%flecks.length];
    ctx.beginPath();ctx.ellipse(x,y,r,r*.47,sample(j*9)*Math.PI,0,Math.PI*2);ctx.fill();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;
  return {geometry,material:new THREE.MeshStandardMaterial({vertexColors:true,map:texture,roughness:.95})};
}
function canopy(tree:THREE.Group){
  const wood=new PaintedParts(), crowns:{x:number;y:number;z:number;r:number}[]=[];
  // Multiple fluted stems merge into a common crown, as a mature Ficus grows around its aerial supports.
  limb(wood,[[0,-.12,0],[.06,.65,-.04],[-.17,1.65,.04],[.06,2.74,-.08],[.42,3.8,-.16],[.25,5.55,.2]],
    [.84,.75,.63,.56,.46,.12],bark,7,15);
  for(let i=0;i<14;i++){
    const a=tau*i/14+sample(i)*.15,ux=Math.cos(a),uz=Math.sin(a);
    const length=1.16+sample(i+4)*.67;
    limb(wood,[[ux*length,-.07,uz*length],[ux*.94,.11,uz*.94],[ux*.66,.46,uz*.66],[ux*.53,1.12,uz*.53],[ux*.40,1.97,uz*.40],[ux*.36,2.75,uz*.36]],
      [.035,.21,.27,.19,.15,.08],bark,i+20,7);
  }
  for(let i=0;i<9;i++){
    const a=i*tau/9+sample(i+13)*.33, ux=Math.cos(a),uz=Math.sin(a),sx=-uz,sz=ux;
    const h=2.25+sample(i+21)*1.2,reach=3.75+sample(i+12)*1.28;
    const at=(r:number,y:number,wrap:number):Point=>[ux*r+sx*wrap,y,uz*r+sz*wrap];
    limb(wood,[at(.16,h-.94,0),at(.65,h-.06,.06),at(1.28,h+.65,.32),at(2.3,h+1.1,.27),at(reach*.79,h+1.34,.07),at(reach,h+1.95,-.38)],
      [.37,.34,.28,.23,.16,.061],bark,42+i,9);
    for(const side of [-1,1]){
      const p=at(reach*.82,h+1.42,.05),q=at(reach+.03,h+1.83,side*.85),tip=at(reach+.59,h+2.23,side*1.37);
      limb(wood,[p,q,tip],[.15,.087,.029],bark,62+i+side,7);
      crowns.push({x:tip[0],y:tip[1]+.15,z:tip[2],r:1.58+sample(9*i+side)*.42});
    }
    const upper=at(reach*.49,h+2.95,.04);
    limb(wood,[at(1.4,h+.67,.29),at(1.65,h+1.86,.16),upper],[.18,.11,.03],bark,91+i,7);
    crowns.push({x:upper[0],z:upper[2],y:upper[1],r:1.88});
    // Loose cords grow downward under the broad limbs; a small minority have reached the soil.
    for(let j=0;j<6;j++){
      const t=.4+j*.075, w=sample(i*27+j)*.36-.18;
      const src=at(reach*t,h+.68+t*.84,w+.18);
      const anchored=j===1&&i%3===0, bottom=anchored?-.05:Math.max(.93,src[1]-(.65+sample(i*31+j)*2.1));
      limb(wood,[src,[src[0]+.05,src[1]*.7+bottom*.3,src[2]-.09],[src[0]-.06,bottom+.26,src[2]+.015],[src[0]-.017,bottom,src[2]+.052]],
        anchored?[.093,.077,.086,.13]:[.026,.019,.011,.005],['#70634c','#887552','#958467'],i+j,5);
    }
  }
  crowns.push({x:.12,y:7.36,z:-.12,r:2.38});
  tree.add(wood.mesh());
  const crown=new THREE.Group();crown.name='tan-da';tree.add(crown);
  const surface=canopySurface();
  const lobes=new THREE.InstancedMesh(surface.geometry,surface.material,crowns.length*6);
  const obj=new THREE.Object3D(),green=['#637e4b','#82994f','#798f50','#537b4c','#91a858','#63834c','#8f9f55'];
  let idx=0;
  for(const [i,c] of crowns.entries())for(let j=0;j<6;j++){
    const a=j*tau/5+sample(i),w=j===5?0:c.r*.52;
    obj.position.set(c.x+Math.cos(a)*w,c.y+(j===5?.43:sample(j+i)*.22),c.z+Math.sin(a)*w);
    obj.rotation.set(sample(i+j)*.12,sample(i*6+j)*tau,sample(i-j)*.14);
    obj.scale.set(c.r*(.68+.22*sample(i*15+j)),c.r*(j===5?.51:.40),c.r*(.65+.21*sample(i*33+j)));obj.updateMatrix();
    lobes.setMatrixAt(idx,obj.matrix);lobes.setColorAt(idx++,new THREE.Color(green[(j===5?4:Math.floor(sample(i*41+j)*green.length))]));
  }
  lobes.castShadow=lobes.receiveShadow=true;crown.add(lobes);
  // Layer flat, veined leaf sprays at the edges, leaving the spreading branches readable from below.
  const tips=new THREE.InstancedMesh(banyanLeafGeometry(false),new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.80}),crowns.length*25);
  idx=0;
  for(const [i,c] of crowns.entries())for(let j=0;j<25;j++){
    const a=sample(i*313+j*19)*tau,r=c.r*(.83+.29*sample(i*13+j));
    obj.position.set(c.x+Math.cos(a)*r,c.y-.05+c.r*(sample(j*17+i)-.55)*.52,c.z+Math.sin(a)*r);
    obj.rotation.set(.37+sample(i*37+j)*.73,-a+.45,sample(i+j)*.8-.4,'YXZ');obj.scale.setScalar(1.12+sample(i*19+j)*.58);obj.updateMatrix();
    tips.setMatrixAt(idx,obj.matrix);tips.setColorAt(idx++,new THREE.Color(green[Math.floor(sample(i*17+j*3)*green.length)]));
  }
  tips.receiveShadow=true;
  const sprays=new THREE.LOD();
  sprays.addLevel(tips,0);sprays.addLevel(new THREE.Group(),32,.12);
  crown.add(sprays);return crown;
}

function plaque(label:string,width:number,height:number){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#32483a';ctx.fillRect(0,0,512,128);
  ctx.strokeStyle='#cfad73';ctx.lineWidth=4;ctx.strokeRect(7,7,498,114);
  ctx.fillStyle='#fbefcc';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 59px Georgia, serif';ctx.fillText(label,256,65,470);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));
}
function fixtures(group:THREE.Group){
  const basket=new THREE.Group();basket.position.set(BANYAN_BIN.x,BANYAN_BIN.y,BANYAN_BIN.z);group.add(basket);
  const p=new PaintedParts(),weave=['#956a3c','#ae8851','#c6a66a','#a57d48'];
  const wall=new THREE.CylinderGeometry(.426,.306,.65,32,1,true).translate(0,.39,0);p.add(wall,'#715237');
  p.add(new THREE.CircleGeometry(.306,32).rotateX(-Math.PI/2).translate(0,.073,0),'#795c3d');
  for(let i=0;i<25;i++){
    const a=tau*i/25;
    p.rod([Math.sin(a)*.315,.065,Math.cos(a)*.315],[Math.sin(a)*.448,.75,Math.cos(a)*.448],.019,.018,weave[i%4],5);
  }
  for(let i=0;i<=19;i++){
    const y=.077+i*.035,d=.316+(y-.077)*.198;
    const hoop=new THREE.TorusGeometry(d,i===19?.028:.0125,5,48).rotateX(Math.PI/2).translate(0,y,0);
    p.add(hoop,weave[(i+1)%4]);
  }
  for(const side of [-1,1]){
    const handle=new THREE.TorusGeometry(.096,.014,6,16,Math.PI).rotateY(Math.PI/2).translate(side*.414,.715,0);
    p.add(handle,'#ac864f');
  }
  basket.add(p.mesh());
  const tag=plaque('XỌT LÁ',.46,.145);tag.position.set(0,.48,.421);basket.add(tag);
  const rack=new THREE.Group();rack.position.set(BANYAN_RACK.x,BANYAN_RACK.y,BANYAN_RACK.z);group.add(rack);
  const stand=new PaintedParts();
  for(const x of [-.43,.43]){
    stand.rod([x,0,0],[x,1.86,0],.047,.045,'#876644');
    stand.box(.23,.1,.37,[x,.06,0],'#a19c82');
  }
  stand.box(1,.079,.065,[0,1.40,0],'#946b3d');stand.box(1.13,.065,.13,[0,1.9,0],'#654f37');
  stand.box(.95,.34,.05,[0,1.68,0],'#674c36');rack.add(stand.mesh());
  const sign=plaque('SÂN ĐA',.89,.29);sign.position.set(0,1.68,.030);rack.add(sign);
  const broom=makeBroom();broom.position.set(.20,1.22,.105);broom.rotation.z=-.13;rack.add(broom);
  const pan=makeDustpan();pan.position.set(-.26,1.16,.08);pan.rotation.y=-.29;rack.add(pan);
}

function courtyard(group:THREE.Group){
  const centerX=-18,centerZ=58,p=new PaintedParts();
  const joint=new THREE.PlaneGeometry(14.8,9.6).rotateX(-Math.PI/2).translate(centerX,1.012,centerZ);
  p.add(joint,'#9f9378');
  const tones=['#bfab8b','#c6b697','#bdaa8c','#c9b99a','#baaa8b','#cbb89a'];
  for(let row=0;row<20;row++){
    const z=centerZ-4.8+(row+.5)*.48;
    for(let col=-1;col<16;col++){
      const x0=Math.max(centerX-7.4,centerX-7.4+col*.96+(row%2)*.48);
      const x1=Math.min(centerX+7.4,centerX-7.4+(col+1)*.96+(row%2)*.48);
      if(x1-x0<.025)continue;
      const x=(x0+x1)/2,g=new THREE.PlaneGeometry(x1-x0-.015,.462).rotateX(-Math.PI/2).translate(x,1.020,z);
      p.add(g,tones[Math.floor(sample(col*8+row*91)*tones.length)]);
    }
  }
  for(const z of [-4.8,4.8])p.box(14.9,.024,.11,[centerX,1.014,centerZ+z],'#9b8262');
  for(const x of [-7.4,7.4])p.box(.11,.024,9.68,[centerX+x,1.014,centerZ],'#9b8262');
  const bed=new THREE.CylinderGeometry(1.44,1.48,.047,30).translate(BANYAN_TREE.x,1.032,BANYAN_TREE.z);
  p.add(bed,'#84765d');group.add(p.mesh());
}

export function createBanyanGarden(group:THREE.Group){
  courtyard(group);fixtures(group);
  const tree=new THREE.Group();tree.position.set(BANYAN_TREE.x,BANYAN_TREE.y,BANYAN_TREE.z);group.add(tree);
  return canopy(tree);
}
