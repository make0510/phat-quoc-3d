export const WORLD_ID = 'an-lac';
export const WORLD_VERSION = 2;
export const CHUNK_SIZE = 16;
export const BUILD_REACH = 7.5;
export const WORLD_LIMIT = 66;
export const WORLD_SOUTH_LIMIT = 105;
export const SPAWN = { x: 8.5, y: 1.001, z: 34.5 };
export type Vec3 = { x: number; y: number; z: number };
export type Block = Vec3 & { material: number };
export const Material = { Grass: 1, Dirt: 2, Stone: 3, Paving: 4, Wood: 5, Wall: 6, Roof: 7, Gold: 8, Leaf: 9, Water: 10, Scaffold: 11, Terracotta:12, Asphalt:14 } as const;
export const PALETTE: Record<number, string> = {
  1: '#6d9348', 2: '#807059', 3: '#c0c1ad', 4: '#b7b4a4', 5: '#78563e',
  6: '#bd8655', 7: '#705c45', 8: '#b7a16b', 9: '#416c39', 10: '#498b84', 11: '#98734a',12:'#b77451',13:'#9a876b',14:'#62696a',
};
export const MATERIAL_NAMES: Record<number, string> = {
  3: 'Đá nền', 5: 'Gỗ lim', 6: 'Tường vàng', 7: 'Ngói đất nung', 8: 'Trang trí mái',
};
export const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
export const parseKey = (k: string): Vec3 => { const [x, y, z] = k.split(',').map(Number); return { x, y, z }; };
export const neighbors = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const;
export type VoxelMap = Map<string, number>;
export const getVoxel = (map: VoxelMap, x: number, y: number, z: number) => map.get(key(Math.floor(x), Math.floor(y), Math.floor(z))) ?? 0;

export { generateArchitecture as createWorld } from './architecture.js';

// Voxel DDA: shared by server validation and the client targeting cursor.
export function raycast(origin: Vec3, direction: Vec3, maxDistance: number, occupied: (x:number,y:number,z:number)=>boolean): (Vec3 & {distance:number}) | null {
  const len=Math.hypot(direction.x,direction.y,direction.z);
  if(!Number.isFinite(len)||len<0.001) return null;
  const d=[direction.x/len,direction.y/len,direction.z/len];
  const p=[origin.x,origin.y,origin.z]; const cell=p.map(Math.floor);
  const step=d.map(v=>v>=0?1:-1);
  const delta=d.map(v=>Math.abs(v)>1e-9?Math.abs(1/v):Infinity);
  const next=d.map((v,i)=> Math.abs(v)>1e-9 ? ((cell[i]+(v>0?1:0))-p[i])/v : Infinity);
  let distance=0;
  while(distance<=maxDistance) {
    if(occupied(cell[0],cell[1],cell[2])) return {x:cell[0],y:cell[1],z:cell[2],distance};
    let axis=0; if(next[1]<next[axis]) axis=1; if(next[2]<next[axis]) axis=2;
    distance=next[axis]; cell[axis]+=step[axis]; next[axis]+=delta[axis];
  }
  return null;
}
