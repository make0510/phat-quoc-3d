import type { ProjectId, RoofSpec, ShapeKind } from './architecture.js';
import { key, Material as M, type VoxelMap } from './world.js';

export const BALANCE_STUMPS = Array.from({length:7}, (_,i) => ({x:31+i*2,y:1,z:50+i%2}));

type BuildSite = {
  terrain: VoxelMap;
  owners: Map<string, ProjectId>;
  block(project:ProjectId,x:number,y:number,z:number,material:number,shape?:ShapeKind):void;
  volume(project:ProjectId,x1:number,x2:number,y1:number,y2:number,z1:number,z2:number,material:number,shape?:ShapeKind):void;
  tread(x:number,y:number,z:number):void;
  column(project:ProjectId,x:number,z:number,bottom:number,top:number):void;
  roof(spec:RoofSpec):void;
  box(map:VoxelMap,x1:number,x2:number,y1:number,y2:number,z1:number,z2:number,material:number):void;
};

/** Features in previously empty plots. Each unfinished component is serviceable from its public path. */
export function buildCommunityGrounds({terrain, owners, block, volume, column, roof, box, tread}:BuildSite) {
  const missing=new Set<string>();
  const ground=(x1:number,x2:number,z1:number,z2:number,material:number)=>
    box(terrain,x1,x2,0,0,z1,z2,material);
  const fit=(project:ProjectId,x:number,y:number,z:number,material:number,shape?:ShapeKind)=>{
    block(project,x,y,z,material,shape);
    missing.add(key(x,y,z));
  };
  const unfinished=(p:ProjectId,x:number,y:number,z:number)=>{
    const k=key(x,y,z);
    if(owners.get(k)===p)missing.add(k);
  };

  // A north cloister path joins the existing side aisles. The east path goes around the courtyard wall.
  ground(-47,53,-28,-25,M.Paving);
  ground(-25,-22,-26,-20,M.Paving);
  ground(49,52,-26,50,M.Paving);
  ground(23,52,51,53,M.Paving);

  // A square sanctuary on one central stone pier, with lotus brackets and a stepped footbridge.
  const lotus:ProjectId='one-pillar', lx=-36,lz=-43;
  ground(lx-10,lx+10,lz-10,lz+10,M.Stone);
  ground(lx-9,lx+9,lz-9,lz+9,M.Water);
  ground(lx-2,lx+2,lz+11,-27,M.Paving);
  volume(lotus,lx,lx,1,4,lz,lz,M.Stone,'lotus-base');
  volume(lotus,lx-4,lx+4,5,5,lz-4,lz+4,M.Wood);
  for(const x of [-3,3])for(const z of [-3,3])column(lotus,lx+x,lz+z,6,10);
  for(const x of [-3,3])volume(lotus,lx+x,lx+x,10,10,lz-3,lz+3,M.Wood);
  for(const z of [-3,3])volume(lotus,lx-3,lx+3,10,10,lz+z,lz+z,M.Wood);
  for(let d=-4;d<=4;d++) {
    block(lotus,lx+d,6,lz-4,M.Stone,'rail-x');
    if(Math.abs(d)>1)block(lotus,lx+d,6,lz+4,M.Stone,'rail-x');
    if(Math.abs(d)<4)for(const x of [-4,4])block(lotus,lx+x,6,lz+d,M.Stone,'rail-z');
  }
  roof({id:'lotus-single',project:lotus,cx:lx,cz:lz,halfWidth:5.6,halfDepth:5.6,eave:10,rise:3.6});
  for(let z=lz+5;z<=lz+14;z++){
    const height=5-Math.floor((z-(lz+5))/2);
    volume(lotus,lx-1,lx+1,height,height,z,z,M.Wood);
    for(const x of [lx-2,lx+2]) {
      block(lotus,x,height,z,M.Wood);
      block(lotus,x,height+1,z,M.Stone,'rail-z');
      if(z%3===0)volume(lotus,x,x,1,height-1,z,z,M.Stone,'column');
    }
  }
  for(const x of [-2,2])for(let z=lz+6;z<=lz+13;z+=2)
    unfinished(lotus,lx+x,6-Math.floor((z-lz-5)/2),z);
  for(let z=-2;z<=2;z++)unfinished(lotus,lx-4,6,lz+z);
  for(const x of [-3,3])fit(lotus,lx+x,7,lz+2,M.Gold,'lantern');
  for(let y=7;y<=9;y++)unfinished(lotus,lx-3,y,lz-3);
  for(let x=lx-4;x<=lx+4;x++)for(let y=10;y<=13;y++)unfinished(lotus,x,y,lz-5);

  // An open timber trestle along the back bank lets the mason repair the high lotus eaves.
  for(let i=0;i<8;i++)for(const x of [lx-4,lx-3]){
    tread(x,i+1,lz-16+i);
    if(i===3||i===7)box(terrain,x,x,1,i,lz-16+i,lz-16+i,M.Scaffold);
  }
  for(let x=lx-5;x<=lx+3;x++)for(let z=lz-9;z<=lz-8;z++)tread(x,8,z);
  box(terrain,lx+3,lx+3,1,7,lz-9,lz-9,M.Scaffold);

  // Timber temple with a long, low roof and a raised, tiled entry porch.
  const garden:ProjectId='garden-temple', gz=-45;
  ground(-15,15,gz-9,-28,M.Paving);
  volume(garden,-11,11,1,1,gz-5,gz+5,M.Stone);
  volume(garden,-5,5,1,1,gz+6,gz+7,M.Paving);
  for(const x of [-9,-3,3,9])for(const z of [gz-3,gz+3])column(garden,x,z,2,7);
  volume(garden,-9,9,7,7,gz-3,gz-3,M.Wood);
  volume(garden,-9,9,7,7,gz+3,gz+3,M.Wood);
  for(const x of [-9,9])volume(garden,x,x,7,7,gz-3,gz+3,M.Wood);
  // Lime walls and a three-bay facade; the central procession aisle is open.
  for(let x=-8;x<=8;x++){
    volume(garden,x,x,2,3,gz-3,gz-3,M.Wall);
    volume(garden,x,x,4,6,gz-3,gz-3,M.Wood,'lattice-x');
    if(Math.abs(x)>=4)volume(garden,x,x,2,5,gz+2,gz+2,M.Wood,'lattice-x');
  }
  for(const x of [-9,9])for(let z=gz-2;z<gz+2;z++){
    volume(garden,x,x,2,3,z,z,M.Wall);
    volume(garden,x,x,4,6,z,z,M.Wood,'lattice-z');
  }
  roof({id:'garden-long',project:garden,cx:0,cz:gz,halfWidth:12,halfDepth:6,eave:7,rise:4});
  for(const x of [-3,3])block(garden,x,6,gz+4,M.Gold,'lantern');
  for(const x of [-13,13])for(const z of [gz+6,gz+12]){
    column(garden,x,z,1,2);fit(garden,x,3,z,M.Gold,'lantern');
  }
  for(let x=4;x<=8;x++)for(let y=2;y<=5;y++)unfinished(garden,x,y,gz+2);
  for(const z of [gz-2,gz-1])for(let y=2;y<=6;y++)unfinished(garden,-9,y,z);

  for(let x=-8;x< -3;x++)for(let z=gz-5;z<=gz-4;z++)
    for(let y=7;y<=10;y++)unfinished(garden,x,y,z);

  const hall:ProjectId='sutra-hall', hx=38,hz=-36;
  ground(hx-12,hx+12,hz-8,-24,M.Paving);
  volume(hall,hx-10,hx+10,1,1,hz-6,hz+6,M.Stone);
  for(const x of [-9,-3,3,9])for(const z of [-5,5])column(hall,hx+x,hz+z,2,6);
  for(const z of [-5,5])volume(hall,hx-9,hx+9,6,6,hz+z,hz+z,M.Wood);
  for(const x of [-9,9]){
    volume(hall,hx+x,hx+x,6,6,hz-5,hz+5,M.Wood);
    for(let z=-4;z<=4;z++) {
      block(hall,hx+x,2,hz+z,M.Wall);
      if(z%3!==0)volume(hall,hx+x,hx+x,3,5,hz+z,hz+z,M.Wood,'lattice-z');
    }
  }
  volume(hall,hx-8,hx+8,2,5,hz-5,hz-5,M.Wall);
  for(const z of [-1,2])for(const side of [-1,1])for(let x=3;x<=7;x++)
    block(hall,hx+side*x,2,hz+z,M.Wood,'bench');
  block(hall,hx,2,hz-3,M.Wood,'lectern');
  for(const x of [-7,7])block(hall,hx+x,5,hz+5,M.Gold,'lantern');
  roof({id:'hall-sutra',project:hall,cx:hx,cz:hz,halfWidth:11.5,halfDepth:7,eave:6.8,rise:3.5});
  for(let x=3;x<=7;x++)unfinished(hall,hx+x,2,hz+2);
  for(const z of [hz-2,hz-1,hz+1,hz+2])for(let y=2;y<=5;y++)unfinished(hall,hx+9,y,z);

  for(let x=hx+9;x<=hx+10;x++)for(let z=hz-3;z<=hz+1;z++)
    for(let y=6;y<=10;y++)unfinished(hall,x,y,z);
  // Side access to the roof leaves the open porch and listening aisle clear.
  for(let i=0;i<8;i++)for(const x of [hx+13,hx+14]){
    tread(x,i+1,hz-8+i);
    if(i===3||i===7)box(terrain,x,x,1,i,hz-8+i,hz-8+i,M.Scaffold);
  }
  for(let x=hx+12;x<=hx+14;x++)for(let z=hz-1;z<=hz+1;z++)tread(x,8,z);

  // A free-through play court: two swings, an actual stair up to the slide, and a balance trail.
  const play:ProjectId='play-garden';
  ground(29,49,36,55,M.Paving);
  ground(30,48,37,54,M.Grass);
  for(const x of [31,39])for(const z of [39,41])column(play,x,z,1,4);
  volume(play,31,39,4,4,40,40,M.Wood);
  for(const x of [31,39])volume(play,x,x,4,4,39,41,M.Wood);
  for(const x of [33,36]){
    for(const dx of [0,1])for(const y of [2,3])block(play,x+dx,y,40,M.Wood,'rope');
    for(const dx of [0,1])block(play,x+dx,1,40,M.Wood,'swing-seat');
  }
  for(const x of [44,47])for(const z of [41,43])column(play,x,z,1,6);
  volume(play,44,47,4,4,41,43,M.Wood);
  roof({id:'play-perch',project:play,cx:46,cz:42,halfWidth:3.1,halfDepth:2.6,eave:6.5,rise:1.65});
  for(let step=0;step<4;step++){
    volume(play,45,46,1,step+1,37+step,37+step,M.Wood);
    if(step<3)volume(play,45,45,1,3-step,44+step,44+step,M.Wood,'column');
    for(const x of [45,46])block(play,x,4-step,44+step,M.Wood,'slide');
  }
  for(const [index,{x,y,z}] of BALANCE_STUMPS.entries()){
    if(index>=3)fit(play,x,y,z,M.Wood,'balance-log');
    else block(play,x,y,z,M.Wood,'balance-log');
  }
  for(const x of [36,37])for(let y=1;y<=3;y++)unfinished(play,x,y,40);
  for(let z=45;z<=47;z++)for(const x of [45,46])unfinished(play,x,48-z,z);
  for(const x of [32,33,34])block(play,x,1,53,M.Wood,'bench');
  return missing;
}
