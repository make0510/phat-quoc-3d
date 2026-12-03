import { CHUNK_SIZE, key, parseKey, type VoxelMap } from './world.js';
export const chunkKey=(x:number,y:number,z:number)=>key(Math.floor(x/CHUNK_SIZE),Math.floor(y/CHUNK_SIZE),Math.floor(z/CHUNK_SIZE));
export function affectedChunks(x:number,y:number,z:number) {
  const result=new Set([chunkKey(x,y,z)]);
  for(const [axis,p] of [[0,x],[1,y],[2,z]]) {
    const mod=((p%CHUNK_SIZE)+CHUNK_SIZE)%CHUNK_SIZE;
    for(const delta of (mod===0?[-1]:mod===CHUNK_SIZE-1?[1]:[])) {
      const pos=[x,y,z]; pos[axis]+=delta; result.add(chunkKey(...pos as [number,number,number]));
    }
  }
  return result;
}
// Winding is outward; one quad per exposed face, merged into one geometry per chunk.
const faces=[
  {n:[1,0,0],v:[[1,0,0],[1,1,0],[1,0,1],[1,1,1]],shade:0.88},
  {n:[-1,0,0],v:[[0,0,1],[0,1,1],[0,0,0],[0,1,0]],shade:0.76},
  {n:[0,1,0],v:[[0,1,1],[1,1,1],[0,1,0],[1,1,0]],shade:1},
  {n:[0,-1,0],v:[[0,0,0],[1,0,0],[0,0,1],[1,0,1]],shade:0.62},
  {n:[0,0,1],v:[[1,0,1],[1,1,1],[0,0,1],[0,1,1]],shade:0.9},
  {n:[0,0,-1],v:[[0,0,0],[0,1,0],[1,0,0],[1,1,0]],shade:0.8},
];
export type MeshData={positions:number[];normals:number[];colors:number[];uvs:number[];indices:number[];faces:number};
export function meshChunk(chunk:string, voxels:VoxelMap, color:(m:number)=>[number,number,number], occluders:VoxelMap=voxels,visible?:(k:string)=>boolean):MeshData {
  const c=parseKey(chunk); const out:MeshData={positions:[],normals:[],colors:[],uvs:[],indices:[],faces:0};
  const min=[c.x*CHUNK_SIZE,c.y*CHUNK_SIZE,c.z*CHUNK_SIZE];
  for(let x=min[0];x<min[0]+CHUNK_SIZE;x++) for(let y=min[1];y<min[1]+CHUNK_SIZE;y++) for(let z=min[2];z<min[2]+CHUNK_SIZE;z++) {
    const k=key(x,y,z),m=voxels.get(k); if(!m||(visible&&!visible(k))) continue;
    const rgb=color(m); const variation=0.94+0.06*Math.abs(Math.sin(x*127.1+y*311.7+z*74.7));
    for(const f of faces) {
      if(occluders.has(key(x+f.n[0],y+f.n[1],z+f.n[2]))) continue;
      const offset=out.positions.length/3;
      for(const v of f.v) { out.positions.push(x+v[0],y+v[1],z+v[2]); out.normals.push(...f.n); out.colors.push(...rgb.map(n=>n*f.shade*variation)); }
      const col=(m-1)%4,row=Math.floor((m-1)/4),pad=.003;
      for(const [u,v] of [[0,0],[0,1],[1,0],[1,1]])out.uvs.push(col/4+pad+u*(.25-pad*2),1-(row+1)/4+pad+v*(.25-pad*2));
      out.indices.push(offset,offset+1,offset+2,offset+2,offset+1,offset+3); out.faces++;
    }
  }
  return out;
}
