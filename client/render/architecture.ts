import * as THREE from 'three';
import { key, parseKey, Material, type createWorld, type VoxelMap } from '../../shared/world.js';
import { roofHeight, type RoofSpec } from '../../shared/architecture.js';
import { woodTexture } from './textures.js';
import { BALANCE_STUMPS } from '../../shared/community-architecture.js';
import { SWING_PIVOT_Y, type GardenRide } from '../../shared/play-rides.js';
import { balanceLength } from '../play-garden.js';

type Instance={matrix:THREE.Matrix4;owner?:string;color:THREE.Color};
type Batch={geometry:THREE.BufferGeometry;material:THREE.Material;instances:Instance[];mesh?:THREE.InstancedMesh};
type Binding={batch:Batch;index:number;matrix:THREE.Matrix4};
type SurfaceBinding={geometry:THREE.BufferGeometry;start:number;indices:number[]};
const stone='#d3d1bd',gold='#ad935b',darkWood='#765039';
const jitter=(x:number,z:number)=>{const v=Math.sin(x*127.1+z*311.7)*43758.5453;return v-Math.floor(v);};
const hidden=new THREE.Matrix4().makeScale(0,0,0);

function courseFlag(finish:boolean) {
  const flag=new THREE.Group();
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.065,2.2,6),new THREE.MeshStandardMaterial({color:'#a78250'}));
  pole.position.y=1.1;flag.add(pole);
  const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(.9,-.08);
  if(finish){shape.lineTo(.63,-.26);shape.lineTo(.9,-.45);}else shape.lineTo(.13,-.50);
  shape.lineTo(0,-.48);shape.closePath();
  const fabric=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshStandardMaterial({color:finish?'#ffcd45':'#19a071',side:THREE.DoubleSide}));
  fabric.position.y=2.17;flag.add(fabric);return flag;
}

function barrelTile() {
  const positions:number[]=[],indices:number[]=[];
  for(let end=0;end<2;end++)for(let i=0;i<=6;i++){
    const a=i/6*Math.PI;positions.push(Math.cos(a)*.165,Math.sin(a)*.08,end===0?-.29:.29);
  }
  for(let i=0;i<6;i++)indices.push(i,i+1,i+7,i+1,i+8,i+7);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

function lotusPetal() {
  // Embossed section with a rounded heel, folded sides, and a pointed crown.
  const vertices=[0,0,0, -.49,.45,.03, -.38,.79,.03, 0,1,0, .38,.79,.03, .49,.45,.03, 0,.55,.24, 0,.55,-.04];
  const triangles:number[]=[];
  for(let i=0;i<6;i++){const j=(i+1)%6;triangles.push(i,6,j,i,j,7);}
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(triangles);geometry.computeVertexNormals();return geometry;
}

/** Small architectural pieces are instanced by material; each piece has a voxel owner. */
export class ArchitectureRenderer {
  group=new THREE.Group();private batches=new Map<string,Batch>();
  private bindings=new Map<string,Binding[]>();private surfaces=new Map<string,SurfaceBinding[]>();
  private finishFlag=courseFlag(true);
  private swingPivot=new THREE.Matrix4();
  private swingRotation=new THREE.Matrix4();
  private swingInstance=new THREE.Matrix4();
  private temp=new THREE.Object3D();private up=new THREE.Vector3(0,1,0);
  constructor(private world:ReturnType<typeof createWorld>,private voxels:VoxelMap) {
    const wood=new THREE.MeshStandardMaterial({color:'#ffffff',map:woodTexture(),roughness:.88});
    const plain=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.88});
    const metal=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.5,metalness:.25});
    const add=(id:string,g:THREE.BufferGeometry,m:THREE.Material=plain)=>this.batches.set(id,{geometry:g,material:m,instances:[]});
    add('wood-box',new THREE.BoxGeometry(1,1,1),wood);add('wood-column',new THREE.CylinderGeometry(.5,.5,1,12),wood);
    add('stone-box',new THREE.BoxGeometry(1,1,1));add('stone-column',new THREE.CylinderGeometry(.5,.5,1,10));
    add('baluster',new THREE.LatheGeometry([new THREE.Vector2(.12,0),new THREE.Vector2(.1,.08),new THREE.Vector2(.07,.2),new THREE.Vector2(.12,.3),new THREE.Vector2(.065,.4),new THREE.Vector2(.1,.57)],8));
    add('gold-box',new THREE.BoxGeometry(1,1,1),metal);add('orb',new THREE.IcosahedronGeometry(.5,1));
    add('ring',new THREE.TorusGeometry(.5,.07,6,20));
    add('lotus-petal',lotusPetal());
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.55,.08,0),new THREE.Vector3(1,.45,0),new THREE.Vector3(1.2,1.05,0),new THREE.Vector3(1.15,1.65,0)]);
    add('horn',new THREE.TubeGeometry(curve,18,.085,5,false));add('tile',barrelTile());
    for(const roof of world.roofs)this.buildRoof(roof);
    const startFlag=courseFlag(false),start=BALANCE_STUMPS[0];startFlag.position.set(start.x+.1,1,start.z-.35);
    this.group.add(startFlag,this.finishFlag);
    for(const [k,shape] of world.shapes){
      const p=parseKey(k),m=world.design.get(k)??world.terrain.get(k);if(!m)continue;
      const x=p.x+.5,y=p.y,z=p.z+.5;
      if(shape==='column'){
        const isStone=m===Material.Stone;
        this.emit(isStone?'stone-column':'wood-column',x,y+.5,z,.69,1,.69,isStone?stone:darkWood,k);
        if(isStone){this.emit('stone-column',x,y+.12,z,.94,.24,.94,stone,k);this.emit('stone-column',x,y+.9,z,.84,.2,.84,stone,k);}
        if(!world.shapes.has(key(p.x,p.y+1,p.z))){this.emit('wood-box',x,y+.86,z,1.2,.3,1.1,'#644024',k);this.emit('gold-box',x,y+.62,z,.79,.1,.79,gold,k);}
      }
      if(shape==='lattice-x'||shape==='lattice-z'){
        const angle=shape==='lattice-z'?Math.PI/2:0;
        const local=(dx:number,dy:number,sx:number,sy:number,c=darkWood)=>this.emit('wood-box',x+Math.cos(angle)*dx,y+dy,z-Math.sin(angle)*dx,sx,sy,.13,c,k,angle);
        local(-.46,.5,.08,1);local(.46,.5,.08,1);local(0,.06,.92,.12);local(0,.94,.92,.12);
        for(const dx of [-.24,0,.24])local(dx,.5,.035,.8,'#856340');
        for(const dy of [.27,.5,.73])local(0,dy,.88,.032,'#856340');
        if((p.x+p.y+p.z)%3===0)this.emit('gold-box',x,y+.5,z,.10,.10,.17,gold,k,angle);
      }
      if(shape==='rail-x'||shape==='rail-z'){
        const a=shape==='rail-z'?Math.PI/2:0;
        this.emit('stone-box',x,y+.08,z,1,.16,.34,stone,k,a);
        this.emit('stone-box',x,y+.82,z,1.06,.17,.34,'#e2ddc7',k,a);
        for(const dx of [-.33,0,.33])this.emit('baluster',x+Math.cos(a)*dx,y+.18,z-Math.sin(a)*dx,1,1,1,stone,k);
        if((p.x+p.z)%3===0){this.emit('stone-box',x,y+.55,z,.24,1.1,.24,stone,k);this.emit('orb',x,y+1.17,z,.35,.4,.35,'#e4dfca',k);}
      }
      if(shape==='lotus-base'){
        this.emit('stone-column',x,y+.5,z,1.65,1,1.65,'#cdccb9',k);
        if(y===1||y===4)this.emit('stone-column',x,y+.18,z,2.05,.32,2.05,stone,k);
        if(y===3||y===4){
          // Flare a carved lotus capital beneath the entire suspended sanctuary.
          const scale=y===4?1.22:.76;
          for(let i=0;i<12;i++){
            const a=(i+(y===4?.5:0))*Math.PI/6;
            const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(1.07,a,0,'YXZ'));
            this.emit('lotus-petal',x+Math.sin(a)*.73,y+.10,z+Math.cos(a)*.73,1.75*scale,2.65*scale,1.8,
              y===4?'#d8b3a0':'#ac917e',k,0,q);
          }
        }
      }
      if(shape==='bench'){
        this.emit('wood-box',x,y+.44,z,1.02,.16,.64,'#a27b50',k);
        this.emit('wood-box',x,y+.87,z+.30,1.02,.22,.11,'#937244',k);
        for(const dx of [-.38,.38]){
          this.emit('wood-box',x+dx,y+.2,z,.10,.4,.45,darkWood,k);
          this.emit('wood-box',x+dx,y+.59,z+.29,.08,.56,.08,darkWood,k);
        }
      }
      if(shape==='lectern'){
        this.emit('wood-box',x,y+.14,z,.96,.28,.84,darkWood,k);
        this.emit('wood-box',x,y+.56,z,.56,.66,.52,'#94623c',k);
        const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.18);
        this.emit('wood-box',x,y+.94,z,.98,.12,.70,'#78482d',k,0,q);
        for(const side of [-1,1])this.emit('stone-box',x+side*.18,y+1.03,z,.33,.05,.49,'#f2e5c6',k,0,q);
      }
      if(shape==='lantern'){
        this.emit('gold-box',x,y+.88,z,.16,.25,.16,gold,k);
        this.emit('orb',x,y+.55,z,.65,.7,.65,'#b64d34',k);
        for(const h of [.29,.81])this.emit('gold-box',x,y+h,z,.42,.08,.42,'#dbc386',k);
        this.emit('gold-box',x,y+.16,z,.095,.24,.095,gold,k);
      }
      if(shape==='swing-seat'){
        this.emit('wood-box',x,y+.5,z,1,.14,.62,'#ab6940',k);
        this.emit('stone-column',x,y+.78,z,.045,.44,.045,'#e4d4ac',k);
      }
      if(shape==='rope')this.emit('stone-column',x,y+.5,z,.048,1.01,.048,'#d9c599',k);
      if(shape==='slide'){
        const slope=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/4);
        this.emit('stone-box',x,y+.5,z,1.005,.09,1.42,'#648c86',k,0,slope);
        const sides=p.x===44?[-.44,.44]:p.x===45?[-.44]:[.44];
        for(const dx of sides)this.emit('wood-box',x+dx,y+.65,z,.10,.20,1.42,'#b6763e',k,0,slope);
      }
      if(shape==='balance-log'){
        this.emit('wood-column',x,y+.45,z,.95,.90,.95,darkWood,k);
        this.emit('stone-column',x,y+.94,z,.98,.11,.98,'#c49d69',k);
        this.emit('stone-column',x,y+.994,z,.54,.012,.54,'#9d794e',k);
      }
      if(shape==='finial'){
        this.emit('stone-box',x,y+.12,z,1,.24,.32,stone,k);
        this.emit('gold-box',x,y+.26,z,1,.06,.2,gold,k);
      }
    }
    for(const [k,m] of world.terrain)if(m===Material.Scaffold){
      const p=parseKey(k);
      if(world.shapes.get(k)==='scaffold'||p.y===30)this.emit('wood-box',p.x+.5,p.y+.92,p.z+.5,.98,.16,.96,'#987346',k);
      else this.emit('wood-column',p.x+.5,p.y+.5,p.z+.5,.16,1,.16,'#89673d',k);
    }
    // Decorative lantern caps stay attached to their construction voxel.
    for(const x of [-8,8]){const owner=key(x,4,24);this.emit('stone-box',x+.5,5.12,24.5,1.25,.22,1.25,stone,owner);this.emit('orb',x+.5,5.48,24.5,.6,.65,.6,'#c4bba1',owner);}
    this.finalize();this.sync();
  }
  private emit(id:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:string,owner?:string,yaw=0,orientation?:THREE.Quaternion) {
    const batch=this.batches.get(id)!;this.temp.position.set(x,y,z);this.temp.scale.set(sx,sy,sz);
    this.temp.rotation.set(0,yaw,0);if(orientation)this.temp.quaternion.copy(orientation);this.temp.updateMatrix();
    batch.instances.push({matrix:this.temp.matrix.clone(),owner,color:new THREE.Color(color)});
  }
  private buildRoof(r:RoofSpec) {
    const positions:number[]=[],colors:number[]=[],indices:number[]=[];
    const cells:{key:string;start:number;indices:number[]}[]=[];
    const tilePalette:Record<string,[string,number,number,number]>={
      'one-pillar':['#893e32',.038,.44,.34], 'garden-temple':['#b86541',.052,.49,.42],
      'reading-porch':['#985842',.051,.39,.40], 'sutra-hall':['#52675c',.385,.16,.34], 'play-garden':['#926b43',.092,.40,.40]
    };
    const finish=tilePalette[r.project];
    const baseColor=new THREE.Color(finish?.[0]??'#625444');
    const owners=[...this.world.roofCells].filter(([,id])=>id===r.id);
    for(const [owner] of owners){
      const {x,z}=parseKey(owner),start=indices.length;
      for(let ix=0;ix<2;ix++)for(let iz=0;iz<2;iz++){
        const offset=positions.length/3;
        for(const [u,v] of [[0,0],[0,1],[1,0],[1,1]]){
          const px=x+(ix+u)/2,pz=z+(iz+v)/2;positions.push(px,roofHeight(r,px,pz),pz);
          const c=baseColor.clone().multiplyScalar(.9+jitter(px,pz)*.17);colors.push(c.r,c.g,c.b);
        }
        indices.push(offset,offset+1,offset+2,offset+2,offset+1,offset+3);
      }
      cells.push({key:owner,start,indices:indices.slice(start)});
      for(let ix=0;ix<3;ix++)for(let iz=0;iz<2;iz++){
        const px=x+(ix+.5)/3,pz=z+(iz+.5)/2,h=roofHeight(r,px,pz);
        const dx=(roofHeight(r,px+.01,pz)-roofHeight(r,px-.01,pz))/.02;
        const dz=(roofHeight(r,px,pz+.01)-roofHeight(r,px,pz-.01))/.02;
        const q=new THREE.Quaternion().setFromUnitVectors(this.up,new THREE.Vector3(-dx,1,-dz).normalize());
        const c=new THREE.Color().setHSL((finish?.[1]??.085)+jitter(px,pz)*.018,(finish?.[2]??.18)+jitter(pz,px)*.12,(finish?.[3]??.27)+jitter(px+4,pz)*.10);
        this.emit('tile',px,h+.045,pz,1,1,1,c.getStyle(),owner,0,q);
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    const roofMesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide}));roofMesh.castShadow=true;roofMesh.receiveShadow=true;this.group.add(roofMesh);
    for(const c of cells){const list=this.surfaces.get(c.key)??[];list.push({geometry:g,start:c.start,indices:c.indices});this.surfaces.set(c.key,list);}
    const anchor=(x:number,z:number)=>key(Math.floor(x),Math.floor(roofHeight(r,Math.floor(x)+.5,Math.floor(z)+.5)),Math.floor(z));
    // Tiered eave fascia and small bracket sets under the roof edge.
    for(const side of [-1,1]){
      const z=r.cz+side*(r.halfDepth-.18);
      for(let x=Math.ceil(r.cx-r.halfWidth);x<r.cx+r.halfWidth;x++){
        const h=roofHeight(r,x+.5,z),owner=anchor(x+.5,z);
        this.emit('wood-box',x+.5,h-.19,z,1.02,.28,.48,'#684832',owner);
        this.emit('gold-box',x+.5,h-.02,z+side*.12,1.02,.065,.1,'#b39962',owner);
        if(x%2===0){for(let j=0;j<3;j++)this.emit('wood-box',x+.5,h-.42-j*.22,z-side*(.15+j*.13),.9-j*.23,.17,.48+j*.18,j%2===0?'#8d6742':'#785336',owner);this.emit('gold-box',x+.5,h-.39,z+side*.16,.25,.14,.1,gold,owner);}
      }
    }
    for(const side of [-1,1]){
      const x=r.cx+side*(r.halfWidth-.2);
      for(let z=Math.ceil(r.cz-r.halfDepth);z<r.cz+r.halfDepth;z++){
        const h=roofHeight(r,x,z+.5),owner=anchor(x,z+.5);
        this.emit('wood-box',x,h-.2,z+.5,.46,.28,1.02,'#684832',owner);
        this.emit('gold-box',x+side*.1,h-.02,z+.5,.1,.06,1.02,gold,owner);
      }
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=r.cx+sx*(r.halfWidth-.5),z=r.cz+sz*(r.halfDepth-.5),h=roofHeight(r,x,z),owner=anchor(x,z);
      const a=Math.atan2(-sz,sx),scale=r.project==='main-hall'?1.25:.9;
      this.emit('horn',x,h+.1,z,scale,scale,scale,'#d2ceaf',owner,a);
      for(let i=0;i<5;i++){const t=i/4;this.emit('orb',x+sx*t*1.1*scale,h+.2+t*t*1.25*scale,z+sz*t*1.1*scale,.18,.3,.18,'#d2ceaf',owner);}
    }
    const ridge=Math.max(1,Math.floor(r.halfWidth-r.halfDepth));
    for(const sx of [-1,1]){
      const x=r.cx+sx*ridge,z=r.cz,h=roofHeight(r,x,z)+1.05,owner=anchor(x,z);
      this.emit('ring',x,h,z,1.25,1.25,1.25,stone,owner);
      for(let i=0;i<8;i++){const a=i/8*Math.PI*2;this.emit('orb',x+Math.sin(a)*.7,h+Math.cos(a)*.7,z,.2,.33,.18,'#d8d4bd',owner);}
      this.emit('orb',x,h,z,.5,.5,.25,gold,owner);
    }
  }
  private finalize() {
    for(const batch of this.batches.values()){
      if(!batch.instances.length)continue;
      const mesh=new THREE.InstancedMesh(batch.geometry,batch.material,batch.instances.length);mesh.castShadow=true;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);batch.mesh=mesh;
      batch.instances.forEach((instance,index)=>{
        mesh.setMatrixAt(index,instance.matrix);mesh.setColorAt(index,instance.color);
        if(instance.owner){const list=this.bindings.get(instance.owner)??[];list.push({batch,index,matrix:instance.matrix});this.bindings.set(instance.owner,list);}
      });
      // Bounds include all potential instances, even currently unbuilt cells.
      mesh.computeBoundingBox();mesh.computeBoundingSphere();this.group.add(mesh);
    }
  }
  poseSwing(ride:GardenRide,angle:number){
    const {x,z}=ride.entry;
    this.swingPivot.makeTranslation(x,SWING_PIVOT_Y,z)
      .multiply(this.swingRotation.makeRotationX(angle))
      .multiply(this.swingRotation.makeTranslation(-x,-SWING_PIVOT_Y,-z));
    for(const cell of ride.required){
      if(cell.y>=4)continue; // The crossbeam remains level.
      const owner=key(cell.x,cell.y,cell.z);
      if(!this.voxels.has(owner))continue;
      for(const binding of this.bindings.get(owner)??[]){
        const mesh=binding.batch.mesh!;
        this.swingInstance.multiplyMatrices(this.swingPivot,binding.matrix);
        mesh.setMatrixAt(binding.index,this.swingInstance);mesh.instanceMatrix.needsUpdate=true;
      }
    }
  }
  sync(){for(const owner of new Set([...this.bindings.keys(),...this.surfaces.keys()]))this.update(owner);}
  update(owner:string) {
    const present=this.voxels.has(owner);
    if(this.world.shapes.get(owner)==='balance-log'){
      const count=balanceLength(this.voxels);this.finishFlag.visible=count>1;
      if(count){const last=BALANCE_STUMPS[count-1];this.finishFlag.position.set(last.x+.85,1,last.z-.35);}
    }
    for(const b of this.bindings.get(owner)??[]){b.batch.mesh!.setMatrixAt(b.index,present?b.matrix:hidden);b.batch.mesh!.instanceMatrix.needsUpdate=true;}
    for(const surface of this.surfaces.get(owner)??[]){const indices=surface.geometry.index!;for(let i=0;i<surface.indices.length;i++)indices.setX(surface.start+i,present?surface.indices[i]:0);indices.needsUpdate=true;}
  }
}
