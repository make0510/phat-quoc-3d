import * as THREE from 'three';
import type {GameArea} from '../../shared/areas.js';
import {RESIDENTS,residentPose} from '../../shared/residents.js';
import {shaped} from './character-body.js';

type Form='ball'|'box'|'rod'|'hat'|'shirt';
type Point=[number,number,number];
type Batch={mesh:THREE.InstancedMesh;count:number};
const UP=new THREE.Vector3(0,1,0);

/** Local ambient characters share five instanced batches. All clients sample the same clock. */
export class Residents{
  readonly group=new THREE.Group();
  private readonly batches={} as Record<Form,Batch>;
  private readonly root=new THREE.Object3D();
  private readonly bone=new THREE.Object3D();
  private readonly direction=new THREE.Vector3();
  private readonly matrix=new THREE.Matrix4();
  private readonly tint=new THREE.Color();
  private serverOffset=Date.now()-performance.now();
  private lastUpdate=-Infinity;
  private lastArea?:GameArea;
  constructor(){
    const material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.88});
    const forms:Record<Form,THREE.BufferGeometry>={
      ball:new THREE.SphereGeometry(1,12,10),box:new THREE.BoxGeometry(1,1,1),
      rod:new THREE.CylinderGeometry(.85,1,1,9),hat:new THREE.ConeGeometry(1,1,24),
      shirt:shaped([[0,.165,.125],[.13,.187,.132],[.32,.178,.127],[.47,.19,.105],[.54,.098,.088]],16,.012),
    };
    for(const form of Object.keys(forms) as Form[]){
      const mesh=new THREE.InstancedMesh(forms[form],material,RESIDENTS.length*24);
      mesh.count=0;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.group.add(mesh);this.batches[form]={mesh,count:0};
    }
  }
  setClock(serverTime:number){
    if(Number.isFinite(serverTime))this.serverOffset=serverTime-performance.now();
  }
  private stamp(form:Form,color:number){
    const batch=this.batches[form],index=batch.count++;
    this.bone.updateMatrix();this.matrix.multiplyMatrices(this.root.matrix,this.bone.matrix);
    batch.mesh.setMatrixAt(index,this.matrix);batch.mesh.setColorAt(index,this.tint.setHex(color));
  }
  private solid(form:Form,color:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,rz=0){
    this.bone.position.set(x,y,z);this.bone.rotation.set(rx,0,rz);this.bone.scale.set(w,h,d);
    this.stamp(form,color);
  }
  private limb(a:Point,b:Point,radius:number,color:number,depth=1){
    this.direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=this.direction.length();
    this.bone.position.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
    this.bone.quaternion.setFromUnitVectors(UP,this.direction.multiplyScalar(1/length));
    this.bone.scale.set(radius,length,radius*depth);this.stamp('rod',color);
  }
  update(now:number,area:GameArea,porchOpen:boolean,camera:THREE.Vector3){
    if(now-this.lastUpdate<1000/30&&area===this.lastArea)return;
    this.lastUpdate=now;this.lastArea=area;
    for(const batch of Object.values(this.batches))batch.count=0;
    const seconds=(now+this.serverOffset)/1000;
    for(const [i,r] of RESIDENTS.entries()){
      if(r.area!==area||(r.needsPorch&&!porchOpen))continue;
      const p=residentPose(r,seconds);
      if((p.x-camera.x)**2+(p.z-camera.z)**2>140**2)continue;
      this.root.position.set(p.x,p.y,p.z);this.root.rotation.set(0,p.yaw,0);this.root.scale.setScalar(r.height/1.72);this.root.updateMatrix();
      const swing=Math.sin(p.phase),jog=r.action==='jog';
      const bob=p.walking?.028*Math.cos(p.phase*2):.005*Math.sin(p.phase);
      const sweep=r.action==='sweep',repair=r.action==='repair',book=r.action==='read',prayer=r.action==='pray';
      const hip=.78+bob,shoulder=hip+.53;
      const pants=i%3===0?0x443e39:i%3===1?0x455353:0x514843;
      const hair=i%4===0?0x63564b:0x322e2a;
      this.solid('shirt',r.color,0,hip,0,1,1,1);
      this.solid('rod',r.skin,0,shoulder+.046,0,.065,.115,.065);
      this.solid('ball',r.skin,0,shoulder+.204,-.008,.112,.155,.103);
      this.solid('ball',hair,0,shoulder+.288,.012,.113,.085,.105);
      this.solid('ball',r.skin,0,shoulder+.196,-.104,.022,.029,.021);
      for(const side of [-1,1]){
        this.solid('ball',0x39312c,side*.047,shoulder+.223,-.099,.012,.007,.007);
        this.solid('ball',r.skin,side*.105,shoulder+.197,.002,.02,.035,.023);
      }
      if(sweep||i===0)this.solid('hat',0xcbaa72,0,shoulder+.37,0,.278,.15,.278);
      if(i===1||i===7)this.solid('ball',hair,0,shoulder+.22,.108,.065,.07,.05);
      if(jog){this.solid('ball',r.color,0,shoulder+.298,-.006,.121,.075,.114);this.solid('box',r.color,0,shoulder+.286,-.109,.17,.016,.1);}
      const sway=sweep?.23*swing:0;
      const shaftTop:Point=[.08+sway,1.18,-.2],shaftBottom:Point=[-.25+sway*2,.105,-.60];
      for(const side of [-1,1]){
        const stride=side*swing,amplitude=p.walking?(jog?.3:.20):0;
        const foot:Point=[side*.1,.09+Math.max(0,-side*Math.cos(p.phase))*.12*(jog?1.5:1)*(p.walking?1:0),-.032+stride*amplitude];
        const knee:Point=[side*.104,hip*.52,-.044+stride*amplitude*.46-(jog?Math.max(0,-side*Math.cos(p.phase))*.1:0)];
        this.limb([side*.093,hip,0],knee,.096,pants,1.04);
        this.limb(knee,foot,.074,pants);
        this.solid('ball',0x413a32,foot[0],foot[1]-.028,foot[2]-.043,.07,.052,.122);
        const elbow:Point=[side*.227,shoulder-.24,.015];
        let hand:Point=[side*.23,shoulder-.48,-.015];
        if(p.walking){elbow[2]-=stride*(jog?.12:.075);hand[2]-=stride*amplitude;hand[1]+=jog?.11+stride*.06:0;}
        if(prayer){elbow[1]=1.05;hand=[side*.026,1.27,-.18];}
        if(book){hand=[side*.10,1.16,-.254];elbow[2]=-.055;}
        if(sweep){const f=side===1?.12:.5;hand=shaftTop.map((a,j)=>a+(shaftBottom[j]-a)*f) as Point;}
        if(repair){hand=side===1?[.19,1.17+.19*swing,-.28-.06*swing]:[-.12,.99,-.18];}
        this.limb([side*.151,shoulder-.025,0],elbow,.074,r.color);
        this.limb(elbow,hand,.048,r.skin);
        this.solid('ball',r.skin,...hand,.044,.056,.043);
      }
      if(sweep){
        this.limb(shaftBottom,shaftTop,.017,0x866644);
        this.solid('hat',0xc6a46c,shaftBottom[0],.118,shaftBottom[2],.145,.22,.092,-.23,swing*.15);
      }
      if(book){
        for(const side of [-1,1]){
          this.solid('box',0x735540,side*.065,1.16,-.249,.14,.018,.19,.4,-side*.17);
          this.solid('box',0xe1d5ad,side*.065,1.172,-.245,.132,.01,.18,.4,-side*.17);
        }
      }
      if(repair){
        const y=1.17+.19*swing,z=-.28-.06*swing;
        this.limb([.19,y,z],[.19,y+.14,z-.1],.018,0x856242);
        this.solid('box',0x787b78,.19,y+.14,z-.1,.14,.07,.07);
      }
    }
    for(const batch of Object.values(this.batches)){
      batch.mesh.count=batch.count;batch.mesh.instanceMatrix.needsUpdate=true;
      if(batch.mesh.instanceColor)batch.mesh.instanceColor.needsUpdate=true;
    }
  }
}
