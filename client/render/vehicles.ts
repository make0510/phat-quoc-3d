import {GrassTracks} from './grass-tracks.js';
import type {VoxelMap} from '../../shared/world.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VEHICLES, type VehicleModel, type VehiclePose } from '../../shared/vehicles.js';
import { angleDelta, blend } from '../movement.js';
import { CAR_SEATS, DRIVER_Z, WHEEL_RADIUS, WHEEL_TILT, driverFoot, wheelCenter, wheelRotation, type CarModel } from './driver-seat.js';

type Point = [number,number,number];
type Station = [z:number, halfWidth:number, bonnet:number, shoulder:number];
type Wheel = { pivot:THREE.Group; spin:THREE.Group; front:boolean; radius:number };
const v = (p:Point) => new THREE.Vector3(...p);
const rubber = new THREE.MeshStandardMaterial({color:'#222729',roughness:.92});
const trim = new THREE.MeshStandardMaterial({color:'#263237',roughness:.52,metalness:.18,side:THREE.DoubleSide});
const alloy = new THREE.MeshStandardMaterial({color:'#b0b7b7',roughness:.27,metalness:.65});
const seat = new THREE.MeshStandardMaterial({color:'#534a42',roughness:.96});
const headlamp = new THREE.MeshStandardMaterial({color:'#dbe5d9',emissive:'#d4e6cd',emissiveIntensity:.55});
const gaugeInk=new THREE.MeshBasicMaterial({color:'#e0ae65'});
// Soft sky and tree-line reflections stay stable in the open garage and under a roof.
function reflectionSky(){
  const w=128,h=64,pixels=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=y/h,u=x/w;
    const sky=THREE.MathUtils.smoothstep(v+.023*Math.sin(u*27),.46,.57);
    const cloud=Math.exp(-Math.pow((v-.59)/.065,2))*(.38+.55*Math.max(0,Math.cos(2*Math.PI*(u-.34))));
    const top=THREE.MathUtils.smoothstep(v,.55,1);
    const i=(y*w+x)*4;
    for(let k=0;k<3;k++)pixels[i+k]=Math.min(255,Math.round(THREE.MathUtils.lerp([40,50,45][k],[168,195,215][k]-top*40,sky)+cloud*93));
    pixels[i+3]=255;
  }
  const texture=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat);
  texture.mapping=THREE.EquirectangularReflectionMapping;texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;
  return texture;
}
const sky=reflectionSky();
alloy.envMap=sky;
const glass = new THREE.MeshPhysicalMaterial({color:'#7699aa',roughness:.1,metalness:.36,clearcoat:1,envMap:sky,envMapIntensity:1.1,opacity:.69,transparent:true,depthWrite:false,side:THREE.DoubleSide});
glass.forceSinglePass=true;
const darkGlass = new THREE.MeshStandardMaterial({color:'#354f55',roughness:.2,metalness:.28,side:THREE.DoubleSide});
const disc = new THREE.MeshStandardMaterial({color:'#697075',roughness:.48,metalness:.48});
const caliper=new THREE.MeshStandardMaterial({color:'#96382f',roughness:.52,metalness:.25});
const paint=(color:string)=>new THREE.MeshPhysicalMaterial({color,roughness:.23,metalness:.39,envMap:sky,envMapIntensity:.85,clearcoat:1,clearcoatRoughness:.12,side:THREE.DoubleSide});
const colors:Record<VehicleModel,string>={sedan:'#446b8a',suv:'#537268',van:'#cfbd92',pickup:'#ae7049',sport:'#b8c82b','grand-tourer':'#c33738',bike:'#78a294','road-bike':'#a84a42'};

/** Bake stationary trim, lights, upholstery and panels into one draw call per finish. */
class Parts {
  private bins=new Map<THREE.Material,THREE.BufferGeometry[]>();
  add(material:THREE.Material,geometry:THREE.BufferGeometry){
    if(geometry.index){const original=geometry;geometry=geometry.toNonIndexed();original.dispose();}
    for(const name of Object.keys(geometry.attributes))if(name!=='position' && name!=='normal')geometry.deleteAttribute(name);
    if(!geometry.hasAttribute('normal'))geometry.computeVertexNormals();
    const bin=this.bins.get(material)??[];bin.push(geometry);this.bins.set(material,bin);
  }
  box(material:THREE.Material,size:Point,position:Point,pitch=0){
    this.add(material,new THREE.BoxGeometry(...size).rotateX(pitch).translate(...position));
  }
  rod(material:THREE.Material,a:Point,b:Point,radius:number,segments=7){
    const start=v(a),end=v(b),path=end.clone().sub(start),geometry=new THREE.CylinderGeometry(radius,radius,path.length(),segments);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),path.normalize()));
    geometry.translate(...start.lerp(end,.5).toArray());this.add(material,geometry);
  }
  line(material:THREE.Material,points:Point[],radius:number){
    for(let i=1;i<points.length;i++)this.rod(material,points[i-1],points[i],radius);
  }
  face(material:THREE.Material,a:Point,b:Point,c:Point,d:Point){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...d,...b,...c,...d],3));this.add(material,g);
  }
  finish(group:THREE.Group){
    for(const [material,entries] of this.bins){
      const geometry=mergeGeometries(entries)!;
      for(const part of entries)part.dispose();
      const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=!material.transparent;mesh.receiveShadow=true;
      group.add(mesh);
    }
    this.bins.clear();
  }
}

function tire(parts:Parts,r:number,half:number,bicycle:boolean){
  const profile=[[r*.64,-half*.86],[r*.74,-half],[r*.91,-half],[r*.99,-half*.7],[r,-half*.36],[r,half*.36],[r*.99,half*.7],[r*.91,half],[r*.74,half],[r*.64,half*.86]];
  if(bicycle)profile.splice(0,profile.length,...[[r*.89,-half*.58],[r*.92,-half],[r*.974,-half],[r,-half*.35],[r,half*.35],[r*.974,half],[r*.92,half],[r*.89,half*.58]]);
  parts.add(rubber,new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a,b)),32).rotateZ(Math.PI/2));
}
function wheel(root:THREE.Group,at:Point,r:number,side:number,front:boolean,bicycle=false,sports=false):Wheel{
  const pivot=new THREE.Group(),spin=new THREE.Group(),builder=new Parts();pivot.position.set(...at);pivot.add(spin);root.add(pivot);
  pivot.name=front?'front-wheel':'rear-wheel';spin.name='wheel-spin';
  const half=bicycle?.021:sports?.113:.099;
  tire(builder,r,half,bicycle);
  if(bicycle){
    const ring=new THREE.TorusGeometry(r*.913,.008,5,32).rotateY(Math.PI/2);builder.add(alloy,ring);
    for(let i=0;i<18;i++){const a=i*Math.PI/9;builder.rod(alloy,[(i%2?1:-1)*.027,.022*Math.sin(a-.5),.022*Math.cos(a-.5)],[0,r*.91*Math.sin(a),r*.91*Math.cos(a)],.0032,4);}
  }else{
    const outer=side*half,rr=r*.70;
    builder.add(trim,new THREE.CylinderGeometry(rr,rr,half*1.65,24).rotateZ(Math.PI/2));
    builder.add(disc,new THREE.CylinderGeometry(rr*.81,rr*.81,.011,24).rotateZ(Math.PI/2).translate(outer*.81,0,0));
    builder.add(alloy,new THREE.TorusGeometry(rr,.012,6,28).rotateY(Math.PI/2).translate(outer,0,0));
    const spoke=(angle:number,rad:number,width:number,depth:number):Point=>[outer+side*depth,
      rad*Math.cos(angle)-width*Math.sin(angle),rad*Math.sin(angle)+width*Math.cos(angle)];
    for(let i=0;i<(sports?7:6);i++){
      const a=i*Math.PI*2/(sports?7:6);
      const hub=spoke(a,rr*.17,0,.014),mid=spoke(a+.03,rr*.52,0,.004);
      builder.rod(alloy,hub,mid,sports?.018:.022);
      for(const bend of (sports?[-.13,.17]:[.09])){
        const t=a+bend;
        const corners=[spoke(a+.03,rr*.48,-.011,.006),spoke(t,rr*.96,-.008,0),spoke(t,rr*.96,.008,0),spoke(a+.03,rr*.48,.011,.006)];
        builder.face(alloy,...(side>0?corners:[...corners].reverse()) as [Point,Point,Point,Point]);
        builder.rod(alloy,corners[0],corners[1],.003,4);
      }
    }
    builder.add(alloy,new THREE.CylinderGeometry(rr*.22,rr*.27,.026,10).rotateZ(Math.PI/2).translate(outer,0,0));
    for(let i=0;i<5;i++){
      const t=i*2*Math.PI/5;
      builder.add(trim,new THREE.CylinderGeometry(.006,.007,.010,6).rotateZ(Math.PI/2).translate(outer+side*.014,rr*.14*Math.cos(t),rr*.14*Math.sin(t)));
    }
    if(sports){
      const fixed=new Parts();
      fixed.box(caliper,[.023,rr*.63,.051],[outer*.85,rr*.14,rr*.57],-.23);fixed.finish(pivot);
    }
  }
  builder.finish(spin);return {pivot,spin,front,radius:r};
}

type Roof=[front:number, roofFront:number,roofBack:number,back:number,height:number];
type BodySpec={body:Station[];roof:Roof;wheelbase:[number,number];wheel:number;track:number;sill:number};
const bodies:Record<Exclude<VehicleModel,'bike'|'road-bike'>,BodySpec>={
 sedan:{body:[[-1.93,.68,.58,.49],[-1.72,.84,.69,.60],[-.7,.88,.80,.72],[.54,.89,.79,.72],[1.38,.87,.77,.68],[1.91,.75,.68,.60]],roof:[-.68,-.24,.63,1.22,1.42],wheelbase:[-1.16,1.16],wheel:.32,track:.75,sill:.22},
 suv:{body:[[-1.89,.73,.83,.71],[-1.60,.87,.90,.79],[-.72,.91,.96,.85],[.75,.91,.97,.86],[1.66,.89,.95,.82],[1.94,.82,.85,.76]],roof:[-.68,-.30,1.19,1.62,1.65],wheelbase:[-1.15,1.19],wheel:.36,track:.76,sill:.29},
 van:{body:[[-1.94,.74,.68,.57],[-1.68,.84,.76,.65],[-1.17,.88,.82,.73],[1.49,.89,.85,.78],[1.93,.83,.83,.75]],roof:[-1.53,-.98,1.58,1.84,1.78],wheelbase:[-1.21,1.23],wheel:.31,track:.75,sill:.22},
 pickup:{body:[[-1.96,.72,.77,.66],[-1.64,.86,.88,.76],[-.77,.89,.94,.84],[.56,.90,.89,.80],[1.63,.89,.89,.81],[1.96,.82,.83,.76]],roof:[-.75,-.30,.39,.54,1.56],wheelbase:[-1.20,1.24],wheel:.35,track:.76,sill:.28},
 sport:{body:[
   [-1.99,.54,.31,.27],[-1.95,.67,.34,.32],[-1.85,.79,.39,.40],[-1.72,.86,.45,.48],[-1.53,.905,.51,.58],[-1.34,.925,.55,.63],
   [-1.13,.927,.58,.63],[-.92,.901,.608,.604],[-.66,.873,.635,.585],[-.30,.844,.652,.586],[.05,.85,.664,.597],
   [.38,.886,.685,.63],[.70,.924,.70,.665],[1,.942,.709,.692],[1.25,.947,.706,.697],[1.52,.937,.67,.655],
   [1.76,.901,.608,.567],[1.91,.824,.556,.499],[1.97,.714,.535,.461]
 ],roof:[-.94,.01,.49,1.38,1.105],wheelbase:[-1.21,1.20],wheel:.304,track:.797,sill:.168},
 'grand-tourer':{body:[
   [-1.99,.55,.385,.32],[-1.94,.66,.418,.37],[-1.85,.751,.471,.45],[-1.71,.819,.525,.517],[-1.54,.865,.565,.584],
   [-1.37,.898,.591,.647],[-1.18,.923,.622,.674],[-.95,.908,.646,.654],[-.69,.875,.661,.618],[-.41,.854,.668,.603],
   [-.10,.846,.682,.605],[.20,.858,.701,.622],[.48,.884,.72,.666],[.79,.915,.739,.709],[1.04,.937,.75,.733],
   [1.29,.943,.733,.719],[1.54,.917,.688,.671],[1.72,.866,.638,.608],[1.86,.781,.583,.53],[1.95,.656,.54,.454]
 ],roof:[-.68,.18,.69,1.45,1.225],wheelbase:[-1.18,1.22],wheel:.317,track:.790,sill:.18}
};
function atStation(stations:Station[],z:number):Station{
  const i=stations.findIndex(row=>row[0]>=z);
  if(i<=0)return i===0?stations[0]:stations[stations.length-1];
  const a=stations[i-1],b=stations[i],t=(z-a[0])/(b[0]-a[0]);
  return [z,...[1,2,3].map(n=>THREE.MathUtils.lerp(a[n],b[n],t))] as Station;
}
function bodyShell(out:Parts,body:THREE.Material,spec:BodySpec,model:VehicleModel){
  const angular=model==='sport',pickup=model==='pickup';
  const [front]=spec.body.at(0)!,[back]=spec.body.at(-1)!;
  const longitudinal=new Set(spec.body.map(s=>s[0]));
  const [windshield,,,rearGlass]=spec.roof;
  longitudinal.add(windshield);longitudinal.add(rearGlass);
  for(const axle of spec.wheelbase)for(let i=0;i<=18;i++)longitudinal.add(axle+spec.wheel*1.09*Math.cos(i/18*Math.PI));
  const stations=[...longitudinal].sort((a,b)=>a-b);
  const row=(z:number)=>{
    const [,w,bonnet,edge]=atStation(spec.body,z);
    const arch=spec.wheelbase.reduce((height,axle)=>{
      const gap=spec.wheel*1.085,dz=Math.abs(z-axle);
      return dz>=gap?height:Math.max(height,spec.wheel+Math.sqrt(gap**2-dz**2)+.018);
    },spec.sill);
    const axleDistance=Math.min(...spec.wheelbase.map(axle=>Math.abs(z-axle)));
    const sports=model==='sport'||model==='grand-tourer';
    const molded=edge+Math.max(0,2*spec.wheel+.080-edge)*Math.exp(-Math.pow(axleDistance/(spec.wheel*1.34),2));
    const fender=sports ? Math.max(molded,arch+.029) : Math.max(edge,arch+.045);
    const centerHeight=pickup && z>.59 ? .58 : bonnet;
    const ridge=angular?.64:.73;
    const row:Point[]=[[-w*.93,arch,z],[-w,fender,z],[-w*.91,fender+.023,z],[-w*ridge,centerHeight+.025,z],[0,centerHeight+.045,z],[w*ridge,centerHeight+.025,z],[w*.91,fender+.023,z],[w,fender,z],[w*.93,arch,z]];
    const curl=model==='grand-tourer'?.16:angular?.067:.04;
    const ends=Math.exp(-(z-front)/.25)-Math.exp(-(back-z)/.22);
    for(const point of row)point[2]+=curl*ends*(point[0]/w)**2;
    return row;
  };
  const rows=stations.map(row);
  // The sports wedge has individually stamped panels. The touring coupe flows continuously
  // over each fender into its bonnet, with a firm crease only around the wheel cutouts.
  const width=rows[0].length;
  const seams=model==='grand-tourer'?[0,1,width-2,width-1]:Array.from({length:width},(_,i)=>i);
  for(let seam=0;seam<seams.length-1;seam++){
    const first=seams[seam],last=seams[seam+1],stride=last-first+1;
    const positions:number[]=[],indices:number[]=[];
    for(const [i,r] of rows.entries()){
      for(let band=first;band<=last;band++){
        positions.push(...r[band]);
        const insideCabin=i>0 && stations[i-1]>=windshield && stations[i]<=rearGlass && (band===3||band===4);
        if(i&&band<last&&!insideCabin){
          const j=i*stride+band-first;
          indices.push(j-stride,j,j-stride+1,j,j+1,j-stride+1);
        }
      }
    }
    const panel=new THREE.BufferGeometry();panel.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    panel.setIndex(indices);panel.computeVertexNormals();out.add(body,panel);
  }
  for(const z of [front,back]){
    const end=row(z),floor=spec.sill+.015;
    for(let j=1;j<7;j++)out.face(body,end[j],end[j+1],[end[j+1][0],floor,end[j+1][2]],[end[j][0],floor,end[j][2]]);
  }
  // The floor pan narrows behind the bumpers and clears all four tyre recesses.
  out.box(trim,[spec.track*1.51,.064,back-front-.47],[0,spec.sill+.01,(front+back)/2]);
}
function cabin(root:THREE.Group,out:Parts,body:THREE.Material,s:BodySpec,model:CarModel,windowMaterial:THREE.Material){
  const [nose,a,b,tail,height]=s.roof,base=Math.min(atStation(s.body,nose)[2],atStation(s.body,tail)[2]);
  const broad=model==='van'||model==='suv', low=model==='sport'||model==='grand-tourer';
  const lower=broad?.805:low?.763:.744,upper=broad?.72:low?.568:.59;
  const roofY=height,baseY=base+.035;
  const crown=(x:number)=>roofY+.017-.059*x*x;
  for(let i=0;i<8;i++){
    const x=i/4-1, next=x+.25;
    const wrap=low?.14:.051;
    const wind=(n:number):Point=>[n*lower,baseY+.018*(1-n*n),nose+wrap*n*n];
    const front=(n:number):Point=>[n*upper,crown(n),a+.065*n*n];
    const back=(n:number):Point=>[n*upper,crown(n),b-.042*n*n];
    out.face(windowMaterial,wind(x),wind(next),front(next),front(x));
    const deck=(n:number,t:number):Point=>{
      const f=front(n),r=back(n),arch=Math.sin(t*Math.PI);
      return [n*(upper+(low?.030:.010)*arch),crown(n)+(low?.034:.015)*arch,THREE.MathUtils.lerp(f[2],r[2],t)];
    };
    for(let k=0;k<6;k++)out.face(body,deck(x,k/6),deck(x,(k+1)/6),deck(next,(k+1)/6),deck(next,k/6));
    out.face(windowMaterial,back(x),back(next),[next*lower,baseY,tail],[x*lower,baseY,tail]);
    out.rod(body,front(x),front(next),.015);
    out.rod(trim,wind(x),wind(next),.010);
  }
  const sideStart=nose+(low?.14:.051);
  for(const sign of [-1,1]){
    out.face(windowMaterial,[sign*lower,baseY,sideStart],[sign*upper,roofY-.042,a+.065],[sign*upper,roofY-.042,b-.042],[sign*lower,baseY,tail]);
    for(const [bottom,top] of [[sideStart,a+.065],[tail,b-.042]])out.rod(body,[sign*lower,baseY,bottom],[sign*upper,roofY-.038,top],broad?.039:.028,8);
    // The door cap meets the sill of the glazing along its entire length.
    const belt=(z:number):Point=>[sign*(lower+.062),Math.min(baseY,atStation(s.body,z)[3]-.01),z];
    const rim=(z:number):Point=>[sign*lower,baseY,z];
    out.face(body,belt(sideStart),belt(tail),rim(tail),rim(sideStart));
    out.rod(trim,rim(sideStart),rim(tail),.014);
    const inner=sign*(lower-.045);
    out.face(trim,[inner,baseY-.012,sideStart],[inner,baseY-.012,tail],
      [sign*.60,s.sill+.038,tail],[sign*.60,s.sill+.038,sideStart]);
    const pillar=a+(b-a)*(low?.68:.48);
    out.rod(trim,[sign*lower,baseY,pillar+.08],[sign*upper,roofY-.045,pillar],low?.019:.032);
    out.rod(body,[sign*upper,roofY-.035,a+.05],[sign*upper,roofY-.035,b-.03],.031,8);
    out.rod(trim,[sign*lower,baseY+.035,nose+.18],[sign*(lower+.09),baseY+.095,nose+.24],.018);
    out.add(body,new THREE.SphereGeometry(1,12,8).scale(.082,.044,.087).translate(sign*(lower+.12),baseY+.12,nose+.24));
    out.add(darkGlass,new THREE.SphereGeometry(1,10,6).scale(.068,.032,.019).translate(sign*(lower+.12),baseY+.119,nose+.308));
  }
  const cushion=CAR_SEATS[model].hip-.055,seatZ=DRIVER_Z;
  for(const x of [-.32,.32]){
    out.box(seat,[.45,.13,.50],[x,cushion,seatZ]);
    out.box(seat,[.44,.46,.115],[x,cushion+.235,seatZ+.19],CAR_SEATS[model].recline);
    out.add(seat,new THREE.SphereGeometry(1,12,8).scale(.134,.075,.061).translate(x,cushion+.51,seatZ+.28));
  }
  // The dash starts at the windshield seal and stops in front of the wheel, leaving a real footwell.
  const wheel=wheelCenter(model,new THREE.Vector3()),edge=wheel.z-.17;
  const dashHeight=wheel.y+.011;
  const cowl=nose+.015,cowlY=baseY-.044;
  out.face(trim,[-.61,cowlY,cowl],[.61,cowlY,cowl],[.675,dashHeight-.005,edge],[-.675,dashHeight-.005,edge]);
  out.box(trim,[1.35,.093,.075],[0,dashHeight-.05,edge-.035]);
  for(const side of [-1,1]){
    out.face(trim,[side*.61,cowlY,cowl],[side*.675,dashHeight-.005,edge],
      [side*.675,dashHeight-.10,edge],[side*.61,cowlY-.05,cowl]);
  }
  for(const x of [.12,.43])for(let k=0;k<3;k++)out.box(alloy,[.112,.003,.004],[x,dashHeight-.04-k*.009,edge+.003]);
  out.rod(trim,[-.32,wheel.y-.07,edge-.04],[-.32,wheel.y,wheel.z-.015],.027);
  out.box(trim,[.38,.105,.048],[-.32,dashHeight+.015,edge-.012],-.1);
  const gauges:THREE.Group[]=[];
  for(const dx of [-.084,.084]){
    const x=-.32+dx,y=dashHeight+.027,z=edge+.017;
    out.add(alloy,new THREE.TorusGeometry(.047,.004,5,24).translate(x,y,z));
    for(let i=0;i<9;i++){
      const t=Math.PI*(.05+i*.9/8),r=.036;
      out.rod(headlamp,[x+r*Math.cos(t),y+r*Math.sin(t),z+.001],[x+(r+.004)*Math.cos(t),y+(r+.004)*Math.sin(t),z+.001],.0018,4);
    }
    const needle=new THREE.Group();needle.name=dx<0?'speed-needle':'rev-needle';needle.position.set(x,y,z+.003);
    const pointer=new THREE.Mesh(new THREE.BoxGeometry(.034,.004,.003),gaugeInk);pointer.position.x=.016;needle.add(pointer);
    needle.rotation.z=Math.PI*.93;root.add(needle);gauges.push(needle);
  }
  out.box(trim,[1.25,.058,.30],[0,s.sill+.044,.18]);
  for(const side of [-1,1]){
    const foot=driverFoot(model,side,new THREE.Vector3());
    out.box(rubber,[.080,.03,.09],[foot.x,foot.y-.028,foot.z-.035],.34);
  }
  if(broad)for(const sign of [-1,1])out.rod(trim,[sign*.57,roofY+.064,a+.12],[sign*.57,roofY+.064,b-.08],.020);
  return gauges;
}
function steeringWheel(root:THREE.Group,model:CarModel){
  const hub=new THREE.Group(),spin=new THREE.Group(),parts=new Parts();
  hub.position.copy(wheelCenter(model,new THREE.Vector3()));hub.rotation.x=WHEEL_TILT;
  spin.name='steering-wheel';hub.add(spin);root.add(hub);
  parts.add(rubber,new THREE.TorusGeometry(WHEEL_RADIUS,.018,8,40));
  for(const a of [.08,Math.PI-.08,Math.PI*1.5]){
    parts.rod(trim,[.028*Math.cos(a),.028*Math.sin(a),.012],[WHEEL_RADIUS*.95*Math.cos(a),WHEEL_RADIUS*.95*Math.sin(a),0],.013);
  }
  parts.add(trim,new THREE.SphereGeometry(1,12,8).scale(.058,.041,.018).translate(0,0,.011));
  parts.rod(alloy,[-.024,.005,.03],[.024,.005,.03],.003);
  parts.finish(spin);return spin;
}

function details(out:Parts,body:THREE.Material,brake:THREE.Material,reverseLamp:THREE.Material,s:BodySpec,model:VehicleModel){
  const [front,frontWidth,frontY]=s.body[0],[rear,rearWidth,rearY]=s.body.at(-1)!;
  const wedge=model==='sport',gt=model==='grand-tourer',sports=wedge||gt;
  const hoodY=(x:number,z:number)=>{
    const [,w,bonnet,edge]=atStation(s.body,z),gap=s.wheel*1.085,dz=Math.abs(z-s.wheelbase[0]);
    const arch=dz<gap?Math.max(edge,s.wheel+Math.sqrt(gap**2-dz**2)+.063):edge;
    const k=Math.abs(x)/w,ridge=wedge?.64:.73;
    if(k<ridge)return THREE.MathUtils.lerp(bonnet+.045,bonnet+.025,k/ridge);
    return THREE.MathUtils.lerp(bonnet+.025,arch+.023,Math.min(1,(k-ridge)/(.91-ridge)));
  };
  for(const side of [-1,1]){
    out.box(reverseLamp,[.078,.03,.018],[side*rearWidth*.56,rearY-.129,rear+.018]);
    const circle=(material:THREE.Material,r:number,x:number,y:number,z:number)=>{
      out.add(material,new THREE.CylinderGeometry(r,r,.023,16).rotateX(Math.PI/2).translate(x,y,z));
    };
    const z=front-.008,y=frontY+.02;
    if(wedge){
      const lens=(x:number,z:number,offset=.013):Point=>[side*x,hoodY(x,z)+offset,z];
      out.face(trim,lens(.35,-1.90),lens(.72,-1.76),lens(.772,-1.55),lens(.63,-1.68));
      out.line(headlamp,[lens(.41,-1.865,.027),lens(.69,-1.752,.031),lens(.752,-1.59,.028)],.012);
      out.rod(headlamp,lens(.61,-1.766,.030),lens(.64,-1.69,.030),.009);
      // Angular front ducts and swept side scoops are set into the painted silhouette.
      out.face(trim,[side*.31,.24,z],[side*.62,.24,z],[side*.58,.34,z],[side*.41,.305,z]);
      const intake=(z:number,h:number):Point=>[side*(atStation(s.body,z)[1]+.009),h,z];
      out.face(trim,intake(.22,.26),intake(.73,.59),intake(.88,.59),intake(.61,.25));
      out.rod(body,intake(.16,.25),intake(.71,.59),.014);
      out.rod(brake,[side*.14,.514,rear+.013],[side*rearWidth*.95,.488,rear+.009],.014);
      for(let i=0;i<4;i++){
        const z=1.35+i*.117,y=atStation(s.body,z)[2]+.057;
        out.box(trim,[.28,.022,.069],[side*.255,y,z],-.08);
      }
      out.box(trim,[.062,.080,.10],[side*.51,.66,1.75],-.18);
      out.face(body,[0,.687,1.78],[side*.74,.666,1.70],[side*.735,.678,1.83],[0,.70,1.94]);
    }else if(gt){
      // Recessed twin round lamps and a low oval mouth distinguish the touring coupe.
      const lens=(x:number,z:number,offset=.013):Point=>[side*x,hoodY(x,z)+offset,z];
      out.face(trim,lens(.45,-1.855),lens(.68,-1.686),lens(.71,-1.50),lens(.57,-1.64));
      out.line(headlamp,[lens(.47,-1.825,.029),lens(.61,-1.704,.030),lens(.684,-1.547,.030)],.014);
      out.rod(headlamp,lens(.55,-1.721,.030),lens(.624,-1.642,.029),.010);
      for(const x of [.40,.55])circle(brake,.047,side*x,rearY-.015,rear+.015);
      out.line(brake,[[side*.13,.55,rear+.008],[side*.47,.535,rear-.016],[side*.65,.515,rear-.069]],.013);
      for(let i=0;i<3;i++)out.rod(trim,[side*.84,.49,-.77+i*.075],[side*.846,.57,-.73+i*.075],.012);
    }else{
      out.box(trim,[.29,.12,.046],[side*(frontWidth-.17),frontY-.07,z]);
      out.box(headlamp,[.23,.073,.022],[side*(frontWidth-.17),frontY-.06,z-.03]);
      out.box(brake,[.22,model==='van'?.18:.10,.028],[side*(rearWidth-.13),rearY-.074,rear+.012]);
    }
    // Door outlines, handles and rocker trim follow the side body, not the wheels.
    const doorAt=s.roof[1]+(s.roof[2]-s.roof[1])*.7;
    const sideAt=(depth:number,height:number):Point=>[side*(atStation(s.body,depth)[1]-.008),height,depth];
    const h=atStation(s.body,doorAt)[3];
    out.rod(trim,sideAt(doorAt,h-.054),sideAt(doorAt+.137,h-.064),.012);
    out.line(trim,[sideAt(doorAt+.20,h-.017),sideAt(doorAt+.20,.39),sideAt(doorAt+.14,s.sill+.071),sideAt(-.37,s.sill+.071)],.005);
    out.rod(trim,[side*.83,s.sill+.03,s.wheelbase[0]+s.wheel+.05],[side*.83,s.sill+.03,s.wheelbase[1]-s.wheel-.05],model==='suv'||model==='pickup'?.041:.022);
    if(model==='van')out.line(trim,[sideAt(.10,.79),sideAt(.6,.79),sideAt(1.38,.82)],.012);
    if(model==='pickup'){
      out.box(body,[.09,.25,1.21],[side*.77,.76,1.21]);
      out.box(trim,[.102,.043,1.36],[side*.77,.89,1.20]);
    }
    out.add(alloy,new THREE.CylinderGeometry(sports?.051:.039,sports?.048:.038,.14,12).rotateX(Math.PI/2).translate(side*.51,s.sill+.023,rear+.008));
  }
  if(model==='pickup'){
    out.box(trim,[1.43,.035,1.22],[0,.652,1.24]);
    for(let i=-4;i<5;i++)out.box(trim,[.033,.021,1.12],[i*.144,.675,1.20]);
    out.box(body,[1.50,.25,.08],[0,.77,1.88]);
  }
  if(wedge){
    out.face(trim,[-.34,.199,front-.014],[.34,.199,front-.014],[.26,.29,front-.011],[-.26,.29,front-.011]);
    for(const side of [-1,1]){
      out.face(trim,[0,.17,front-.031],[side*.51,.17,front+.023],[side*.81,.181,front+.24],[0,.168,front+.27]);
    }
    out.box(trim,[1.13,.105,.042],[0,.365,rear+.014]);
    for(const x of [-.48,-.24,0,.24,.48])out.box(trim,[.021,.075,.16],[x,.23,rear-.038]);
  }else if(gt){
    // Follow the swept nose with the intake so the grille sits flush at both corners.
    const mouth=(u:number,top:boolean):Point=>{
      const x=u*.39,y=.31+(top?1:-1)*.060*Math.sqrt(Math.max(0,1-u*u));
      return [x,y,front+.16*(x/frontWidth)**2-.013];
    };
    for(let i=0;i<18;i++){
      const a=2*i/18-1,b=2*(i+1)/18-1;
      out.face(trim,mouth(a,false),mouth(a,true),mouth(b,true),mouth(b,false));
      out.rod(trim,mouth(a,true),mouth(b,true),.009);
    }
  }else{
    out.box(trim,[frontWidth*.86,.18,.043],[0,frontY-.16,front-.009]);
    for(let i=0;i<3;i++)out.box(alloy,[frontWidth*.77,.008,.018],[0,frontY-.212+i*.048,front-.035]);
    out.box(trim,[1.32,.07,.07],[0,s.sill+.065,front+.012]);
  }
}

function bicycle(root:THREE.Group,body:THREE.Material,road:boolean){
  const p=new Parts(),bars=new Parts(),pedals=new Parts(),radius=road?.342:.335,axle=.52;
  const back:Point=[0,radius,axle],crank:Point=[0,.35,.072],saddle:Point=[0,.83,.13],neck:Point=[0,.84,-.37];
  const tube=road?.022:.028;
  p.rod(body,crank,saddle,tube);p.rod(body,neck,crank,tube+.009);
  p.rod(body,road?saddle:[0,.58,.11],neck,tube);
  for(const side of [-1,1]){
    const end:Point=[side*.045,back[1],back[2]];
    p.rod(body,end,[side*.035,saddle[1],saddle[2]],tube*.70);p.rod(body,end,[side*.038,crank[1],crank[2]],tube*.71);
    bars.rod(body,[side*.043,radius,-axle],[side*.032,neck[1],neck[2]],tube*.82);
  }
  p.rod(alloy,saddle,[0,.92,.15],.014);
  p.add(seat,new THREE.SphereGeometry(1,12,8).scale(.086,.036,.143).translate(0,.94,.138));
  bars.rod(alloy,neck,[0,.984,-.402],.014);bars.rod(trim,[0,.978,-.392],[0,1.0,-.47],.016);
  bars.rod(alloy,[-.23,1.0,-.475],[.23,1.0,-.475],.011);
  for(const side of [-1,1]){
    if(road)bars.line(trim,[[side*.22,1,-.475],[side*.235,1,-.53],[side*.238,.935,-.559],[side*.23,.873,-.54],[side*.225,.864,-.465]],.017);
    else bars.rod(trim,[side*.14,1,-.475],[side*.29,1.01,-.445],.019);
    pedals.rod(alloy,[side*.042,0,0],[side*.068,side*.105,0],.009);
    pedals.box(trim,[.079,.024,.058],[side*.102,side*.105,0]);
  }
  p.add(alloy,new THREE.TorusGeometry(.079,.008,6,20).rotateY(Math.PI/2).translate(.057,.35,.072));
  p.line(trim,[[.055,.425,.075],[.055,.373,.53],[.055,.312,.53],[.055,.279,.075]],.004);
  if(!road){p.box(trim,[.125,.022,.36],[0,.73,.48]);p.rod(alloy,[.04,.34,.52],[.052,.72,.60],.009);}
  const barPivot=new THREE.Group(),barShape=new THREE.Group(),crankset=new THREE.Group();
  barPivot.name='handlebars';barPivot.position.z=-axle;barShape.position.z=axle;
  bars.finish(barShape);barPivot.add(barShape);
  crankset.name='crankset';crankset.position.set(...crank);pedals.finish(crankset);root.add(crankset,barPivot);
  p.finish(root);return {wheels:[wheel(root,[0,radius,-axle],radius,1,true,true),wheel(root,[0,radius,axle],radius,1,false,true)],barPivot,crankset};
}
type VehicleVisual={
  root:THREE.Group;wheels:Wheel[];pose:VehiclePose;
  brake:THREE.MeshStandardMaterial;brakeHold:number;speedSampleAge:number;
  wheel?:THREE.Group;gauges?:THREE.Group[];barPivot?:THREE.Group;crankset?:THREE.Group;
  windowMaterial?:THREE.MeshPhysicalMaterial;reverseLamp?:THREE.MeshStandardMaterial;
};
const shadowQuad=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
function contactTexture(){
  const size=48,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1,falloff=Math.max(0,1-u*u-v*v);
    const i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(224*falloff*(.68+.32*falloff));
  }
  const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const shadowMaterial=new THREE.MeshBasicMaterial({map:contactTexture(),color:'#222720',transparent:true,opacity:.67,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
/** One draw call for the soft chassis and tyre contact patches of the entire fleet. */
class ContactShadows{
  readonly mesh=new THREE.InstancedMesh(shadowQuad,shadowMaterial,VEHICLES.reduce((n,v)=>n+(v.kind==='bicycle'?3:5),0));
  private patches=new Map<string,{index:number;offsetX:number;offsetZ:number;width:number;length:number}[]>();
  private transform=new THREE.Object3D();
  private count=0;
  constructor(){this.mesh.name='vehicle-contact-shadows';this.mesh.frustumCulled=false;this.mesh.renderOrder=.4;this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);}
  add(v:VehiclePose,wheels:Wheel[]){
    const bike=v.kind==='bicycle',patches=[{index:this.count++,offsetX:0,offsetZ:0,width:bike?.79:2.55,length:bike?1.91:4.88}];
    for(const w of wheels)patches.push({index:this.count++,offsetX:w.pivot.position.x,offsetZ:w.pivot.position.z,width:bike?.21:.48,length:bike?.37:.81});
    this.patches.set(v.id,patches);this.update(v);
  }
  update(v:VehiclePose){
    const patches=this.patches.get(v.id);if(!patches)return;
    const cos=Math.cos(v.yaw),sin=Math.sin(v.yaw);
    this.transform.rotation.y=v.yaw;
    for(const p of patches){
      this.transform.scale.set(p.width,1,p.length);
      this.transform.position.set(v.x+p.offsetX*cos+p.offsetZ*sin,v.y+.008,v.z-p.offsetX*sin+p.offsetZ*cos);
      this.transform.updateMatrix();this.mesh.setMatrixAt(p.index,this.transform.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate=true;
  }
}
function makeVehicle(model:VehicleModel){
  const root=new THREE.Group(),body=paint(colors[model]);root.name=model;
  const brake=new THREE.MeshStandardMaterial({color:'#a92430',emissive:'#c72b30',emissiveIntensity:.32});
  brake.name='brake-lamps';
  if(model==='bike'||model==='road-bike')return {root,brake,...bicycle(root,body,model==='road-bike')};
  const s=bodies[model],parts=new Parts(),wheels:Wheel[]=[];
  const reverseLamp=new THREE.MeshStandardMaterial({color:'#b8bec2',emissive:'#fff3d5',emissiveIntensity:0});
  reverseLamp.name='reversing-lamps';
  const windowMaterial=glass.clone(),wheelControl=steeringWheel(root,model);
  bodyShell(parts,body,s,model);
  const gauges=cabin(root,parts,body,s,model,windowMaterial);
  details(parts,body,brake,reverseLamp,s,model);parts.finish(root);
  for(const [index,z] of s.wheelbase.entries())for(const side of [-1,1])wheels.push(wheel(root,[side*s.track,s.wheel,z],s.wheel,side,index===0,false,model==='sport'||model==='grand-tourer'));
  return {root,wheels,brake,wheel:wheelControl,windowMaterial,gauges,reverseLamp};
}

export class VehicleRenderer {
  readonly group=new THREE.Group();
  private shadows=new ContactShadows();
  readonly tracks=new GrassTracks();
  private models=new Map<string,VehicleVisual>();
  private cockpit='';
  constructor(private readonly ground?:VoxelMap){
    this.group.add(this.shadows.mesh,this.tracks.mesh);
    for(const home of VEHICLES){
      const visual=makeVehicle(home.model),pose:VehiclePose={...home,speed:0,steer:0,rider:''};
      visual.root.position.set(pose.x,pose.y,pose.z);visual.root.rotation.y=pose.yaw;
      this.group.add(visual.root);this.models.set(home.id,{...visual,pose,brakeHold:0,speedSampleAge:0});
      this.shadows.add(pose,visual.wheels);
    }
  }
  pose(id:string):VehiclePose|undefined {return this.models.get(id)?.pose;}
  pickBody(ray:THREE.Raycaster){
    return ray.intersectObjects(Array.from(this.models.values(),model=>model.root),true)[0];
  }
  pedalPhase(id:string){return this.models.get(id)?.crankset?.rotation.x??0;}
  setCockpit(id=''){
    if(this.cockpit===id)return;
    const previous=this.models.get(this.cockpit)?.windowMaterial,current=this.models.get(id)?.windowMaterial;
    if(previous){previous.opacity=glass.opacity;previous.envMapIntensity=glass.envMapIntensity;}
    if(current){current.opacity=.075;current.envMapIntensity=.25;}
    this.cockpit=id;
  }
  update(poses:Iterable<VehiclePose>,dt:number){
    const elapsed=THREE.MathUtils.clamp(dt,0,.2),weight=blend(20,elapsed);
    this.tracks.advance(elapsed);
    for(const source of poses){
      const visual=this.models.get(source.id);if(!visual)continue;
      const p=visual.pose,distance=Math.hypot(p.x-source.x,p.z-source.z);
      const t=distance>6 ? 1 : weight;
      const oldSpeed=p.speed;
      const oldX=p.x,oldY=p.y,oldZ=p.z,oldYaw=p.yaw;
      p.x=THREE.MathUtils.lerp(p.x,source.x,t);p.y=THREE.MathUtils.lerp(p.y,source.y,t);p.z=THREE.MathUtils.lerp(p.z,source.z,t);
      p.yaw+=angleDelta(p.yaw,source.yaw)*t;p.steer=THREE.MathUtils.lerp(p.steer,source.steer,t);p.speed=source.speed;p.rider=source.rider;
      visual.root.position.set(p.x,p.y,p.z);visual.root.rotation.y=p.yaw;
      if(oldX!==p.x||oldY!==p.y||oldZ!==p.z||oldYaw!==p.yaw)this.shadows.update(p);
      if(this.ground&&p.kind==='car'){
        for(const [slot,wheel] of visual.wheels.entries()){
          if(!wheel.front)this.tracks.wheel(p,slot,wheel.pivot.position,this.ground,distance>6);
        }
      }
      if(visual.wheel)visual.wheel.rotation.z=wheelRotation(p.steer);
      if(visual.gauges){
        const speed=Math.min(1,Math.abs(p.speed)/(p.model==='sport'||p.model==='grand-tourer'?13:10));
        visual.gauges[0].rotation.z=Math.PI*(.93-.86*speed);
        visual.gauges[1].rotation.z=Math.PI*(.93-.72*Math.sqrt(speed));
      }
      if(visual.barPivot)visual.barPivot.rotation.y=-.55*p.steer;
      if(visual.crankset&&p.rider)visual.crankset.rotation.x=(visual.crankset.rotation.x-p.speed*elapsed*1.7)%(Math.PI*2);
      visual.brakeHold=Math.max(0,visual.brakeHold-elapsed);
      visual.speedSampleAge=Math.min(.12,visual.speedSampleAge+elapsed);
      if(p.speed!==oldSpeed){
        const drop=Math.abs(oldSpeed)-Math.abs(p.speed);
        if(drop>4.7*Math.max(visual.speedSampleAge,.01))visual.brakeHold=.18;
        visual.speedSampleAge=0;
      }
      const braking=p.rider!==''&&(visual.brakeHold>0||Math.abs(p.speed)<.18);
      visual.brake.emissiveIntensity+=((braking?1.65:.32)-visual.brake.emissiveIntensity)*blend(10,elapsed);
      if(visual.reverseLamp)visual.reverseLamp.emissiveIntensity+=(Number(p.speed<-.10)*1.7-visual.reverseLamp.emissiveIntensity)*blend(10,elapsed);
      for(const w of visual.wheels){
        if(w.front)w.pivot.rotation.y=-p.steer*(p.kind==='bicycle'?.55:.62);
        w.spin.rotation.x=(w.spin.rotation.x-p.speed*elapsed/w.radius)%(Math.PI*2);
      }
    }
  }
}
