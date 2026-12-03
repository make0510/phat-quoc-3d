import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAN_CAPACITY } from '../../shared/banyan.js';

export type BroomPose = {stroke:number; load?:number; empty?:boolean};
export type Point = [number, number, number];

const up=new THREE.Vector3(0,1,0);

/** Bake small differently coloured parts into a single draw call. */
export class PaintedParts {
  private parts: THREE.BufferGeometry[]=[];
  add(shape:THREE.BufferGeometry, color:string){
    const geo=shape.index?shape.toNonIndexed():shape;
    if(geo!==shape)shape.dispose();
    geo.deleteAttribute('uv');
    const pos=geo.getAttribute('position'),rgb=new THREE.Color(color),colors=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++)rgb.toArray(colors,i*3);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));this.parts.push(geo);
  }
  addPainted(shape:THREE.BufferGeometry){ this.parts.push(shape); }
  rod(a:Point,b:Point,r0:number,r1:number,tint:string,sides=7){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const shape=new THREE.CylinderGeometry(r1,r0,delta.length(),sides,1);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()));
    const mid=start.lerp(end,.5);this.add(shape.translate(mid.x,mid.y,mid.z),tint);
  }
  box(w:number,h:number,d:number,p:Point,tint:string){
    this.add(new THREE.BoxGeometry(w,h,d).translate(...p),tint);
  }
  mesh(){
    const geometry=mergeGeometries(this.parts)!;
    for(const geo of this.parts)geo.dispose();
    this.parts=[];
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,side:THREE.DoubleSide}));
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }
}

/** Fan-shaped Vietnamese chổi đót. The fan and rattan bindings stay legible at gameplay scale. */
export function makeBroom(){
  const p=new PaintedParts();
  p.rod([0,-.75,0],[0,.24,0],.021,.018,'#ab7947',10);
  for(const y of [-.56,-.35,-.07,.18])p.rod([0,y,0],[0,y+.016,0],.023,.023,'#795936',10);
  const tips=['#d5a45b','#dcba77','#b48a4c','#efca7e','#c39553'];
  for(let i=0;i<21;i++){
    const f=(i-10)/10, x=f*.234;
    const start:Point=[f*.022,-.67,.005];
    const middle:Point=[x*.55,-.914,.015*Math.cos(i*3.1)];
    const tip:Point=[x,-1.13+.043*f*f,-.046+.016*Math.sin(i*2.4)];
    p.rod(start,middle,.010,.014,tips[i%5],4);
    p.rod(middle,tip,.014,.007,tips[i%5],4);
  }
  for(const [y,r] of [[-.68,.032],[-.704,.039],[-.73,.046],[-.754,.051]])p.rod([0,y,0],[0,y+.014,0],r,r,'#6c593a',10);
  const mesh=p.mesh();mesh.name='choi-dot';return mesh;
}

/** A long-handled bamboo dustpan with a low lip, raised sides and a visible woven floor. */
export function makeDustpan(){
  const p=new PaintedParts();
  p.rod([0,-.70,0],[0,.13,0],.018,.022,'#966b3e',8);
  p.rod([-.17,-.71,-.012],[.17,-.71,-.012],.023,.023,'#735934',7);
  const base=new THREE.BufferGeometry(),corners=[-.17,-.713,0,.17,-.713,0,.22,-.738,-.34,-.22,-.738,-.34];
  base.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));base.setIndex([0,1,2,0,2,3]);base.computeVertexNormals();p.add(base,'#b89964');
  for(const side of [-1,1]){
    const wall=new THREE.BufferGeometry();
    wall.setAttribute('position',new THREE.Float32BufferAttribute([side*.17,-.713,0,side*.17,-.616,0,side*.22,-.713,-.33,side*.22,-.738,-.34],3));
    wall.setIndex([0,1,2,0,2,3]);wall.computeVertexNormals();p.add(wall,'#b38a55');
    p.rod([side*.17,-.616,0],[side*.22,-.713,-.33],.011,.009,'#8e693a');
  }
  for(let i=1;i<9;i++){
    const t=i/9,w=.17+.05*t;
    p.rod([-w,-.709-.024*t,-.34*t],[w,-.709-.024*t,-.34*t],.0055,.0055,i%2?'#d0b47c':'#997344',5);
  }
  const mesh=p.mesh();mesh.name='ki-tre';return mesh;
}

export function broomGesture(b:BroomPose){
  const t=THREE.MathUtils.clamp(b.stroke,0,1);
  if(b.stroke<0)return {arc:0,contact:0,pour:0};
  const smooth=THREE.MathUtils.smoothstep;
  const contact=smooth(t,0,.28)*(1-smooth(t,.67,1));
  const arc=smooth(t,0,.24)-1.86*smooth(t,.24,.71)+.86*smooth(t,.71,1);
  return {arc:b.empty?0:arc,contact:b.empty?0:contact,pour:b.empty?Math.sin(t*Math.PI)**2:0};
}

/** Equipment is created on first use, so regular builders add no geometry to their rigs. */
export class BroomKit {
  private broom?:THREE.Mesh;
  private pan?:THREE.Mesh;
  private pile?:THREE.InstancedMesh;
  constructor(private right:THREE.Group,private left:THREE.Group){}
  show(active:boolean,load=0){
    if(active&&!this.broom){
      this.broom=makeBroom();this.pan=makeDustpan();
      const folded=new THREE.BufferGeometry();
      folded.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-1,-.40,0,-.05,0,.10,.10,.40,0,-.05,0,0,1],3));
      folded.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);folded.computeVertexNormals();
      this.pile=new THREE.InstancedMesh(folded,new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),PAN_CAPACITY);
      this.pile.name='la-trong-ki';
      this.pile.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-.61,-.17),.50);
      const obj=new THREE.Object3D(),colors=['#bb8a40','#d1ac59','#98753e','#c48f52'].map(hex=>new THREE.Color(hex));
      for(let i=0;i<PAN_CAPACITY;i++){
        const a=i*2.39996,r=Math.sqrt((i*.754877+.07)%1),height=i/PAN_CAPACITY;
        obj.position.set(Math.cos(a)*r*.125,-.707+height*.19+.006*Math.sin(i*2),-.17+Math.sin(a)*r*.108);
        obj.rotation.set(.13*Math.sin(i),i*1.19,.20*Math.cos(i*2));obj.scale.setScalar(.073+.014*((i*.381)%1));obj.updateMatrix();
        this.pile.setMatrixAt(i,obj.matrix);this.pile.setColorAt(i,colors[i%colors.length]);
      }
      this.pan.add(this.pile);this.left.add(this.pan);this.right.add(this.broom);
    }
    if(this.broom&&this.pan&&this.pile){
      this.broom.visible=this.pan.visible=active;this.pile.count=Math.min(PAN_CAPACITY,Math.max(0,Math.round(load)));
    }
  }
}
