import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {OUTFITS,type OutfitId} from '../../shared/outfits.js';

import {handShape} from './hand-anatomy.js';

type Ring = readonly [height:number,radiusX:number,radiusZ:number,centerZ?:number];
export const SKIN_COLOR='#bf947b';
export const STANDING_HIP=.805;
export const SEATED_HIP=.68;

/** Horizontal oval sections keep sleeves, joints and fabric continuous in silhouette. */
export function shaped(rings:readonly Ring[], corners=20, folds=0){
  const vertices:number[]=[],indices:number[]=[];
  for(const [y,rx,rz,cz=0] of rings){
    for(let j=0;j<corners;j++){
      const a=2*Math.PI*j/corners;
      const fold=1+folds*(Math.cos(7*a+y*3)+.45*Math.sin(11*a-y*2));
      vertices.push(rx*Math.sin(a)*fold,y,cz-rz*Math.cos(a)*fold);
    }
  }
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<corners;j++){
    const b=i*corners+j,n=i*corners+(j+1)%corners;
    indices.push(b,b+corners,n,n,b+corners,n+corners);
  }
  // Each flat end owns its rim vertices. A shared triangle fan pulls the side
  // normals toward the cap and produces dark triangles across bent knees.
  for(const top of [false,true]){
    const start=top?(rings.length-1)*corners:0,rim=vertices.length/3;
    vertices.push(...vertices.slice(start*3,(start+corners)*3));
    const center=vertices.length/3,ring=rings[top?rings.length-1:0];
    vertices.push(0,ring[0],ring[3]??0);
    for(let j=0;j<corners;j++){
      const a=rim+j,b=rim+(j+1)%corners;
      indices.push(center,top?b:a,top?a:b);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}
function join(parts:THREE.BufferGeometry[]){
  // Converting to nonindexed geometry keeps primitive and tailored parts compatible.
  const flat=parts.map(part=>{
    part.deleteAttribute('uv');const result=part.index?part.toNonIndexed():part;
    if(result!==part)part.dispose();return result;
  });
  const geo=mergeGeometries(flat)!;
  flat.forEach(p=>p.dispose());return geo;
}
function oval(x:number,y:number,z:number,sx:number,sy:number,sz:number){
  return new THREE.SphereGeometry(1,12,9).scale(sx,sy,sz).translate(x,y,z);
}
function cord(vertices:number[][],radius:number){
  const path=new THREE.CatmullRomCurve3(vertices.map(p=>new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(path,Math.max(6,vertices.length*3),radius,5,false);
}

export function fabricMesh(geometry:THREE.BufferGeometry,material:THREE.Material){
  const result=new THREE.Mesh(geometry,material);
  result.castShadow=true;result.receiveShadow=true;return result;
}
export function clothMaterial(color:string){
  return new THREE.MeshStandardMaterial({color,roughness:.91});
}

function neckSkin(fallback:THREE.Material){return fallback;}

export function jacket(root:THREE.Group,cloth:THREE.Material,edge:THREE.MeshStandardMaterial,skin:THREE.Material){
  const chest=fabricMesh(shaped([
    [.028,.211,.160,-.002],[.043,.213,.160,-.002],[.075,.211,.154,-.001],
    [.17,.191,.143,.002],[.31,.169,.112],[.46,.187,.122,-.005],[.54,.188,.125,-.008],
    [.605,.197,.112],[.65,.183,.094,.005],[.668,.141,.079],[.690,.108,.066],[.704,.073,.060]
  ],40,.021),cloth);root.add(chest);
  const neckRings:Ring[]=[[.665,.086,.070,.008],[.695,.071,.060,.008],[.720,.061,.054,.009],
    [.751,.053,.051,.011],[.774,.054,.052,.012],[.797,.058,.055,.012],[.820,.061,.055,.012]];
  const neckline=shaped(neckRings,36);
  const position=neckline.getAttribute('position');
  const uv:number[]=[],shades:number[]=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const a=Math.atan2(-x,-(z-.01));
    uv.push(.5+a/(2*Math.PI),THREE.MathUtils.clamp((y-.70)/.103,0,1));
    const shade=.91+.09*Math.cos(a)*Math.cos(a);
    shades.push(shade,shade,shade);
  }
  neckline.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));
  neckline.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const neck=fabricMesh(neckline,neckSkin(skin));
  chest.add(neck);
  const binding:THREE.BufferGeometry[]=[];
  binding.push(shaped([[.675,.090,.068],[.69,.083,.066],[.729,.074,.059],[.736,.070,.057]]));
  // Side-fastened standing collar, curved placket and four knotted fabric fasteners.
  binding.push(cord([[.008,.725,-.057],[.021,.682,-.07],[.064,.628,-.106],[.10,.58,-.109],[.105,.49,-.113],[.093,.39,-.105],[.089,.30,-.099]],.0045));
  for(const [x,y,z] of [[.065,.632,-.099],[.096,.557,-.117],[.095,.477,-.113],[.087,.395,-.110]]){
    binding.push(cord([[x-.028,y,z-.008],[x-.006,y+.003,z-.007],[x+.016,y,z+.003]],.004));
    binding.push(oval(x-.018,y,z-.010,.006,.006,.007));
  }
  const trims=fabricMesh(join(binding),edge);trims.name='tunic-collar';
  const casual=fabricMesh(join([
    cord([[-.08,.685,-.045],[-.052,.660,-.091],[0,.644,-.099],[.054,.661,-.091],[.081,.688,-.045]],.007),
    cord([[0,.645,-.10],[0,.612,-.117],[0,.57,-.131]],.005),
    oval(0,.60,-.120,.006,.006,.007)
  ]),edge);casual.name='linen-collar';casual.visible=false;
  const sash=fabricMesh(shaped([[.132,.204,.155,.001],[.141,.205,.155,.001],[.161,.199,.149,.001],[.178,.194,.145,.001]],32,.016),edge);
  sash.name='work-sash';sash.visible=false;
  chest.add(trims,casual,sash);
  return chest;
}

export function upperArm(cloth:THREE.Material){
  return fabricMesh(shaped([[-.338,.044,.047],[-.322,.058,.062],[-.300,.064,.069],[-.278,.065,.072],[-.259,.063,.070],[-.15,.073,.079],[-.066,.078,.084],[-.030,.071,.078],[-.013,.058,.062],[.003,.027,.029]],20,.022).scale(.88,1,.89),cloth);
}
export function forearm(cloth:THREE.Material,skin:THREE.Material,edge:THREE.Material){
  const group=new THREE.Group();
  const sleeve=fabricMesh(shaped([[-.225,.052,.058],[-.214,.062,.062],[-.18,.063,.066],[-.157,.060,.064],[-.134,.065,.071],[-.06,.064,.070],[.005,.061,.067],[.028,.054,.060],[.041,.042,.046]],20,.018).scale(.92,1,.92),cloth);
  const cuff=fabricMesh(shaped([[-.235,.051,.060],[-.227,.055,.058],[-.211,.055,.059]]),edge);
  const wrist=fabricMesh(shaped([[-.312,.035,.034],[-.292,.038,.036],[-.248,.045,.045],[-.205,.050,.051],[-.149,.052,.056],[-.072,.052,.057]]),skin);
  sleeve.name='forearm-sleeve';cuff.name='sleeve-cuff';group.add(sleeve,cuff,wrist);return group;
}
let cockpitSleeveShape:THREE.BufferGeometry|undefined;
/** Continue the sleeve past the near edge of a handlebar view; the distal cuff and actual wrist stay attached. */
export function cockpitSleeve(cloth:THREE.Material){
  if(!cockpitSleeveShape){
    cockpitSleeveShape=shaped([[-.106,.054,.060],[-.083,.058,.063],[-.031,.061,.066],
      [.021,.061,.066],[.12,.066,.071],[.25,.071,.075],[.39,.074,.079],[.52,.076,.080]],24,.021);
    cockpitSleeveShape.userData.portraitShared=true;
  }
  const sleeve=fabricMesh(cockpitSleeveShape,cloth);sleeve.name='cockpit-sleeve';
  sleeve.castShadow=false;return sleeve;
}
export function humanPalm(side:number,skin:THREE.Material){
  const mesh=fabricMesh(handShape(side),skin);
  mesh.name='anatomical-hand';
  return mesh;
}

export function makeLeg(side:number,trousers:THREE.Material,shoe:THREE.Material){
  const hip=new THREE.Group(),knee=new THREE.Group(),ankle=new THREE.Group();
  hip.position.set(side*.099,STANDING_HIP,0);knee.position.y=-.392;ankle.position.y=-.36;
  const thigh=fabricMesh(shaped([[-.413,.044,.053],[-.398,.064,.073],[-.368,.073,.081],[-.347,.070,.079],[-.326,.076,.084],[-.24,.081,.091],[-.10,.095,.103],[.021,.097,.104]],24,.034),trousers);
  const calf=fabricMesh(shaped([[-.355,.055,.066],[-.338,.060,.070],[-.319,.056,.066],[-.23,.058,.071,.008],[-.15,.064,.081,.014],[-.074,.069,.082,.012],[-.030,.065,.076,.009],[.001,.067,.076],[.025,.057,.066],[.042,.041,.054]],24,.033),trousers);
  const foot=fabricMesh(shaped([[-.051,.062,.124,-.049],[-.041,.065,.128,-.050],[-.020,.065,.127,-.049],[.003,.061,.122,-.047],[.022,.057,.095,-.027],[.045,.049,.062,-.005],[.071,.044,.05,.002]],24),shoe);
  hip.add(thigh,knee);knee.add(calf,ankle);ankle.add(foot);
  hip.userData.knee=knee;hip.userData.ankle=ankle;hip.userData.thigh=thigh;hip.userData.calf=calf;
  return hip;
}

export function colorOutfit(outfit:OutfitId,cloth:THREE.MeshStandardMaterial,edge:THREE.MeshStandardMaterial,pants?:THREE.MeshStandardMaterial,shoe?:THREE.MeshStandardMaterial){
  const p=OUTFITS[outfit];
  cloth.color.set(p.tunic);edge.color.set(p.edging);pants?.color.set(p.pants);shoe?.color.set(p.shoe);
}

/** Place the supporting sole on the floor while the opposite ankle clears its swing. */
export function walkingLeg(hip:THREE.Group,side:number,phase:number,weight:number,run:number,grounded:boolean,forward:number,strafe:number,stepLength=.72){
  const shin=hip.userData.knee as THREE.Group,ankle=hip.userData.ankle as THREE.Group;
  if(!grounded){
    hip.rotation.set(side<0?.37:.13,0,side*.03);shin.rotation.x=side<0?-.67:-.40;ankle.rotation.x=-.09;
    return;
  }
  const stride=(.287+.127*run)*weight;
  const stance=THREE.MathUtils.clamp(stride/stepLength,.18,.53),swingEnd=1-stance;
  const turns=phase/(2*Math.PI)+swingEnd*.5+(side<0?0:.5);
  const cycle=turns-Math.floor(turns),swing=cycle<swingEnd;
  const t=swing?cycle/swingEnd:(cycle-swingEnd)/stance;
  const travel=stride*(swing?2*t*t*(3-2*t)-1:1-2*t);
  const lift=swing?(.106+.135*run)*Math.sin(Math.PI*t)**1.35*weight:0;
  const stanceRoll=(t:number)=>(.19*(1-t)**3-.24*t**3)*weight*forward;
  const roll=swing?.13*Math.sin(2*Math.PI*t)*weight*forward:stanceRoll(t);
  const sole=(a:number)=>.052*Math.cos(a)+Math.abs(Math.sin(a))*(a<0?.15:.067);
  // During support the ankle travels back exactly as fast as the pelvis advances.
  // The two hips share one height through toe-off and the short airborne running phase.
  const halfStep=phase/Math.PI,offset=halfStep-Math.round(halfStep);
  const progress=THREE.MathUtils.clamp(.5+offset/(2*stance),0,1);
  const support=stride*(1-2*progress);
  const flight=THREE.MathUtils.smoothstep(Math.abs(offset),stance,Math.max(stance+.001,.5));
  hip.position.y=sole(stanceRoll(progress))+Math.sqrt(Math.max(.30,.7515**2-support**2))+.054*run*flight*weight;
  const down=hip.position.y-lift-sole(roll),ahead=travel*forward,sideways=travel*strafe;
  const distance=THREE.MathUtils.clamp(Math.hypot(ahead,down,sideways),.1,.75195);
  const knee=Math.acos(THREE.MathUtils.clamp((distance**2-.392**2-.36**2)/(.784*.36),-1,1));
  hip.rotation.set(Math.atan2(ahead,down)+Math.atan2(.36*Math.sin(knee),.392+.36*Math.cos(knee)),0,Math.atan2(sideways,down),'ZXY');
  shin.rotation.x=-knee;
  ankle.rotation.x=roll-hip.rotation.x+knee;
}
