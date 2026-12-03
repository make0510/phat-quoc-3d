import * as THREE from 'three';
import {
  BANYAN_BIN, BANYAN_TREE, FALL_MS, GROUND_PATCH_LIMIT, LEAVES_PER_PATCH,
  groveBlocksWalker, insideBanyan, leafCount, type BanyanLeaf, type GroveAction
} from '../../shared/banyan.js';
import type { Vec3 } from '../../shared/world.js';
import { banyanLeafGeometry, createBanyanGarden, sample } from './banyan-garden.js';

const leafPalette=['#ca9144','#cbb04e','#be7236','#c6a646','#a4a047','#d7b554','#a6673d','#cb9a53'].map(hex=>new THREE.Color(hex));
const floorY=BANYAN_TREE.y+.031, tau=2*Math.PI;
const leafColor=(seed:number)=>leafPalette[Math.min(leafPalette.length-1,Math.floor(seed*leafPalette.length))];
type Blade={x:number;z:number;seed:number;bornAt:number;lift:number;delay:number};
type Patch={blades:Blade[];matrices?:Float32Array;colors?:Float32Array;seen:number;loose:boolean;sweptUntil:number};
type Flight={from:THREE.Vector3;to:THREE.Vector3;seed:number;age:number;duration:number;pour:boolean};

function blade(leaf:BanyanLeaf,index:number,count:number):Blade {
  if(count===1)return {...leaf,lift:0,delay:0};
  const k=leaf.seed*100003+index*31, seed=sample(k);
  const angle=sample(k+1)*tau,radius=Math.sqrt(sample(k+2))*.59;
  const dx=radius*Math.cos(angle),dz=radius*Math.sin(angle);
  let x=leaf.x+dx,z=leaf.z+dz;
  if(!insideBanyan({x,z,y:floorY})||groveBlocksWalker({x,z,y:floorY})){x=leaf.x;z=leaf.z;}
  return {x,z,seed,bornAt:leaf.bornAt,lift:.032*sample(k+3),delay:.22*sample(k+4)};
}

function poseBlade(obj:THREE.Object3D,leaf:Blade,t:number){
  const seed=leaf.seed,phase=seed*tau;
  obj.scale.setScalar(1.02+.37*((seed*17)%1));
  if(t>=1){
    obj.position.set(leaf.x,floorY+leaf.lift,leaf.z);
    obj.rotation.set(0,phase,0,'YXZ');
    return;
  }
  const s=1-t, dx=leaf.x-BANYAN_TREE.x,dz=leaf.z-BANYAN_TREE.z;
  const dist=Math.hypot(dx,dz)||1,crownRadius=Math.min(dist,4.55);
  const startX=BANYAN_TREE.x+dx*crownRadius/dist,startZ=BANYAN_TREE.z+dz*crownRadius/dist;
  const sway=Math.sin(Math.PI*t)*.55;
  obj.position.set(
    THREE.MathUtils.lerp(startX,leaf.x,t)+Math.sin(t*9+phase)*sway,
    floorY+leaf.lift+(4.9+1.25*seed)*s**1.05+.11*Math.sin(13*t+phase)*sway,
    THREE.MathUtils.lerp(startZ,leaf.z,t)+Math.cos(t*8+phase)*sway);
  obj.rotation.set(Math.sin(phase+9*t)*.82*s,phase+Math.sin(t*6)*.63*s,Math.cos(phase+11*t)*1.04*s,'YXZ');
}
const fallProgress=(leaf:Blade,epoch:number)=>THREE.MathUtils.clamp(((epoch-leaf.bornAt)/FALL_MS-leaf.delay)/(1-leaf.delay),0,1);

/** The last leaf lands when the server opens the patch for sweeping. */
export function restingOrFalling(obj:THREE.Object3D,leaf:BanyanLeaf,epoch:number,index=0){
  const item=blade(leaf,index,leafCount(leaf));
  poseBlade(obj,item,fallProgress(item,epoch));
}

function dustpanPosition(p:Vec3,yaw:number,raised:boolean){
  const x=-.29,z=raised?-.61:-.57;
  return new THREE.Vector3(p.x+x*Math.cos(yaw)+z*Math.sin(yaw),p.y+(raised?.93:.10),p.z-x*Math.sin(yaw)+z*Math.cos(yaw));
}

function instanced(geometry:THREE.BufferGeometry,material:THREE.Material,capacity:number,name:string){
  const mesh=new THREE.InstancedMesh(geometry,material,capacity);
  mesh.name=name;mesh.count=0;mesh.receiveShadow=true;
  mesh.setColorAt(0,leafPalette[0]);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(-18,4,58),14);
  return mesh;
}

function upload(mesh:THREE.InstancedMesh,count:number){
  mesh.count=count;
  if(!count)return;
  for(const attribute of [mesh.instanceMatrix,mesh.instanceColor!]){
    attribute.clearUpdateRanges();attribute.addUpdateRange(0,count*attribute.itemSize);attribute.needsUpdate=true;
  }
}

/** Settled transforms are baked once per patch. Only falling or swept leaves are posed every frame. */
export class BanyanLeafField{
  readonly group=new THREE.Group();
  private readonly geometry=banyanLeafGeometry(false);
  private readonly material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  private readonly ground=instanced(this.geometry,this.material,GROUND_PATCH_LIMIT*LEAVES_PER_PATCH,'la-da');
  private moving=instanced(this.geometry,this.material,512,'la-da-dang-bay');
  private readonly pose=new THREE.Object3D();
  private patches=new Map<string,Patch>();
  private falling=new Set<Patch>();
  private settled=new Set<Patch>();
  private flights:Flight[]=[];
  private groundDirty=false;
  private epoch=Date.now();
  protected elapsed=0;
  private generation=0;

  constructor(){this.group.add(this.ground,this.moving);}

  private hide(patch:Patch){
    patch.loose=false;
    this.falling.delete(patch);
    if(this.settled.delete(patch))this.groundDirty=true;
  }

  sync(leaves:Iterable<BanyanLeaf>,serverTime:number){
    this.epoch=serverTime;this.generation++;
    for(const leaf of leaves){
      let patch=this.patches.get(leaf.id);
      if(!patch){
        const count=leafCount(leaf);
        patch={blades:Array.from({length:count},(_,i)=>blade(leaf,i,count)),seen:this.generation,loose:false,sweptUntil:0};
        this.patches.set(leaf.id,patch);
      }
      patch.seen=this.generation;
      if(leaf.carrier){patch.sweptUntil=0;if(patch.loose)this.hide(patch);}
      else if(!patch.loose&&this.epoch>=patch.sweptUntil){
        patch.loose=true;
        if(this.epoch-leaf.bornAt>=FALL_MS){this.settled.add(patch);this.groundDirty=true;}
        else this.falling.add(patch);
      }
    }
    for(const [id,patch] of this.patches){
      if(patch.seen===this.generation)continue;
      if(patch.loose)this.hide(patch);
      // Colyseus can deliver the removal patch just ahead of its basket event.
      if(this.epoch-patch.blades[0].bornAt>FALL_MS&&this.generation-patch.seen>2)this.patches.delete(id);
    }
  }

  work(action:GroveAction,leafIds:readonly string[],feet:Vec3,yaw:number,total=leafIds.length){
    if(action!=='sweep'&&action!=='empty')return;
    const pour=action==='empty',pan=dustpanPosition(feet,yaw,pour);
    let remaining=total;
    for(const [i,id] of leafIds.entries()){
      const patch=this.patches.get(id);
      if(patch){this.hide(patch);patch.sweptUntil=this.epoch+900;}
      const count=patch?.blades.length??Math.max(1,Math.round(remaining/(leafIds.length-i)));
      for(let j=0;j<count;j++){
        const item=patch?.blades[j],seed=item?.seed??sample(i*43+j);
        const from=pan.clone(),to=pan.clone();
        if(pour){
          from.x+=(seed-.5)*.23;from.z+=(sample(seed*55)-.5)*.17;
          to.set(BANYAN_BIN.x+Math.sin(seed*16)*.22,BANYAN_BIN.y+.20,BANYAN_BIN.z+Math.cos(seed*18)*.20);
        }else{
          if(item)from.set(item.x,floorY+item.lift,item.z);
          to.x+=(seed-.5)*.19;to.z+=(sample(seed*13)-.5)*.12;
        }
        this.flights.push({from,to,seed,age:-(pour?.10:.06)-seed*(pour?.25:.16),duration:(pour?.42:.28)+.10*seed,pour});
      }
      remaining-=count;
    }
  }

  private refreshGround(){
    let offset=0;
    for(const patch of this.settled){
      if(!patch.matrices||!patch.colors){
        patch.matrices=new Float32Array(patch.blades.length*16);patch.colors=new Float32Array(patch.blades.length*3);
        for(const [i,item] of patch.blades.entries()){
          poseBlade(this.pose,item,1);this.pose.updateMatrix();this.pose.matrix.toArray(patch.matrices,i*16);
          leafColor(item.seed).toArray(patch.colors,i*3);
        }
      }
      this.ground.instanceMatrix.array.set(patch.matrices,offset*16);
      this.ground.instanceColor!.array.set(patch.colors,offset*3);
      offset+=patch.blades.length;
    }
    upload(this.ground,offset);
    this.groundDirty=false;
  }

  update(dt:number){
    this.elapsed+=dt;this.epoch+=dt*1000;
    let needed=this.flights.length;
    for(const patch of this.falling){
      if(this.epoch-patch.blades[0].bornAt>=FALL_MS){
        this.falling.delete(patch);this.settled.add(patch);this.groundDirty=true;
      }else needed+=patch.blades.length;
    }
    if(this.groundDirty)this.refreshGround();
    if(needed>this.moving.instanceMatrix.count){
      this.group.remove(this.moving);this.moving.dispose();
      this.moving=instanced(this.geometry,this.material,2**Math.ceil(Math.log2(needed)),'la-da-dang-bay');
      this.group.add(this.moving);
    }
    let count=0;
    for(const patch of this.falling)for(const item of patch.blades){
      poseBlade(this.pose,item,fallProgress(item,this.epoch));this.pose.updateMatrix();
      this.moving.setMatrixAt(count,this.pose.matrix);this.moving.setColorAt(count++,leafColor(item.seed));
    }
    let live=0;
    for(const f of this.flights){
      f.age+=dt;
      if(f.age>f.duration)continue;
      this.flights[live++]=f;
      const t=THREE.MathUtils.clamp(f.age/f.duration,0,1),u=THREE.MathUtils.smoothstep(t,0,1);
      this.pose.position.lerpVectors(f.from,f.to,u);
      this.pose.position.y+=(f.pour?.44+.12*f.seed:.055+.09*f.seed)*Math.sin(t*Math.PI);
      this.pose.rotation.set(Math.sin(t*5)*.61,f.seed*tau+t*2.2,Math.sin(t*9+f.seed)*.55*t,'YXZ');
      this.pose.scale.setScalar(1.10-.35*t);this.pose.updateMatrix();
      this.moving.setMatrixAt(count,this.pose.matrix);this.moving.setColorAt(count++,leafColor(f.seed));
    }
    this.flights.length=live;
    upload(this.moving,count);
  }
}

export class BanyanGrove extends BanyanLeafField{
  private readonly crown:THREE.Group;
  constructor(){
    super();this.group.name='san-quyet-la-da';this.crown=createBanyanGarden(this.group);
  }
  override update(dt:number){
    super.update(dt);
    this.crown.rotation.z=.0034*Math.sin(this.elapsed*.74)+.0021*Math.sin(this.elapsed*1.61);
    this.crown.rotation.x=.0022*Math.sin(this.elapsed*.57);
  }
}
