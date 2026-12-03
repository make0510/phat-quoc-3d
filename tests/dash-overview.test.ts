import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LocalMotion } from '../client/movement.js';
import { OverviewInput, isOverviewKey } from '../client/render/overview-input.js';
import { DashBurst, DASH_DISTANCE, validDashRequest } from '../shared/dash.js';
import { idleInput, type Body } from '../shared/physics.js';
import { key, type VoxelMap } from '../shared/world.js';

const body=():Body=>({x:.5,y:1.001,z:.5,vy:0,grounded:true});
function floor(){
  const cells:VoxelMap=new Map();
  for(let x=-6;x<7;x++)for(let z=-6;z<7;z++)cells.set(key(x,0,z),1);
  return cells;
}

test('a dash carries a grounded walker the same distance at 30, 60 and 120 Hz',()=>{
  for(const hz of [30,60,120]){
    const p=body(),motion=new LocalMotion(p),map=floor();
    motion.startDash({...p},Math.PI/4);
    const input={...idleInput(),jump:true,strafe:1};
    for(let i=0;i<hz/5;i++)motion.advance(input,1/hz,map);
    assert.ok(Math.abs(Math.hypot(p.x-.5,p.z-.5)-DASH_DISTANCE)<1e-8);
    assert.equal(p.grounded,true);
    assert.ok(p.x<0&&Math.abs(p.x-p.z)<1e-8);
  }
});

test('dash stops in front of a one-cell wall, a thin workshop obstacle, and a drop',()=>{
  const wall=floor();
  wall.set(key(0,1,-2),1);
  const ledge=floor();
  for(let z=-6;z<=-2;z++)for(let x=-6;x<=6;x++)ledge.delete(key(x,0,z));
  for(const [map,obstacle,minZ] of [
    [wall,undefined,-.72],
    [floor(),(b:Body)=>b.z<-.75&&b.z>-.9,-.75],
    [ledge,undefined,-1.29],
  ] as const){
    const p=body(),burst=new DashBurst(0);
    for(let i=0;i<10;i++)burst.advance(p,map,obstacle?(b)=>obstacle({...b,vy:0,grounded:true}):undefined);
    assert.ok(p.z>=minZ&&p.z<-.4,String(p.z));
  }
  const p=body();
  assert.equal(new DashBurst(0).canStart({...p,grounded:false},floor()),false);
  assert.equal(new DashBurst(0).canStart(p,floor(),()=>true),false);
  assert.equal(validDashRequest({yaw:0,requestId:'b5ac3220-ea40-4a78-8988-84bbbd3b8ad1'}),true);
  for(const value of [null,{yaw:0},{yaw:0,requestId:'bad'},{yaw:Infinity},{yaw:9},{yaw:0,x:50},{yaw:0,distance:5e6},{}])assert.equal(validDashRequest(value),false);
});

test('overview keys continuously orbit the selected focus, clamp pitch and dolly without changing projection',()=>{
  const camera=new PerspectiveCamera(50,9/16,.1,350);
  const orbit=new OrbitControls(camera,null);
  orbit.target.set(3,4,5);camera.position.set(3,14,25);
  orbit.minDistance=1.65;orbit.maxDistance=90;orbit.minPolarAngle=.13;orbit.maxPolarAngle=Math.PI/2-.045;
  const controls=new OverviewInput(orbit),start=camera.position.clone(),focus=orbit.target.clone(),radius=start.distanceTo(focus);
  for(let f=0;f<60;f++)controls.keys(new Set(['ArrowRight','ArrowUp']),1/60);
  assert.ok(camera.position.distanceTo(start)>1);
  assert.ok(Math.abs(radius-camera.position.distanceTo(focus))<1e-8);
  assert.ok(camera.position.y>start.y);
  controls.keys(new Set(['Equal']),20);
  assert.ok(Math.abs(camera.position.distanceTo(focus)-1.65)<1e-8);
  controls.keys(new Set(['KeyS']),20);
  assert.ok(Math.abs(camera.position.distanceTo(focus)-90)<1e-8);
  assert.ok(camera.getWorldDirection(new Vector3()).dot(focus.clone().sub(camera.position).normalize())>.99999);
  assert.deepEqual(orbit.target,focus);
  assert.equal(camera.aspect,9/16);
  assert.ok(isOverviewKey('NumpadSubtract')&&!isOverviewKey('KeyQ'));
});

test('Mac horizontal scrolling rotates, a WebKit pinch zooms once and ordinary vertical wheels remain available',()=>{
  const camera=new PerspectiveCamera(50,1,.1,350),orbit=new OrbitControls(camera,null);
  camera.position.set(0,8,12);
  const start=camera.position.length(),canvas=new EventTarget();
  new OverviewInput(orbit).bind(canvas as HTMLCanvasElement);
  function dispatch(type:string,props:Record<string,number|boolean>={}){
    const event=Object.assign(new Event(type,{cancelable:true}),props);
    canvas.dispatchEvent(event);
    return event.defaultPrevented;
  }
  assert.equal(dispatch('wheel',{deltaX:22,deltaY:3,deltaMode:0}),true);
  assert.ok(Math.abs(camera.position.x)>.6);
  assert.ok(Math.abs(camera.position.length()-start)<1e-8);
  assert.equal(dispatch('wheel',{deltaX:0,deltaY:32,deltaMode:0}),false);
  const beforeLift=camera.position.y;
  assert.equal(dispatch('wheel',{deltaX:0,deltaY:70,deltaMode:0,altKey:true}),true);
  assert.ok(camera.position.y<beforeLift);
  const beforePinch=camera.position.distanceTo(orbit.target);
  assert.equal(dispatch('gesturestart',{scale:1}),true);
  assert.equal(dispatch('wheel',{deltaY:-20,deltaX:0,deltaMode:0,ctrlKey:true}),true);
  assert.equal(dispatch('gesturechange',{scale:1.6}),true);
  assert.ok(Math.abs(camera.position.distanceTo(orbit.target)-beforePinch/1.6)<1e-8);
  assert.equal(dispatch('gestureend'),true);
  assert.equal(dispatch('wheel',{deltaY:-3,deltaX:0,deltaMode:0,ctrlKey:true}),false);
  orbit.enabled=false;
  assert.equal(dispatch('wheel',{deltaX:90,deltaY:0,deltaMode:0}),false);
});

test('overview can descend to the paving and approach a car from a high garage view',()=>{
  const camera=new PerspectiveCamera(48,16/9,.1,480),orbit=new OrbitControls(camera,null);
  camera.position.set(-5,18,109);orbit.target.set(-29,2.7,82);
  orbit.minDistance=.45;orbit.maxPolarAngle=Math.PI/2;
  const controls=new OverviewInput(orbit),hit=new Vector3(-40,1.5,92);
  controls.inspect(hit);
  controls.update(.1);assert.ok(camera.position.y>hit.y+1);
  for(let i=0;i<35;i++)controls.update(1/60);
  assert.ok(orbit.target.distanceTo(hit)<1e-6);
  assert.ok(camera.position.y>1.5&&camera.position.y<1.8);
  for(let i=0;i<60;i++){controls.keys(new Set(['KeyF']),1/60);controls.update(1/60);}
  assert.ok(Math.abs(camera.position.y-1.22)<1e-6);
  controls.keys(new Set(['Equal']),10);controls.update(1/60);
  assert.ok(Math.abs(camera.position.distanceTo(orbit.target)-.45)<1e-6);
  assert.ok(camera.position.y>=1.21999);
  controls.inspect(hit);controls.keys(new Set(['KeyR']),.5);const raised=camera.position.clone();
  controls.update(1);assert.ok(raised.distanceTo(camera.position)<1e-6&&raised.y>1.9);
  orbit.enabled=false;controls.lift(-10);assert.ok(raised.distanceTo(camera.position)<1e-6);
});
