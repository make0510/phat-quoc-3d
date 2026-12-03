import type { ShapeKind } from './architecture.js';
import { key, Material, type Vec3, type VoxelMap } from './world.js';

/** Standing place on the south side of the courtyard waymarker. */
export const AREA_GATE={x:12.5,y:1.001,z:30.5};
export const AREA_SIGN={x:12.5,y:1,z:28.5};

export function nearAreaGate(p:Vec3){
  return Math.abs(p.y-AREA_GATE.y)<.45 && Math.hypot(p.x-AREA_GATE.x,p.z-AREA_GATE.z)<=2.1;
}

export function placeAreaGate(terrain:VoxelMap,shapes:Map<string,ShapeKind>){
  // The engraved stone is a real obstacle; the flush tiled threshold can be crossed from either side.
  const x=Math.floor(AREA_SIGN.x),z=Math.floor(AREA_SIGN.z);
  for(let dx=-1;dx<=1;dx++){
    for(let y=1;y<=2;y++){
      const k=key(x+dx,y,z);terrain.set(k,Material.Stone);shapes.set(k,'area-sign');
    }
    for(let dz=1;dz<=3;dz++)terrain.set(key(x+dx,0,z+dz),Material.Paving);
  }
}
