export const WORLD_ID = 'an-lac';
export const WORLD_VERSION = 1;
export const CHUNK_SIZE = 16;
export const BUILD_REACH = 7.5;
export const WORLD_LIMIT = 38;
export const SPAWN = { x: 0.5, y: 1.001, z: 19.5 };
export type Vec3 = { x: number; y: number; z: number };
export type Block = Vec3 & { material: number };
export const Material = { Grass: 1, Dirt: 2, Stone: 3, Paving: 4, Wood: 5, Wall: 6, Roof: 7, Gold: 8, Leaf: 9, Water: 10, Scaffold: 11 } as const;
export const PALETTE: Record<number, string> = {
  1: '#86ae65', 2: '#ac9674', 3: '#d6c8ae', 4: '#c89a7b', 5: '#804d39',
  6: '#f4dbac', 7: '#b85137', 8: '#dcb85c', 9: '#4f8955', 10: '#75b3ae', 11: '#b39768',
};
export const MATERIAL_NAMES: Record<number, string> = {
  3: 'Đá nền', 5: 'Gỗ lim', 6: 'Tường vàng', 7: 'Ngói đất nung', 8: 'Trang trí mái',
};
export const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
export const parseKey = (k: string): Vec3 => { const [x, y, z] = k.split(',').map(Number); return { x, y, z }; };
export const neighbors = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const;
export type VoxelMap = Map<string, number>;
export const getVoxel = (map: VoxelMap, x: number, y: number, z: number) => map.get(key(Math.floor(x), Math.floor(y), Math.floor(z))) ?? 0;

export function createWorld() {
  const terrain: VoxelMap = new Map();
  const design: VoxelMap = new Map();
  const fixed: VoxelMap = new Map();
  const set = (map: VoxelMap, x: number, y: number, z: number, m: number) => map.set(key(x,y,z), m);
  const box = (map: VoxelMap, x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, m: number) => {
    for (let x=x1;x<=x2;x++) for(let y=y1;y<=y2;y++) for(let z=z1;z<=z2;z++) set(map,x,y,z,m);
  };
  for(let x=-40;x<=40;x++) for(let z=-40;z<=40;z++) {
    let m: number = Material.Grass;
    if (Math.abs(x)<16 && z>-14 && z<26) m = Material.Paving;
    if (Math.abs(x)<=3 && z>=24) m = Material.Stone;
    if (Math.abs(x)>16 && Math.abs(x)<25 && z>5 && z<19) m = Material.Water;
    set(terrain,x,0,z,m);
    set(terrain,x,-1,z,Material.Dirt);
  }
  // Low walls and lantern plinths frame the courtyard.
  for(let z=-15;z<25;z++) for(const x of [-16,16]) {
    if(z>8 && z<15) continue;
    set(terrain,x,1,z,Material.Wall);
    if(z%5===0) { set(terrain,x,2,z,Material.Stone); set(terrain,x,3,z,Material.Gold); }
  }
  box(terrain,-16,16,1,2,-15,-15,Material.Wall);
  // Temple platform and front steps.
  box(terrain,-10,10,1,1,-9,9,Material.Stone);
  box(terrain,-4,4,1,1,10,10,Material.Stone);
  // Original voxel temple plan: five bays, warm walls, layered flared roof.
  for(const x of [-8,-4,0,4,8]) for(const z of [-7,7]) {
    box(design,x,x,2,7,z,z,Material.Wood);
    set(design,x,2,z,Material.Stone);
    set(design,x,7,z,Material.Gold);
  }
  for(let x=-8;x<=8;x++) for(let y=2;y<=6;y++) {
    if(y>=3 && y<=4 && x%4!==0) continue;
    set(design,x,y,-7,Material.Wall);
  }
  for(const x of [-8,8]) for(let z=-6;z<7;z++) for(let y=2;y<=6;y++) {
    if(y>=3 && y<=5 && Math.abs(z)%4!==0) continue;
    set(design,x,y,z,Material.Wall);
  }
  box(design,-8,8,7,7,-7,7,Material.Wood);
  // Hollow roof: two slopes, raised ridge and upturned corners.
  for(let x=-11;x<=11;x++) for(let z=-10;z<=10;z++) {
    const height = 8 + Math.floor((10-Math.abs(z))/2) + (Math.abs(x)>=10 && Math.abs(z)>=8 ? 1 : 0);
    set(design,x,height,z,Material.Roof);
    if(Math.abs(z)===10 || Math.abs(x)===11) set(design,x,height-1,z,Material.Gold);
  }
  box(design,-11,11,14,14,0,0,Material.Gold);
  for(const x of [-11,11]) { set(design,x,15,0,Material.Gold); set(design,x,16,0,Material.Roof); }
  // Half-built intentionally: seed foundations, west wing and back; leave east/front work visible.
  for(const [k,m] of design) {
    const {x,y,z}=parseKey(k);
    if (x < -1 || (y<=3 && z<5) || (y===7 && x<3) || (z<=-5 && x<5)) fixed.set(k,m);
  }
  // Walkable temporary staircase to the roof (one-voxel rises, use Space).
  for(let i=0;i<14;i++) box(terrain,13,14,1,i+1,11-i,11-i,Material.Scaffold);
  box(terrain,11,14,14,14,-3,-3,Material.Scaffold);
  // Three-opening entrance gate.
  for(const x of [-12,-5,5,12]) { box(terrain,x,x,1,6,26,27,Material.Wall); set(terrain,x,6,26,Material.Gold); }
  for(const [a,b] of [[-13,-5],[-5,5],[5,13]]) {
    box(terrain,a,b,6,6,26,27,Material.Wood);
    for(let z=24;z<=29;z++) box(terrain,a-1,b+1,7+Math.min(z-24,29-z),7+Math.min(z-24,29-z),z,z,Material.Roof);
  }
  // Deterministic trees: trunks and layered canopies; never overlap the building area.
  const trees=[[-27,0],[-30,14],[-29,-13],[-20,-23],[-8,-25],[6,-26],[22,-23],[29,-10],[29,1],[30,23],[-28,28],[22,32],[-19,34]];
  for(const [x,z] of trees) {
    box(terrain,x,x,1,6,z,z,Material.Wood);
    for(let y=5;y<=9;y++) { const r=y===9?1:y===5?2:3;
      for(let dx=-r;dx<=r;dx++) for(let dz=-r;dz<=r;dz++) if(Math.abs(dx)+Math.abs(dz)<r*2) set(terrain,x+dx,y,z+dz,Material.Leaf);
    }
  }
  // Stepped green hills at the horizon.
  for(const [cx,cz,h] of [[-35,-34,9],[-19,-36,6],[3,-37,8],[27,-35,11],[38,-20,8],[-38,-10,5]]) {
    for(let y=1;y<h;y++) { const r=h-y+2; for(let x=cx-r;x<=cx+r;x++) for(let z=cz-r;z<=cz+r;z++) if(Math.hypot(x-cx,z-cz)<r) set(terrain,x,y,z,Material.Grass); }
  }
  const base = new Map([...terrain,...fixed]);
  const blueprint = new Map([...design].filter(([k])=>!fixed.has(k)));
  return { terrain, fixed, design, blueprint, base };
}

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
