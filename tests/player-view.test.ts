import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { clipCamera, PlayerView, FirstPersonHands, readPerspective } from '../client/render/player-view.js';
import { EYE_HEIGHT } from '../shared/physics.js';

const body={x:0,y:1,z:0,vy:0,grounded:true};
test('third person is the default; only explicit first-person preference enables it',()=>{
  for(const value of [null,'','third','invalid','true'])assert.equal(readPerspective(value),'third');
  assert.equal(readPerspective('first'),'first');
  assert.equal(new PlayerView().perspective,'third');
});
test('third-person camera shows the avatar while following movement and turning',()=>{
  const view=new PlayerView(),camera=new THREE.PerspectiveCamera(58,16/9,.1,480);
  for(const yaw of [0,.8,Math.PI,-2]){
    for(let i=0;i<20;i++)view.update(camera,{...body,x:i*.08},yaw,-.12,1/30,()=>false);
    camera.updateMatrixWorld();
    for(const height of [.1,1.9]){
      const screen=new THREE.Vector3(19*.08,body.y+height,0).project(camera);
      assert.ok(Math.abs(screen.x)<1&&Math.abs(screen.y)<1&&screen.z<1,'whole avatar stays in view');
    }
    assert.ok(camera.position.distanceTo(new THREE.Vector3(19*.08,body.y+EYE_HEIGHT,0))>3);
  }
});
test('camera volume cannot skip a thin workshop wall or cut a corner when turning',()=>{
  const eye=new THREE.Vector3(0,2.52,0),wall=(x:number,_y:number,z:number)=>z>=1&&z<1.25;
  const clipped=clipCamera(eye,new THREE.Vector3(0,3,4.2),wall);
  assert.ok(clipped.z<.82&&clipped.z>.5);
  const smallBlock=(x:number,y:number,z:number)=>Math.abs(x)<.125&&y>=2.4&&y<2.65&&z>=1&&z<1.25;
  assert.ok(clipCamera(eye,new THREE.Vector3(0,2.52,4.2),smallBlock).z<.82,'also catches a single 25 cm block between camera corners');
  const view=new PlayerView(),camera=new THREE.PerspectiveCamera();
  for(let i=0;i<60;i++){
    view.update(camera,body,Math.sin(i*.08)*1.5,-.12,1/30,wall);
    assert.ok(camera.position.z<.82);
  }
  const open=new THREE.Vector3(3,4,5);
  assert.deepEqual(clipCamera(eye,open,()=>false).toArray(),open.toArray());
});
test('first person has two visible hands, stays at eye level, and switches back without old-camera drift',()=>{
  const view=new PlayerView(),camera=new THREE.PerspectiveCamera(58,16/9,.1,480);
  view.setPerspective('first');view.update(camera,body,.6,-.1,1/30,()=>false);
  assert.deepEqual(camera.position.toArray(),[body.x,body.y+EYE_HEIGHT,body.z]);
  assert.equal(camera.rotation.y,.6);assert.equal(camera.rotation.x,-.1);
  view.hands.camera.aspect=16/9;view.hands.camera.updateProjectionMatrix();
  view.hands.scene.updateMatrixWorld();view.hands.camera.updateMatrixWorld();
  const projected=view.hands.arms.map(a=>a.getWorldPosition(new THREE.Vector3()).project(view.hands.camera));
  assert.ok(projected[0].x<0&&projected[1].x>0);
  for(const point of projected)assert.ok(Math.abs(point.x)<1&&point.y<0&&point.y>-.95,'both hands fit below the crosshair');
  view.setPerspective('third');view.update(camera,{...body,x:20},0,0,1/60,()=>false);
  assert.ok(camera.position.x>20,'mode change resets camera near current player');
});
test('hands respond to real steps and confirmed work, then return to rest',()=>{
  const hands=new FirstPersonHands();hands.update(1/60,0,true,false);
  const idle=hands.arms.map(a=>a.position.toArray());
  for(let i=0;i<60;i++)hands.update(1/60,0,true,false);
  assert.deepEqual(hands.arms.map(a=>a.position.toArray()),idle);
  for(let i=0;i<15;i++)hands.update(1/60,.06,true,false);
  assert.notDeepEqual(hands.arms.map(a=>a.position.toArray()),idle);
  hands.work(5);hands.update(.2,0,true,false);
  assert.ok(hands.brick.visible);assert.ok(hands.arms[1].position.z<-.8);
  for(let i=0;i<90;i++)hands.update(1/60,0,true,false);
  assert.equal(hands.brick.visible,false);
  assert.ok(Math.abs(hands.arms[1].position.y+.28)<.0001);
});
test('camera and avatar translate together with no trailing wobble at different frame rates',()=>{
  for(const hz of [30,60,120]){
    const view=new PlayerView(),camera=new THREE.PerspectiveCamera();
    view.update(camera,body,0,-.12,1/hz,()=>false);
    const offset=camera.position.clone().sub(new THREE.Vector3(body.x,body.y,body.z));
    for(let i=1;i<hz;i++){
      const p={...body,z:-4.6*i/hz};view.update(camera,p,0,-.12,1/hz,()=>false);
      const next=camera.position.clone().sub(new THREE.Vector3(p.x,p.y,p.z));
      assert.ok(next.distanceTo(offset)<1e-8,'following position is independent of frame rate and speed');
    }
  }
});

test('mantling reaches with both hands, releases the tool and settles back to the carrying pose',()=>{
  const hands=new FirstPersonHands();
  hands.update(1/60,0,true,false);
  const rest=hands.arms.map(arm=>arm.position.clone());
  for(let i=0;i<20;i++)hands.update(1/60,.035,false,false,false,false,undefined,16/9,true);
  for(const [i,arm] of hands.arms.entries()){
    assert.ok(arm.position.y>rest[i].y+.12 && arm.position.z<rest[i].z-.10);
    assert.ok(Math.sign(arm.position.x)===Math.sign(rest[i].x));
  }
  assert.equal(hands.mallet.visible,false);
  for(let i=0;i<75;i++)hands.update(1/60,0,true,false);
  assert.ok(hands.arms.every((arm,i)=>arm.position.distanceTo(rest[i])<.001));
  assert.equal(hands.mallet.visible,true);
});
