import { key,parseKey,neighbors,BUILD_REACH,Material,type Vec3,type VoxelMap,createWorld } from './world.js';
import { collides,EYE_HEIGHT,PLAYER_HEIGHT,intersectsBlock } from './physics.js';
import { placementError } from './building.js';
import type { ProjectId } from './architecture.js';
export type AssistPlan={target:Vec3;path:Vec3[]};
type Node={position:Vec3;parent:number;depth:number};
type TempleWorld=ReturnType<typeof createWorld>;

// Keep the solid and the future versions of a railing in the same routing footprint.
// Store vertical spans by column so stairs beneath an overhead ornament remain available.
const decorByWorld=new WeakMap<TempleWorld,Map<string,number[]>>();
function decorativeColumns(world:TempleWorld) {
  let columns=decorByWorld.get(world);
  if(columns)return columns;
  columns=new Map();
  for(const [k,shape] of world.shapes){
    if(shape==='scaffold')continue;
    const {x,y,z}=parseKey(k),column=`${x},${z}`;
    const heights=columns.get(column);
    if(heights)heights.push(y);else columns.set(column,[y]);
  }
  decorByWorld.set(world,columns);
  return columns;
}
// Walkable voxel surfaces, four directions, one-block jumps and clear drops to a solid landing.
// Runtime follows the route with stepBody; no coordinate teleport is used.
export function planAssist(world:ReturnType<typeof createWorld>,voxels:VoxelMap,from:Vec3,project:ProjectId,
  reserved:Set<string>,people:Vec3[],extra?:(p:Vec3)=>boolean,stage:'frame'|'course'|'all'='frame'):AssistPlan|null {
  const candidates:Vec3[]=[];let lowest=Infinity;
  for(const [k]of world.blueprint){
    if(voxels.has(k)||reserved.has(k)||world.owners.get(k)!==project)continue;
    const p=parseKey(k);if(!neighbors.some(([x,y,z])=>voxels.has(key(p.x+x,p.y+y,p.z+z))))continue;
    // Place the inner joint first when this brick would close its last exposed face.
    const sealsJoint=neighbors.some(([dx,dy,dz])=>{
      const x=p.x+dx,y=p.y+dy,z=p.z+dz,other=key(x,y,z);
      return world.blueprint.has(other)&&!voxels.has(other)&&neighbors.every(([ax,ay,az])=>
        ax===-dx&&ay===-dy&&az===-dz||voxels.has(key(x+ax,y+ay,z+az)));
    });
    if(sealsJoint)continue;
    candidates.push(p);lowest=Math.min(lowest,p.y);
  }
  if(!candidates.length)return null;
  // Seat the rail posts and beams borne by the screens before the surrounding deck or eave closes.
  const innerFrame=(p:Vec3)=>{
    const shape=world.shapes.get(key(p.x,p.y,p.z));
    if(shape==='rail-x'||shape==='rail-z'||shape==='column'||shape==='lattice-x'||shape==='lattice-z')return true;
    const below=world.shapes.get(key(p.x,p.y-1,p.z));
    return world.blueprint.get(key(p.x,p.y,p.z))===Material.Wood&&(below==='lattice-x'||below==='lattice-z');
  };
  const course=candidates.filter(p=>p.y<=lowest+1);
  const frame=stage==='frame'?course.filter(innerFrame):[];
  const batch=stage==='all'?candidates:frame.length?frame:course;
  const bins=new Map<string,Vec3[]>();
  for(const p of batch){
    const bin=`${Math.floor(p.x/8)},${Math.floor(p.z/8)}`;const list=bins.get(bin)??[];list.push(p);bins.set(bin,list);
  }
  const decorations=decorativeColumns(world);
  const onOrThroughDecor=(x:number,z:number,feet:number,head:number)=>{
    const heights=decorations.get(`${Math.floor(x)},${Math.floor(z)}`);
    return heights?.some(y=>y+1>=feet&&y<head)??false;
  };
  const physicallyOpen=(p:Vec3)=>p.y>=1&&p.y<=45&&!collides(p,voxels,extra)&&voxels.has(key(Math.floor(p.x),p.y-1,Math.floor(p.z)));
  const cache=new Map<string,boolean>();
  const stand=(p:Vec3)=>{
    const k=key(p.x,p.y,p.z);let result=cache.get(k);
    if(result===undefined){
      const support=voxels.get(key(Math.floor(p.x),p.y-1,Math.floor(p.z)));
      result=physicallyOpen(p)&&support!==Material.Water&&support!==Material.Wall&&!onOrThroughDecor(p.x,p.z,p.y,p.y+PLAYER_HEIGHT);
      cache.set(k,result);
    }
    return result;
  };
  const start={x:Math.floor(from.x)+.5,y:Math.round(from.y),z:Math.floor(from.z)+.5};
  if(!physicallyOpen(start))return null;
  // Manual play may leave a builder on a railing or wall. Allow a first step off that surface.
  const leavingUnsafeSurface=!stand(start);
  // Include the work stairs, their landings and the full approach from the avatar.
  const center=world.projects.find(p=>p.id===project)!.center;
  const minX=Math.min(start.x-4,center.x-30),maxX=Math.max(start.x+4,center.x+30);
  const minZ=Math.min(start.z-4,center.z-30),maxZ=Math.max(start.z+4,center.z+30);
  const edgeCache=new Map<string,Vec3[]>();
  const links=(p:Vec3)=>{
    const cell=key(p.x,p.y,p.z),cached=edgeCache.get(cell);if(cached)return cached;
    const out:Vec3[]=[];
    for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=p.x+dx,z=p.z+dz;
      if(x<minX||x>maxX||z<minZ||z>maxZ)continue;
      let floor=p.y;
      while(floor>=0&&!voxels.has(key(Math.floor(x),floor,Math.floor(z))))floor--;
      const next={x,y:floor+1,z};
      if(!stand(next))continue;
      // Ensure space above the takeoff/landing edges; stepBody checks the exact arc.
      const high=Math.max(p.y,next.y);
      const jumping=next.y>p.y;
      // A one-block stair jump rises above the tread before landing. On a descent, cover the whole drop.
      const head=(jumping?p.y+1.6:high)+PLAYER_HEIGHT;
      if((p!==start||!leavingUnsafeSurface)&&onOrThroughDecor(p.x,p.z,p.y,head))continue;
      if(onOrThroughDecor(x,z,next.y,head))continue;
      if(collides({x:p.x,y:high,z:p.z},voxels,extra)||collides({x:(p.x+next.x)/2,y:high,z:(p.z+next.z)/2},voxels,extra)||collides({x,y:high,z},voxels,extra))continue;
      out.push(next);
    }
    edgeCache.set(cell,out);return out;
  };
  // Before closing a roof or a wall, make sure the mason can still leave the work bay.
  const unsafe=new Map<string,Set<string>>();
  const escape=(p:Vec3,brick:Vec3)=>{
    const cell=key(brick.x,brick.y,brick.z),failed=unsafe.get(cell);
    const queue=[p],seen=new Set([key(p.x,p.y,p.z)]);
    if(failed?.has(key(p.x,p.y,p.z)))return false;
    for(let i=0;i<queue.length&&i<1500;i++){
      const at=queue[i],floor=voxels.get(key(Math.floor(at.x),at.y-1,Math.floor(at.z)));
      if(at.y<=3||floor===Material.Scaffold)return true;
      for(const next of links(at)){
        const k=key(next.x,next.y,next.z);
        if(seen.has(k)||failed?.has(k)||intersectsBlock(next,brick))continue;
        // A newly placed brick can also block the arc of a jump or a vertical descent.
        if(brick.y>=Math.min(at.y,next.y)&&brick.y<Math.max(at.y,next.y)+2&&Math.floor(next.x)===brick.x&&Math.floor(next.z)===brick.z)continue;
        seen.add(k);queue.push(next);
      }
    }
    if(queue.length<=1500){const group=failed??new Set<string>();for(const k of seen)group.add(k);unsafe.set(cell,group);}
    return false;
  };
  const nodes:Node[]=[{position:start,parent:-1,depth:0}],visited=new Set([key(start.x,start.y,start.z)]);
  let fallback:{index:number;target:Vec3;depth:number}|undefined;
  const finish=(index:number,target:Vec3):AssistPlan=>{const path:Vec3[]=[];for(let i=index;i>=0;i=nodes[i].parent)path.push(nodes[i].position);path.reverse();if(leavingUnsafeSurface)path.shift();return{target,path};};
  for(let index=0;index<nodes.length&&index<30000;index++){
    const node=nodes[index],p=node.position;
    if(fallback&&node.depth>fallback.depth+12)return finish(fallback.index,fallback.target);
    const bx=Math.floor(p.x/8),bz=Math.floor(p.z/8);
    const near:Vec3[]=[];
    if(index!==0||!leavingUnsafeSurface)for(let x=bx-1;x<=bx+1;x++)for(let z=bz-1;z<=bz+1;z++)near.push(...(bins.get(`${x},${z}`)??[]));
    near.sort((a,b)=>Math.hypot(a.x+.5-p.x,a.y+.5-p.y-EYE_HEIGHT,a.z+.5-p.z)-Math.hypot(b.x+.5-p.x,b.y+.5-p.y-EYE_HEIGHT,b.z+.5-p.z));
    for(const target of near){const distance=Math.hypot(target.x+.5-p.x,target.y+.5-p.y-EYE_HEIGHT,target.z+.5-p.z);
      if(distance>BUILD_REACH-.4)continue;
      if(placementError(target,p,world,voxels,[...people,p]))continue;
      // Reject a hairline view that exists only at the exact cell center.
      if([[.08,0],[-.08,0],[0,.08],[0,-.08]].some(([dx,dz])=>placementError(target,{x:p.x+dx,y:p.y+.04,z:p.z+dz},world,voxels,[...people,p])))continue;
      const close=distance<=3.3&&Math.hypot(target.x+.5-p.x,target.z+.5-p.z)>=.8;
      if((fallback&&!close)||!escape(p,target))continue;
      if(close)return finish(index,target);
      if(!fallback)fallback={index,target,depth:node.depth};
    }
    for(const next of links(p)){
      const k=key(next.x,next.y,next.z);
      if(!visited.has(k)){visited.add(k);nodes.push({position:next,parent:index,depth:node.depth+1});}
    }
  }
  if(fallback)return finish(fallback.index,fallback.target);
  if(frame.length&&frame.length<course.length)return planAssist(world,voxels,from,project,reserved,people,extra,'course');
  return stage!=='all'&&course.length<candidates.length?planAssist(world,voxels,from,project,reserved,people,extra,'all'):null;
}
