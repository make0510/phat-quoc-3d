import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS_ARRIVAL, MEDITATION_ARRIVAL, campusDriveable, insideMeditationGarden } from '../shared/campus.js';
import { collides } from '../shared/physics.js';
import { createWorld, getVoxel, Material } from '../shared/world.js';
import { VEHICLES, vehicleFits } from '../shared/vehicles.js';

const world=createWorld();
const vehicles=VEHICLES.map(spec=>({...spec,steer:0,speed:0,rider:''}));

test('all eight parked vehicles fit their actual bays and both destinations have clear pedestrian approaches',()=>{
  for(const v of vehicles)assert(vehicleFits(v,world.base,vehicles,[]),v.name);
  const walk=(x:number,z:number)=>{
    assert(!collides({x,y:1.001,z},world.base),`blocked at ${x},${z}`);
    assert(getVoxel(world.base,x,0,z));
  };
  for(let z=54.5;z<=86.5;z+=.25)walk(.5,z);
  for(let x=0;x<=29.5;x+=.25)walk(x,85.5);
  for(let z=MEDITATION_ARRIVAL.z;z>=79.5;z-=.25)walk(MEDITATION_ARRIVAL.x,z);
  for(let z=85.5;z<=CAMPUS_ARRIVAL.z;z+=.25)walk(-29.5,z);
  for(let x=-29.5;x<=.5;x+=.25)walk(x,85.5);
  assert(insideMeditationGarden(MEDITATION_ARRIVAL));assert(!insideMeditationGarden(CAMPUS_ARRIVAL));
  assert(!campusDriveable(0,0));assert(!campusDriveable(-44,33));
});

test('the short circuit and the full temple perimeter support a full-size vehicle through the bends',()=>{
  const drive=(x:number,z:number,angle:number)=>{
    const vehicle={...vehicles[0],x,z,yaw:-angle-Math.PI/2};
    assert.equal(getVoxel(world.base,x,0,z),Material.Asphalt,`road at ${x},${z}`);
    assert(vehicleFits(vehicle,world.base,[],[]),`vehicle at ${x},${z}`);
  };
  const straight=(x:number,z:number,ex:number,ez:number)=>{
    const length=Math.hypot(ex-x,ez-z),angle=Math.atan2(ez-z,ex-x);
    for(let t=0;t<=1;t+=.5/length)drive(x+(ex-x)*t,z+(ez-z)*t,angle);
  };
  const bend=(x:number,z:number,r:number,a:number)=>{
    for(let t=0;t<=Math.PI/2;t+=.035)drive(x+r*Math.cos(a+t),z+r*Math.sin(a+t),a+t+Math.PI/2);
  };
  for(const z of [68.5,96.5])straight(-47.5,z,47.5,z);
  for(const x of [-55.5,55.5])straight(x,76.5,x,88.5);
  bend(47.5,76.5,8,-Math.PI/2);bend(47.5,88.5,8,0);
  bend(-47.5,88.5,8,Math.PI/2);bend(-47.5,76.5,8,Math.PI);
  straight(-52.5,-62.5,52.5,-62.5);
  for(const side of [-1,1]){
    straight(side*55.5,77,side*61.5,61);straight(side*61.5,61,side*61.5,-53.5);
  }
  bend(-52.5,-53.5,9,Math.PI);bend(52.5,-53.5,9,-Math.PI/2);
});
