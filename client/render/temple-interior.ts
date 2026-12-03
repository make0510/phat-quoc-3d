import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALL_BENCHES, INSTRUMENTS, MAIN_ALTAR, SUTRA_ALTAR, type TempleInstrument } from '../../shared/temple-interior.js';

type Point = [number,number,number];
type Finish = 'wood'|'metal'|'light';
const wood=0x593224, vermilion=0x883c2a, mahogany=0x723b26, gold=0xd3a04c, bronze=0xa8783c;
const bright=0xf5cb72, dark=0x493727, blue=0x356694, porcelain=0xe6e6d4;
const up=new THREE.Vector3(0,1,0);
const materials = {
  wood:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82}),
  metal:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.31}),
  light:new THREE.MeshBasicMaterial({vertexColors:true}),
};

/** Bake the original model into one mesh per finish and site. Only the two strikers have moving pivots. */
class Joinery {
  group=new THREE.Group();
  private parts:Record<Finish,THREE.BufferGeometry[]>={wood:[],metal:[],light:[]};
  private frame=new THREE.Matrix4();
  at(x:number,y:number,z:number,scale:number,build:()=>void){
    const previous=this.frame;
    this.frame=previous.clone().multiply(new THREE.Matrix4().makeTranslation(x,y,z)).scale(new THREE.Vector3(scale,scale,scale));
    build();this.frame=previous;
  }
  private piece(geometry:THREE.BufferGeometry,color:number,finish:Finish,matrix:THREE.Matrix4){
    geometry.applyMatrix4(matrix.premultiply(this.frame));
    geometry.deleteAttribute('uv');
    const flat=geometry.index?geometry.toNonIndexed():geometry;
    if(flat!==geometry)geometry.dispose();
    const rgb=new THREE.Color(color),values=new Float32Array(flat.getAttribute('position').count*3);
    for(let i=0;i<values.length;i+=3){values[i]=rgb.r;values[i+1]=rgb.g;values[i+2]=rgb.b;}
    flat.setAttribute('color',new THREE.BufferAttribute(values,3));this.parts[finish].push(flat);
  }
  mesh(g:THREE.BufferGeometry,c:number,p:Point,s:Point=[1,1,1],r:Point=[0,0,0],f:Finish='wood'){
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),new THREE.Vector3(...s));
    this.piece(g,c,f,matrix);
  }
  box(c:number,p:Point,s:Point,r:Point=[0,0,0],f:Finish='wood'){this.mesh(new THREE.BoxGeometry(1,1,1),c,p,s,r,f);}
  oval(c:number,p:Point,s:Point,r:Point=[0,0,0],f:Finish='wood'){
    const size=Math.max(...s),segments=size<.12?8:size<.25?12:16;
    this.mesh(new THREE.SphereGeometry(1,segments,Math.ceil(segments*.6)),c,p,s,r,f);
  }
  round(c:number,p:Point,profile:[number,number][],f:Finish='metal',depth=1){
    this.mesh(new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),32),c,p,[1,1,depth],[0,0,0],f);
  }
  ring(c:number,p:Point,radius:number,tube:number,vertical=false,f:Finish='metal'){
    this.mesh(new THREE.TorusGeometry(radius,tube,6,radius<.36?24:40),c,p,[1,1,1],[vertical?0:Math.PI/2,0,0],f);
  }
  stem(c:number,a:Point,b:Point,width:number,f:Finish='wood',endWidth=width){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),direction=end.clone().sub(start);
    const matrix=new THREE.Matrix4().compose(start.lerp(end,.5),new THREE.Quaternion().setFromUnitVectors(up,direction.clone().normalize()),new THREE.Vector3(1,1,1));
    this.piece(new THREE.CylinderGeometry(endWidth,width,direction.length(),10),c,f,matrix);
  }
  line(c:number,points:Point[],radius:number,f:Finish='metal'){
    this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),points.length*3,radius,6,false),c,[0,0,0],[1,1,1],[0,0,0],f);
  }
  finish(){
    for(const finish of Object.keys(this.parts) as Finish[]){
      const parts=this.parts[finish];if(!parts.length)continue;
      const geometry=mergeGeometries(parts);for(const g of parts)g.dispose();
      const mesh=new THREE.Mesh(geometry,materials[finish]);mesh.castShadow=finish!=='light';mesh.receiveShadow=true;
      this.group.add(mesh);
    }
    return this.group;
  }
}

function lamp(b:Joinery){
  b.round(bronze,[0,0,0],[[.17,0],[.18,.045],[.09,.08],[.06,.18],[.04,.40],[.13,.46],[.16,.5],[.12,.53]]);
  b.stem(0xffd19b,[0,.51,0],[0,.70,0],.048);
  b.oval(0xffd180,[0,.761,0],[.035,.089,.035],[0,0,-.13],'light');
}
function incense(b:Joinery){
  for(const a of [0,2.094,4.189])b.stem(bronze,[Math.sin(a)*.24,0,Math.cos(a)*.24],[Math.sin(a)*.19,.17,Math.cos(a)*.19],.047,'metal',.064);
  b.round(0x916737,[0,0,0],[[.14,.12],[.26,.16],[.32,.26],[.31,.36],[.24,.42],[.30,.45],[.30,.48],[.25,.48],[.23,.43]]);
  b.ring(bright,[0,.32,0],.315,.011);
  b.oval(0x786955,[0,.437,0],[.245,.022,.245]);
  for(const side of [-1,1])b.line(bronze,[[side*.25,.23,0],[side*.44,.33,0],[side*.47,.49,0],[side*.39,.51,0],[side*.31,.40,0]],.032);
  for(const [x,dx] of [[-.065,-.045],[0,.008],[.065,.054]]){
    b.stem(0x994232,[x,.44,0],[x+dx*.33,.61,.006],.009);
    b.stem(0xb79667,[x+dx*.33,.61,.006],[x+dx,.93,.012],.009);
    b.oval(0xf79954,[x+dx,.93,.012],[.013,.018,.013],[0,0,0],'light');
  }
}
function vase(b:Joinery,side:number){
  b.round(porcelain,[0,0,0],[[.11,0],[.12,.04],[.18,.12],[.20,.24],[.15,.36],[.065,.46],[.067,.55],[.095,.57],[.079,.60]],'wood');
  for(const [h,r] of [[.05,.114],[.24,.20],[.55,.08]])b.ring(blue,[0,h,0],r,.012,false,'wood');
  for(let i=0;i<3;i++){
    const x=(i-1)*.15,z=(i%2?.09:-.06),y=.83+i*.11;
    b.line(0x5c7744,[[0,.48,0],[x*.35,.7,z*.45],[x*side,y,z]],.013,'wood');
    b.oval(0x719157,[x*.57,.74,z*.48],[.076,.034,.03],[0,.1,side*.5]);
    for(let j=0;j<5;j++){const a=j*Math.PI*2/5;b.oval(j%2?0xe5b0ac:0xf1cbc4,[x*side+.041*Math.sin(a),y,z+.041*Math.cos(a)],[.045,.061,.03],[-.35,a,0]);}
    b.oval(bright,[x*side,y+.018,z],[.03,.027,.03]);
  }
}
function bench(b:Joinery,width:number){
  b.box(mahogany,[0,.52,0],[width,.14,.55]);b.box(wood,[0,.39,0],[width-.12,.15,.32]);
  for(const x of [-width*.36,width*.36]){b.box(wood,[x,.22,0],[.17,.44,.37]);b.box(mahogany,[x,.055,0],[.31,.11,.51]);}
}
function altar(b:Joinery,small=false){
  const width=small?2.08:6.2,depth=small?.72:1.94,top=small?.88:1.34;
  const zfront=depth*.5;
  for(const x of [-1,1])for(const z of [-1,1]){
    b.box(wood,[x*(width*.5-.16),top*.45,z*(depth*.5-.12)],[.22,top*.89,.19]);
    b.box(mahogany,[x*(width*.5-.16),.08,z*(depth*.5-.12)],[.31,.16,.27]);
  }
  b.box(vermilion,[0,top*.60,.02],[width-.18,top*.45,depth-.15]);
  b.box(wood,[0,top-.10,0],[width,.20,depth]);b.box(gold,[0,top-.07,zfront],[width-.09,.037,.028],[0,0,0],'metal');
  for(const x of [-1,0,1]){
    const cx=x*width*.295,w=width*.12,cy=top*.625;
    b.box(0x602b25,[cx,cy,zfront-.055],[w*2,.23,.045]);
    for(const k of [-1,1])b.line(gold,[[cx+k*w,cy,zfront-.023],[cx+k*w*.56,cy+.055,zfront-.023],[cx+k*w*.15,cy-.019,zfront-.023],[cx,cy+.071,zfront-.023]],small?.009:.016);
  }
  if(small){
    b.at(-.76,top,.00,.68,()=>lamp(b));b.at(.76,top,.00,.68,()=>lamp(b));
    return;
  }
  const backboard=new THREE.Shape();
  backboard.moveTo(-1.68,0);backboard.lineTo(-1.68,2.45);
  backboard.bezierCurveTo(-1.68,2.78,-1.44,2.95,-1.25,3.02);
  backboard.bezierCurveTo(-.87,3.13,-.47,3.28,0,3.56);
  backboard.bezierCurveTo(.47,3.28,.87,3.13,1.25,3.02);
  backboard.bezierCurveTo(1.44,2.95,1.68,2.78,1.68,2.45);
  backboard.lineTo(1.68,0);backboard.closePath();
  b.mesh(new THREE.ExtrudeGeometry(backboard,{depth:.055,bevelEnabled:true,bevelSegments:2,bevelSize:.028,bevelThickness:.018}),0x632e26,[0,top,-1.11]);
  for(const side of [-1,1]){
    b.line(0xab7947,[[side*1.60,top+.10,-1.035],[side*1.60,top+2.40,-1.035],[side*1.46,top+2.82,-1.035],[side*1.18,top+2.98,-1.035],[side*.54,top+3.21,-1.035],[0,top+3.48,-1.035]],.012);
  }
  // A lower offering table leaves the lotus pedestal visible behind the censer.
  const offeringsZ=1.10;
  b.box(mahogany,[0,.92,offeringsZ],[1.46,.11,.52]);
  b.box(vermilion,[0,.79,offeringsZ],[1.29,.17,.39]);
  b.box(gold,[0,.89,offeringsZ+.26],[1.37,.022,.018],[0,0,0],'metal');
  for(const x of [-.55,.55])for(const z of [-.16,.16])
    b.box(wood,[x,.40,offeringsZ+z],[.13,.80,.13]);
  b.at(0,.978,offeringsZ,1.12,()=>incense(b));
  for(const side of [-1,1]){
    b.at(side*2.57,top,-.24,1.28,()=>vase(b,side));b.at(side*1.81,top,.41,1.15,()=>lamp(b));
  }
  b.at(-1.06,top,.57,.83,()=>{
    b.round(porcelain,[0,0,0],[[.15,0],[.18,.05],[.31,.08],[.34,.12],[.26,.10]],'wood');
    for(const [x,y,z,c] of [[-.12,.17,.04,0xe3a348],[.12,.16,.02,0xdf9841],[.01,.16,-.12,0x9db765],[0,.29,0,0xe3ac52]])b.oval(c,[x,y,z],[.115,.117,.116]);
  });
  for(const x of [.78,1.00,1.22])b.round(porcelain,[x,top,.61],[[.058,0],[.074,.032],[.088,.135],[.066,.139],[.06,.08]],'wood');
}

function bellFrame(b:Joinery){
  for(const x of [-1.35,1.35]){
    b.box(0x676259,[x,.12,0],[.52,.24,.76]);b.box(wood,[x,1.59,0],[.31,2.85,.33]);
    b.box(mahogany,[x,2.85,0],[.48,.18,.47]);b.box(bronze,[x,2.96,0],[.47,.045,.44],[0,0,0],'metal');
    b.stem(mahogany,[x,2.41,0],[x*.68,2.96,0],.082);
  }
  b.box(wood,[0,3.08,0],[3.14,.28,.36]);
  b.box(mahogany,[0,3.26,0],[3.30,.12,.43]);b.box(gold,[0,3.23,.216],[2.72,.028,.02],[0,0,0],'metal');
  b.box(wood,[0,2.96,.71],[.18,.18,1.66]);b.stem(mahogany,[0,3.11,.1],[0,2.98,1.44],.058);
  b.ring(0x66533c,[0,2.53,0],.16,.045,true);b.stem(dark,[0,2.64,0],[0,2.98,0],.038,'metal');
  b.round(0x8a7248,[0,0,0],[[.50,.76],[.54,.67],[.61,.65],[.64,.70],[.60,.79],[.55,.84],[.505,1.40],[.47,1.82],[.395,2.09],[.29,2.22],[.16,2.27],[.06,2.29]]);
  for(const [y,r] of [[.71,.63],[.82,.567],[1.01,.542],[1.66,.49],[1.73,.485],[2.04,.41]])b.ring(bronze,[0,y,0],r,.019);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,r=.53,sa=Math.sin(a),ca=Math.cos(a);
    b.oval(i%2?0xa99261:bronze,[sa*r,1.23,ca*r],[.077,.084,.033],[0,a,0],'metal');
    for(let j=0;j<3;j++)b.oval(gold,[sa*.456,1.82+j*.068,ca*.456],[.026,.026,.026],[0,0,0],'metal');
  }
  for(const s of [-1,1])b.line(bronze,[[0,2.23,0],[s*.19,2.27,0],[s*.18,2.41,0],[s*.07,2.44,0],[0,2.33,0]],.045);
}
function bellStriker(b:Joinery){
  for(const z of [.92,1.42]){
    b.stem(0x6b5743,[0,0,z],[-.055,-1.87,z],.018);
    b.stem(0x876c48,[0,0,z],[.055,-1.87,z],.018);
  }
  b.stem(mahogany,[0,-1.9,.76],[0,-1.9,1.70],.094,'wood',.084);
  b.stem(0x473124,[0,-1.9,.72],[0,-1.9,.80],.105);
  b.stem(bronze,[0,-1.9,1.46],[0,-1.9,1.50],.093,'metal');
}
function woodenFish(b:Joinery){
  b.box(wood,[0,.20,0],[.75,.33,.59]);b.box(mahogany,[0,.39,0],[.88,.084,.69]);
  b.oval(vermilion,[0,.47,0],[.39,.102,.30]);
  b.oval(0xad5f2b,[-.04,.69,0],[.33,.21,.24],[0,0,-.07]);
  // The carved slit curls round the head of the wooden fish.
  b.line(0x442c20,[[-.27,.65,.12],[-.14,.69,.212],[.035,.72,.221],[.15,.77,.15],[.12,.80,.13]],.019,'wood');
  b.line(0xc87e42,[[.13,.69,-.06],[.28,.86,-.035],[.37,.82,-.01],[.33,.73,.075],[.22,.73,.08]],.055,'wood');
  b.oval(dark,[.19,.77,.148],[.018,.018,.012]);
}
function mat(b:Joinery,x:number,z:number){
  b.box(0xa47744,[x,.016,z],[.93,.032,1.28]);b.box(0xb69465,[x,.038,z],[.84,.02,1.18]);
  for(const s of [-1,1]){
    b.box(0x976f45,[x+s*.343,.051,z],[.022,.006,1.01]);
    b.box(0x976f45,[x,.051,z+s*.49],[.678,.006,.021]);
  }
  b.oval(0x94613a,[x,.123,z-.28],[.292,.10,.217]);
}

export class TempleInterior {
  readonly group=new THREE.Group();
  readonly statuesReady: Promise<void>;
  private bellPivot=new THREE.Group();
  private fishPivot=new THREE.Group();
  private age:Record<TempleInstrument,number>={bell:Infinity,'wooden-fish':Infinity};

  constructor(){
    this.group.name='Nội thất chánh điện và pháp đường';
    const hall=new Joinery();
    hall.at(MAIN_ALTAR.x,MAIN_ALTAR.y,MAIN_ALTAR.z,1,()=>altar(hall));
    for(const seat of HALL_BENCHES)hall.at(seat.x,seat.y,seat.z,1,()=>bench(hall,2.45));
    hall.at(.5,5,0,1,()=>{for(const x of [-2.05,0,2.05])for(const z of [-2.75,-.83,1.09])mat(hall,x,z);});
    const bell=INSTRUMENTS.bell,fish=INSTRUMENTS['wooden-fish'];
    hall.at(bell.x,bell.y,bell.z,1,()=>bellFrame(hall));
    hall.at(fish.x,fish.y,fish.z,1,()=>woodenFish(hall));
    const hallMeshes=hall.finish();hallMeshes.name='Chánh điện';this.group.add(hallMeshes);
    const striker=new Joinery();bellStriker(striker);this.bellPivot.add(striker.finish());
    this.bellPivot.position.set(bell.x,bell.y+2.95,bell.z);
    const mallet=new Joinery();
    mallet.stem(0x9c623a,[0,0,0],[-.32,.17,.02],.024);
    mallet.oval(0xd4a261,[-.34,.18,.02],[.065,.054,.056]);
    this.fishPivot.add(mallet.finish());this.fishPivot.position.set(fish.x+.40,fish.y+.82,fish.z+.09);
    this.group.add(this.bellPivot,this.fishPivot);
    const sutra=new Joinery();
    sutra.at(SUTRA_ALTAR.x,SUTRA_ALTAR.y,SUTRA_ALTAR.z,1,()=>altar(sutra,true));
    const sutraMeshes=sutra.finish();sutraMeshes.name='Pháp đường';this.group.add(sutraMeshes);
    this.statuesReady = typeof window === 'undefined' ? Promise.resolve() : Promise.all([
      this.mountStatue(hallMeshes, 'tuong-phat-thep-vang', MAIN_ALTAR, 1.34, -.12, 3.34),
      this.mountStatue(sutraMeshes, 'tuong-phat-phap-duong', SUTRA_ALTAR, .88, .01, 1.21),
    ]).then(() => undefined);
    // Gentle side light brings out the gilding under the roof.
    const shrineLight=new THREE.PointLight(0xffead1,29,11,2);
    shrineLight.position.set(MAIN_ALTAR.x-.75,MAIN_ALTAR.y+4.8,MAIN_ALTAR.z+3.2);
    const lecternLight=new THREE.PointLight(0xffe7cd,15,5,2);
    lecternLight.position.set(SUTRA_ALTAR.x-.35,SUTRA_ALTAR.y+2.75,SUTRA_ALTAR.z+1.85);
    this.group.add(shrineLight,lecternLight);
  }
  private async mountStatue(parent: THREE.Object3D, asset: string, altar: typeof MAIN_ALTAR, tableHeight: number, depth: number, height: number) {
    const url = `/models/${asset}.glb`;
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const loader = new GLTFLoader();
      const { scene } = await loader.loadAsync(url);
      scene.name = asset;
      scene.scale.setScalar(height);
      scene.position.set(altar.x, altar.y + tableHeight, altar.z + depth);
      scene.traverse(node => {
        if (node instanceof THREE.Mesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });
      parent.add(scene);
    } catch (error) {
      console.error(`Không tải được tượng tại ${url}`, error);
    }
  }

  strike(id:TempleInstrument){this.age[id]=0;}
  update(dt:number){
    if(this.age.bell<1.8){this.age.bell+=dt;const t=this.age.bell;this.bellPivot.rotation.x=.175*Math.exp(-4.3*t)*Math.cos(12*t);}
    else if(this.bellPivot.rotation.x)this.bellPivot.rotation.x=0;
    if(this.age['wooden-fish']<.62){this.age['wooden-fish']+=dt;const t=this.age['wooden-fish'];this.fishPivot.rotation.z=.38*Math.exp(-8*t)*Math.cos(17*t);}
    else if(this.fishPivot.rotation.z)this.fishPivot.rotation.z=0;
  }
}
