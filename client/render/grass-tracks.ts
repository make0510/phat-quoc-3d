import * as THREE from 'three';
import {getVoxel,Material,type VoxelMap} from '../../shared/world.js';
import type {VehiclePose} from '../../shared/vehicles.js';

const capacity=1280, life=44, up=.019;
type Contact={x:number;z:number;rider:string};
/** A pair of tyre ribbons on compressed grass. Marks use the actual axle positions, in world metres. */
export class GrassTracks{
  private readonly positions=new Float32Array(capacity*12);
  private readonly births=new Float32Array(capacity*4).fill(-life);
  private readonly geometry=new THREE.BufferGeometry();
  private readonly last=new Map<string,Contact>();
  private readonly material=new THREE.ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`attribute float born;attribute float edge;varying float side;varying float age;uniform float clock;
      void main(){side=edge;age=clock-born;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying float side;varying float age;
      void main(){float fade=1.0-smoothstep(18.0,44.0,age);
        gl_FragColor=vec4(.095,.147,.045,.48*fade*(1.0-smoothstep(.50,1.0,abs(side))));
        #include <colorspace_fragment>
      }`
  });
  readonly mesh=new THREE.Mesh(this.geometry,this.material);
  private cursor=0;
  private count=0;
  constructor(){
    const indices:number[]=[],edge:number[]=[];
    for(let i=0;i<capacity;i++){
      const b=i*4;indices.push(b,b+1,b+2,b+1,b+3,b+2);edge.push(-1,1,-1,1);
    }
    this.geometry.setIndex(indices);
    this.geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('born',new THREE.BufferAttribute(this.births,1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('edge',new THREE.Float32BufferAttribute(edge,1));
    this.geometry.setDrawRange(0,0);this.mesh.name='grass-tyre-tracks';this.mesh.frustumCulled=false;
  }
  clear(){
    this.last.clear();this.count=this.cursor=0;this.geometry.setDrawRange(0,0);
  }
  advance(dt:number){this.material.uniforms.clock.value+=dt;}
  wheel(v:VehiclePose,slot:number,local:THREE.Vector3,map:VoxelMap,teleport:boolean){
    const id=v.id+'/'+slot,cos=Math.cos(v.yaw),sin=Math.sin(v.yaw);
    const x=v.x+local.x*cos+local.z*sin,z=v.z-local.x*sin+local.z*cos;
    if(!v.rider||getVoxel(map,x,v.y-.07,z)!==Material.Grass){this.last.delete(id);return;}
    const prev=this.last.get(id);
    if(!prev||teleport||prev.rider!==v.rider){this.last.set(id,{x,z,rider:v.rider});return;}
    const dx=x-prev.x,dz=z-prev.z,length=Math.hypot(dx,dz);
    if(length<.16)return;
    if(length<1.8&&getVoxel(map,(x+prev.x)/2,v.y-.07,(z+prev.z)/2)===Material.Grass){
      const w=.115,nx=-dz/length*w,nz=dx/length*w,y=v.y+up,b=this.cursor*12;
      this.positions.set([prev.x-nx,y,prev.z-nz,prev.x+nx,y,prev.z+nz,x-nx,y,z-nz,x+nx,y,z+nz],b);
      this.births.fill(this.material.uniforms.clock.value,this.cursor*4,this.cursor*4+4);
      const pos=this.geometry.getAttribute('position') as THREE.BufferAttribute;
      const born=this.geometry.getAttribute('born') as THREE.BufferAttribute;
      pos.addUpdateRange(b,12);born.addUpdateRange(this.cursor*4,4);pos.needsUpdate=born.needsUpdate=true;
      this.cursor=(this.cursor+1)%capacity;this.count=Math.min(capacity,this.count+1);this.geometry.setDrawRange(0,this.count*6);
    }
    prev.x=x;prev.z=z;
  }
}
