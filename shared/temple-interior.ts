import type { Vec3 } from './world.js';

export type TempleInstrument = 'bell' | 'wooden-fish';
export const MAIN_ALTAR = {x:.5,y:5,z:-8.25};
export const SUTRA_ALTAR = {x:38.5,y:2,z:-39.55};
export const INSTRUMENTS = {
  bell: {x:7.8,y:5,z:-5.1},
  'wooden-fish': {x:-4.4,y:5,z:-5.8},
} satisfies Record<TempleInstrument,Vec3>;
export const HALL_BENCHES = [
  {x:-8,y:5,z:.85},{x:-8,y:5,z:3.1},{x:8,y:5,z:.85},{x:8,y:5,z:3.1}
];

export function nearbyTempleInstrument(p:Vec3):TempleInstrument|undefined {
  for(const id of ['bell','wooden-fish'] as const){
    const spot=INSTRUMENTS[id];
    if(Math.abs(p.y-spot.y)<1.05&&Math.hypot(p.x-spot.x,p.z-spot.z)<2.55)return id;
  }
}

function footprint(p:Vec3,width:number,height:number,depth:number,dx=0,dy=0,dz=0) {
  return {left:p.x+dx-width/2,right:p.x+dx+width/2,bottom:p.y+dy,top:p.y+dy+height,
    back:p.z+dz-depth/2,front:p.z+dz+depth/2};
}
const bell=INSTRUMENTS.bell,fish=INSTRUMENTS['wooden-fish'];
const hallSolids=[
  footprint(MAIN_ALTAR,6.2,1.34,1.94),
  footprint(MAIN_ALTAR,1.46,.98,.52,0,0,1.10),
  footprint(MAIN_ALTAR,1.57,1.92,1.0,0,1.34,-.26),
  footprint(MAIN_ALTAR,.74,1.12,.61,0,3.13,-.23),
  footprint(bell,.32,3.18,.66,-1.35),footprint(bell,.32,3.18,.66,1.35),
  footprint(bell,3.1,.34,.37,0,2.97),
  footprint(bell,1.18,1.74,1.18,0,.65),
  footprint(fish,.83,.89,.69),
  ...HALL_BENCHES.map(seat=>footprint(seat,2.45,.73,.55)),
];
const sutraSolids=[footprint(SUTRA_ALTAR,2.08,.88,.72),footprint(SUTRA_ALTAR,.76,1.1,.49,0,.88,-.02)];

/** Fixed furnishings share their positions with the renderer. Floor mats and offerings need no collider. */
export function templeFurnitureOverlaps(p:Vec3,radius:number,height:number) {
  const hall=p.x>-11-radius&&p.x<11+radius&&p.z>-10-radius&&p.z<4+radius&&p.y<9.3&&p.y+height>5;
  const sutra=p.x>37-radius&&p.x<40+radius&&p.z>-40.1-radius&&p.z<-39+radius&&p.y<4.2&&p.y+height>2;
  if(!hall&&!sutra)return false;
  return (hall?hallSolids:sutraSolids).some(b=>p.x+radius>b.left&&p.x-radius<b.right&&
    p.z+radius>b.back&&p.z-radius<b.front&&p.y+height>b.bottom+.001&&p.y<b.top-.001);
}
