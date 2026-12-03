import * as THREE from 'three';
import { roadOffset } from '../../shared/campus.js';

type Point=[number,number,number];
type RoadPoint=[number,number];

/** Static roofs and road paint, batched across the entire south garden. */
export function campusDetails(){
  const positions:number[]=[],colors:number[]=[];
  const tint=new THREE.Color();
  function quad(a:Point,b:Point,c:Point,d:Point,color:string){
    tint.set(color);
    for(const point of [a,b,c,a,c,d]){positions.push(...point);colors.push(tint.r,tint.g,tint.b);}
  }
  function line(x:number,z:number,endX:number,endZ:number,width:number,color:string,y=1.025){
    const dx=endX-x,dz=endZ-z,length=Math.hypot(dx,dz);if(length<.001)return;
    const nx=-dz/length*width/2,nz=dx/length*width/2;
    quad([x+nx,y,z+nz],[endX+nx,y,endZ+nz],[endX-nx,y,endZ-nz],[x-nx,y,z-nz],color);
  }
  const yellow='#d9bd76',ivory='#f1ead1';
  // One rounded loop includes an inside green bicycle lane and a dashed dividing line.
  const route:RoadPoint[]=[[-47.5,68.5]];
  const arc=(cx:number,cz:number,from:number)=>{
    for(let i=0;i<=16;i++){
      const angle=from+i*Math.PI/32;
      route.push([cx+Math.cos(angle)*8,cz+Math.sin(angle)*8]);
    }
  };
  arc(47.5,76.5,-Math.PI/2);arc(47.5,88.5,0);arc(-47.5,88.5,Math.PI/2);arc(-47.5,76.5,Math.PI);
  let travelled=0;
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[ex,ez]=route[i];const length=Math.hypot(ex-x,ez-z);
    if(length<.001)continue;
    const dx=(ex-x)/length,dz=(ez-z)/length;
    for(let t=0;t<length;t+=.7){
      const end=Math.min(length,t+.7),sx=x+dx*t,sz=z+dz*t,tx=x+dx*end,tz=z+dz*end;
      const entrance=sx>=-44.5&&sx<=-14.5&&sz>93;
      if(!entrance){
        line(sx-dz*3.24,sz+dx*3.24,tx-dz*3.24,tz+dx*3.24,1.45,'#527e70',1.014);
        line(sx-dz*2.47,sz+dx*2.47,tx-dz*2.47,tz+dx*2.47,.11,ivory);
      }
      line(sx+dz*3.95,sz-dx*3.95,tx+dz*3.95,tz-dx*3.95,.11,ivory);
      if((travelled+t)%5<2.25)line(sx,sz,tx,tz,.14,yellow);
    }
    travelled+=length;
  }
  const scenic:RoadPoint[]=[[-55.5,77],[-61.5,61],[-61.5,-53.5]];
  for(let i=0;i<=16;i++){
    const angle=Math.PI+i*Math.PI/32;scenic.push([-52.5+9*Math.cos(angle),-53.5+9*Math.sin(angle)]);
  }
  for(let i=0;i<=16;i++){
    const angle=-Math.PI/2+i*Math.PI/32;scenic.push([52.5+9*Math.cos(angle),-53.5+9*Math.sin(angle)]);
  }
  scenic.push([61.5,61],[55.5,77]);
  travelled=0;
  for(let i=1;i<scenic.length;i++){
    const [x,z]=scenic[i-1],[ex,ez]=scenic[i],distance=Math.hypot(ex-x,ez-z);
    if(distance<.001)continue;
    const dx=(ex-x)/distance,dz=(ez-z)/distance;
    for(let t=0;t<distance;t+=.8){
      const sx=x+dx*t,sz=z+dz*t,n=Math.min(distance,t+.8),tx=x+dx*n,tz=z+dz*n;
      if(Math.abs(roadOffset(sx,sz))<4.3)continue;
      if((travelled+t)%5<2.1)line(sx,sz,tx,tz,.13,yellow);
      for(const side of [-2.98,2.98])line(sx-dz*side,sz+dx*side,tx-dz*side,tz+dx*side,.095,ivory);
    }
    travelled+=distance;
  }
  // Gate crossing, parking stalls and bicycle-rack markings.
  for(let z=65;z<=72;z++)line(-2.7,z,2.7,z,.44,ivory,1.04);
  for(const x of [-44.7,-39,-33,-27,-21,-15.2])line(x,76,x,84.9,.13,ivory);
  line(-44.7,76,-15.2,76,.13,ivory);
  for(const x of [-43,-37])line(x,87.2,x,92.5,.13,ivory);
  line(-43,87.2,-37,87.2,.13,ivory);
  for(const x of [-25.4,-22.5,-19.6])line(x,87.1,x,90.6,.11,'#a2d3a5');
  line(-25.4,87.1,-19.6,87.1,.11,'#a2d3a5');

  // Slightly corrugated clay and glazed tile strips keep both public shelters legible from the circuit.
  function roof(minX:number,maxX:number,minZ:number,maxZ:number,height:(x:number,z:number)=>number,tones:string[]){
    for(let x=minX;x<maxX;x+=.5)for(let z=minZ;z<maxZ;z+=1){
      const h0=height(x,z),h1=height(x+.5,z),h2=height(x+.5,z+1),h3=height(x,z+1);
      const u=colorIndex(x,z,tones.length),col=tones[u];
      quad([x,h0,z],[x,h3,z+1],[x+.5,h2,z+1],[x+.5,h1,z],col);
      const seam=tones[(u+1)%tones.length];
      quad([x,h0+.014,z],[x,h3+.014,z+1],[x+.046,h3+.095,z+1],[x+.046,h0+.095,z],seam);
      quad([x+.046,h0+.095,z],[x+.046,h3+.095,z+1],[x+.095,h3+.014,z+1],[x+.095,h0+.014,z],seam);
      if(z===minZ)quad([x,h0,z],[x+.5,h1,z],[x+.5,h1-.26,z],[x,h0-.26,z],'#784f30');
      if(z===maxZ-1)quad([x,h3,z+1],[x,h3-.26,z+1],[x+.5,h2-.26,z+1],[x+.5,h2,z+1],'#805638');
      if(x===minX)quad([x,h0,z],[x,h0-.24,z],[x,h3-.24,z+1],[x,h3,z+1],'#805638');
      if(x===maxX-.5)quad([x+.5,h1,z],[x+.5,h2,z+1],[x+.5,h2-.24,z+1],[x+.5,h1-.24,z],'#805638');
    }
  }
  function colorIndex(x:number,z:number,count:number){return Math.abs(Math.floor(x*13+z*.91))%count;}
  roof(-47,-11,73,85,(_x,z)=>6.82+.46*Math.min(z-73,85-z),['#4c5952','#546158','#5a665a','#505e55']);
  const pavilionRoof=(x:number,z:number)=>{
    const dx=Math.min(x-20,39-x),dz=Math.min(z-75,90-z),upturn=Math.max(0,1-dx/3)*Math.max(0,1-dz/3);
    return 6.8+.54*Math.min(dx,dz)+1.02*upturn;
  };
  roof(20,39,75,90,pavilionRoof,['#a06045','#985a41','#a66247','#995e46']);
  function ridge(a:Point,b:Point,r:number,color:string){
    const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),axis=q.clone().sub(p).normalize();
    const across=axis.clone().cross(new THREE.Vector3(0,1,0)).normalize(),around=axis.clone().cross(across);
    const at=(v:THREE.Vector3,n:number):Point=>v.clone().addScaledVector(across,Math.cos(n*Math.PI/3)*r).addScaledVector(around,Math.sin(n*Math.PI/3)*r).toArray();
    for(let i=0;i<6;i++)quad(at(p,i),at(p,i+1),at(q,i+1),at(q,i),color);
  }
  for(const [cornerX,dx] of [[20,1],[39,-1]])for(const [cornerZ,dz] of [[75,1],[90,-1]]){
    let previous:Point=[cornerX,pavilionRoof(cornerX,cornerZ)+.09,cornerZ];
    for(let offset=.5;offset<=7.5;offset+=.5){
      const x=cornerX+dx*offset,z=cornerZ+dz*offset,next:Point=[x,pavilionRoof(x,z)+.09,z];
      ridge(previous,next,.14,'#b68a5e');previous=next;
    }
    const y=pavilionRoof(cornerX,cornerZ)+.08;
    const end:Point=[cornerX-dx*.42,y+.27,cornerZ-dz*.42];
    ridge([cornerX,y,cornerZ],end,.14,'#b68a5e');
    ridge(end,[cornerX-dx*.64,y+.77,cornerZ-dz*.64],.105,'#c7ac7c');
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89,side:THREE.DoubleSide}));
  mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
