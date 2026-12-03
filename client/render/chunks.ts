import * as THREE from 'three';
import { chunkKey, affectedChunks, meshChunk } from '../../shared/mesher.js';
import { PALETTE, parseKey, type VoxelMap } from '../../shared/world.js';
import { voxelAtlas } from './textures.js';
const colors=new Map(Object.entries(PALETTE).map(([id,hex])=>[Number(id),new THREE.Color(hex).toArray() as [number,number,number]]));
export class ChunkRenderer {
  group=new THREE.Group();meshes=new Map<string,THREE.Mesh>();
  material:THREE.MeshStandardMaterial;
  constructor(public voxels:VoxelMap,public ghost=false,public occluders:VoxelMap=voxels,public visible?:(k:string)=>boolean) {
    this.material=new THREE.MeshStandardMaterial({vertexColors:!ghost,color:ghost?'#9fd7c3':'#ffffff',roughness:0.95,
      map:ghost?null:voxelAtlas(),transparent:ghost,opacity:ghost?0.23:1,depthWrite:!ghost,side:THREE.FrontSide,
      ...(ghost?{emissive:'#a0dcc8',emissiveIntensity:0.18,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}:{})});
    this.rebuildAll();
  }
  rebuildAll() {
    const chunks=new Set<string>();for(const k of this.voxels.keys()) {const p=parseKey(k);chunks.add(chunkKey(p.x,p.y,p.z));}
    for(const old of this.meshes.keys())chunks.add(old);
    for(const c of chunks)this.rebuild(c);
  }
  update(x:number,y:number,z:number) {for(const c of affectedChunks(x,y,z)) this.rebuild(c);}
  updateCells(cells:{x:number;y:number;z:number}[]) {const chunks=new Set<string>();for(const p of cells)for(const c of affectedChunks(p.x,p.y,p.z))chunks.add(c);for(const c of chunks)this.rebuild(c);}
  rebuild(c:string) {
    const old=this.meshes.get(c);if(old){this.group.remove(old);old.geometry.dispose();this.meshes.delete(c);}
    const data=meshChunk(c,this.voxels,m=>colors.get(m)??[1,1,1],this.occluders,this.visible);
    if(!data.positions.length)return;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(data.normals,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(data.uvs,2));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(data.colors,3));geometry.setIndex(data.indices);geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,this.material);mesh.receiveShadow=!this.ghost;mesh.castShadow=!this.ghost;mesh.renderOrder=this.ghost?1:0;
    this.group.add(mesh);this.meshes.set(c,mesh);
  }
}
