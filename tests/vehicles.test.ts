import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld } from '../shared/world.js';
import { TICK } from '../shared/physics.js';
import { VEHICLES, PARKED_INPUT, dismountPoint, stepVehicle, validDriveInput, vehicleBlocksBody, vehicleFits, vehicleSeat } from '../shared/vehicles.js';

const world=createWorld(), controls={seq:1,throttle:1,steer:0,brake:false};
const fresh=()=>VEHICLES.map(home=>({...home,rider:'',speed:0,steer:0}));

test('all eight garage models clear the parking bays, seat their riders and can roll out',()=>{
  const fleet=fresh();
  assert.equal(fleet.length,8);
  assert.equal(new Set(fleet.map(v=>v.model)).size,8);
  for(const v of fleet){
    const origin={...v};
    assert(vehicleFits(v,world.base,fleet,[]),v.id+' fits its own bay');
    assert(vehicleBlocksBody(v,vehicleSeat(v)),v.id+' seat within hull');
    for(let i=0;i<24;i++)stepVehicle(v,controls,TICK,next=>vehicleFits(next,world.base,fleet,[]));
    assert(v.z>origin.z+1,v.id+' faces and clears the driveway');
    const exit=dismountPoint(v,p=>!fleet.some(other=>vehicleBlocksBody(other,p)));
    assert(exit&&!vehicleBlocksBody(v,exit));
    Object.assign(v,origin);
  }
});

test('the steering model turns in the direction of travel, brakes and does not pass through pedestrians or parked cars',()=>{
  const pose={...fresh()[0],x:0,z:96.5,yaw:-Math.PI/2};
  const car={...pose};
  for(let i=0;i<25;i++)stepVehicle(car,{...controls,steer:.35},TICK,v=>vehicleFits(v,world.base,[],[]));
  assert(car.x>2);assert(car.z>pose.z);assert(car.steer>0);
  for(let i=0;i<30;i++)stepVehicle(car,PARKED_INPUT,TICK,v=>vehicleFits(v,world.base,[],[]));
  assert.equal(car.speed,0);
  for(let i=0;i<120;i++)stepVehicle(pose,controls,TICK,v=>vehicleFits(v,world.base,[],[{x:7,y:1.001,z:96.5}]));
  assert(pose.x<5&&pose.x>4);assert.equal(pose.speed,0);
  assert(!vehicleFits({...pose,x:5},world.base,[{...pose,id:'other',x:6}],[]));
  assert(!vehicleFits({...pose,x:3,z:82},world.base,[],[]),'protected pedestrian area');
});

test('drive packets accept bounded steering and pedals and reject forged positions or timestamps',()=>{
  assert(validDriveInput(controls));
  for(const bad of [{...controls,steer:2},{...controls,throttle:NaN},{...controls,seq:-1},{...controls,x:5},{...controls,brake:1}])
    assert.equal(validDriveInput(bad),false);
});

test('tyres cross the actual verge onto grass, brake with less grip and leave one bounded pair of tracks',async()=>{
  const {grassContact}=await import('../shared/vehicles.js');
  const {VehicleRenderer}=await import('../client/render/vehicles.js');
  const {Material,key}=await import('../shared/world.js');
  const ground=new Map(world.base);
  const car={...fresh()[0],x:-48.5,y:1.001,z:96.5,yaw:0,rider:'self'};
  const contact={grass:0,lateralSpeed:0},display=new VehicleRenderer(ground);
  for(let i=0;i<61;i++){
    contact.grass=grassContact(car,ground);
    stepVehicle(car,controls,TICK,v=>vehicleFits(v,ground,[],[]),contact);display.update([car],TICK);
  }
  assert(car.z<86&&contact.grass===1);
  assert(display.tracks.mesh.geometry.drawRange.count>0);
  const road={...car},lawn={...car},roadContact={grass:0,lateralSpeed:0};
  for(let i=0;i<7;i++){
    stepVehicle(road,{...controls,steer:.6,brake:true},TICK,()=>true,roadContact);
    stepVehicle(lawn,{...controls,steer:.6,brake:true},TICK,()=>true,contact);
  }
  assert(lawn.speed>road.speed);assert(Math.abs(contact.lateralSpeed)>0&&Math.abs(contact.lateralSpeed)<1.36);
  assert(!vehicleFits(car,ground,[],[],()=>true));
  ground.set(key(Math.floor(car.x),0,Math.floor(car.z)),Material.Water);
  assert(!vehicleFits(car,ground,[],[]));
  display.tracks.clear();assert.equal(display.tracks.mesh.geometry.drawRange.count,0);
});
