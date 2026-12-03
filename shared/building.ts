import { createWorld, key, neighbors, raycast, BUILD_REACH, type Vec3, type VoxelMap } from './world.js';
import { EYE_HEIGHT, intersectsBlock } from './physics.js';
export function placementError(request:Vec3,position:Vec3,world:ReturnType<typeof createWorld>,voxels:VoxelMap,players:Vec3[]) {
  const k=key(request.x,request.y,request.z);
  if(!world.blueprint.has(k))return 'BLUEPRINT';
  if(voxels.has(k))return 'OCCUPIED';
  const eye={x:position.x,y:position.y+EYE_HEIGHT,z:position.z};
  const direction={x:request.x+0.5-eye.x,y:request.y+0.5-eye.y,z:request.z+0.5-eye.z};
  const distance=Math.hypot(direction.x,direction.y,direction.z);
  if(distance>BUILD_REACH)return 'REACH';
  if(raycast(eye,direction,Math.max(0,distance-0.01),(x,y,z)=>voxels.has(key(x,y,z))))return 'BLOCKED';
  if(!neighbors.some(([x,y,z])=>voxels.has(key(request.x+x,request.y+y,request.z+z))))return 'SUPPORT';
  if(players.some(p=>intersectsBlock(p,request)))return 'PLAYER';
  return null;
}
