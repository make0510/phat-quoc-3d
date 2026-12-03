import { collides, PLAYER_RADIUS } from '../shared/physics.js';
import { key, Material, type Vec3, type VoxelMap } from '../shared/world.js';

type Arrival=Vec3&{yaw:number;pitch:number};
const directions=[[1,0],[-1,0],[0,1],[0,-1]] as const;
const nearby:Vec3[]=[];
// Named destinations are trusted. Search their immediate surroundings once in distance order,
// keeping the person's feet on a real floor and away from decorative ledges.
for(let ix=-32;ix<=32;ix++)for(let iz=-32;iz<=32;iz++){
  const x=ix/4,z=iz/4;
  if(x*x+z*z>64)continue;
  for(const y of [0,-1,1,-2,2])nearby.push({x,y,z});
}
const squared=(p:Vec3)=>p.x*p.x+p.y*p.y+p.z*p.z;
nearby.sort((a,b)=>squared(a)-squared(b)||Math.abs(a.y)-Math.abs(b.y));

export function safeArrival(origin:Arrival,voxels:VoxelMap,decor:ReadonlyMap<string,string>,obstacle:(p:Vec3)=>boolean):Arrival|undefined{
  function clear(p:Vec3){
    if(collides(p,voxels,obstacle))return false;
    const floor=Math.floor(p.y-.05);
    for(const x of [p.x-PLAYER_RADIUS,p.x+PLAYER_RADIUS])for(const z of [p.z-PLAYER_RADIUS,p.z+PLAYER_RADIUS]){
      const k=key(Math.floor(x),floor,Math.floor(z)),material=voxels.get(k);
      if(!material||material===Material.Water||material===Material.Wall||material===Material.Leaf||material===Material.Roof||decor.has(k))return false;
    }
    return true;
  }
  for(const offset of nearby){
    const p={...origin,x:origin.x+offset.x,y:origin.y+offset.y,z:origin.z+offset.z};
    if(p.y<1||!clear(p))continue;
    // A gap just wide enough for the body between parked cars may have no walking exit.
    if(directions.some(([x,z])=>clear({...p,x:p.x+x*.45,z:p.z+z*.45})))return p;
  }
}
