import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalMotion, PoseTrack, TravelAxis, WalkCycle, angleDelta, type Pose } from '../client/movement.js';
import { idleInput, stepBody, validInput, TICK, type Body } from '../shared/physics.js';
import { key, type VoxelMap } from '../shared/world.js';

const pose=(x=0,yaw=0):Pose=>({x,y:1,z:0,vy:0,grounded:true,yaw,pitch:0,building:false});
const floor:VoxelMap=new Map();
for(let x=-3;x<=20;x++)for(let z=-20;z<=3;z++)floor.set(key(x,0,z),1);
const near=(a:number,b:number,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,`${a} ≈ ${b}`);

test('manual controls ease into motion, reverse and brake cleanly across frame rates', () => {
  for (const hz of [30, 60, 120]) {
    const axes = new TravelAxis();
    const first = axes.update(1, 0, 1 / hz).forward;
    assert.ok(first > 0 && first < 1, 'respond on the first frame without an instant full stride');
    let value = first;
    for (let i = 1; i < Math.ceil(.08 * hz); i++) {
      const next = axes.update(1, 0, 1 / hz).forward;
      assert.ok(next >= value);
      value = next;
    }
    near(value, 1);
    const turning = axes.update(-1, 0, 1 / hz).forward;
    assert.ok(turning > 0 && turning < 1, 'reversal decelerates before heading back');
    for (let i = 0; i < Math.ceil(.15 * hz); i++) axes.update(-1, 0, 1 / hz);
    near(axes.update(-1, 0, 0).forward, -1);
    const braking = axes.update(0, 0, 1 / hz).forward;
    assert.ok(braking > -1 && braking < 0);
    for (let i = 1; i <= Math.ceil(.05 * hz); i++) axes.update(0, 0, 1 / hz);
    assert.deepEqual(axes.update(0, 0, 0), { forward: 0, strafe: 0 });
  }
});

test('analog travel preserves thumb magnitude, caps mixed diagonals and resets on interruption', () => {
  const axes = new TravelAxis();
  for (const [forward, strafe] of [[.12, -.16], [-.65, .15], [1, 1], [2, -1]]) {
    axes.reset();
    for (let i = 0; i < 10; i++) {
      const travel = axes.update(forward, strafe, 1 / 60);
      assert.ok(Math.hypot(travel.forward, travel.strafe) <= 1 + 1e-9);
    }
    const settled = axes.update(forward, strafe, 0);
    near(settled.forward, forward / Math.max(1, Math.hypot(forward, strafe)));
    near(settled.strafe, strafe / Math.max(1, Math.hypot(forward, strafe)));
  }
  axes.reset();
  assert.deepEqual(axes.update(0, 0, 1 / 60), { forward: 0, strafe: 0 });
});

test('fixed physics and render interpolation keep walking speed at 30, 60 and 120 Hz',()=>{
  const endpoints:Body[]=[];
  for(const hz of [30,60,120]){
    const body=pose(),motion=new LocalMotion(body),input={...idleInput(),forward:1};
    let previous=motion.sample();
    for(let i=0;i<hz*2;i++){
      const p=motion.advance(input,1/hz,floor);
      if(i>4)near(previous.z-p.z,4.6/hz);
      assert.equal(p.y,1);previous=p;
    }
    endpoints.push({...body});near(body.z,-9.2);
  }
  assert.deepEqual(endpoints[0],endpoints[1]);assert.deepEqual(endpoints[1],endpoints[2]);
});
test('fixed prediction matches jump trajectory across frame rates and still blocks walls',()=>{
  const peaks:number[]=[];
  for(const hz of [30,60,120]){
    const body=pose(),motion=new LocalMotion(body);let highest=1;
    for(let i=0;i<hz*2;i++){motion.advance({...idleInput(),jump:i<hz/10},1/hz,floor);highest=Math.max(highest,body.y);}
    assert.ok(body.grounded);assert.ok(body.y<1.12);peaks.push(highest);
    const wall=new Map(floor);for(let y=1;y<=3;y++)for(let x=-2;x<=2;x++)wall.set(key(x,y,-2),1);
    Object.assign(body,pose());motion.reset();
    for(let i=0;i<hz;i++)motion.advance({...idleInput(),forward:1},1/hz,wall);
    assert.ok(body.z>-.73,'cannot walk through the wall');
  }
  near(peaks[0],peaks[1]);near(peaks[1],peaks[2]);
});
test('network poses move on every render frame despite 20 Hz updates with arrival jitter',()=>{
  const track=new PoseTrack(),steps:number[]=[];let next=0,lastX:number|undefined;
  const jitter=[0,12,3,18,7,1];
  for(let frame=0;frame<=120;frame++){
    const now=frame*1000/60;
    while(next*50+jitter[next%jitter.length]<=now){const at=next*50;track.push(pose(at*.0046),at,at+jitter[next%jitter.length]);next++;}
    const p=track.sample(now)!;
    if(frame>15&&lastX!==undefined)steps.push(p.x-lastX);
    lastX=p.x;
  }
  assert.ok(Math.min(...steps)>.07,'no frozen frames between network packets');
  assert.ok(Math.max(...steps)<.083,'no packet-sized jumps');
});
test('pose interpolation takes the short turn, holds after stopping, and resets on travel or a long outage',()=>{
  const track=new PoseTrack(0);
  track.push(pose(0,Math.PI-.1),0);track.push(pose(.1,-Math.PI+.1),100);
  near(Math.abs(track.sample(50)!.yaw),Math.PI);
  near(angleDelta(Math.PI-.1,-Math.PI+.1),.2);
  assert.equal(track.sample(500)!.x,.1,'does not drift past the last known position');
  track.push(pose(20),510);assert.equal(track.sample(510)!.x,20,'travel clears old path');
  track.push(pose(20.5),1400);assert.equal(track.sample(1400)!.x,20.5,'outage does not replay stale motion');
});
test('small server corrections preserve visual continuity; large corrections reset immediately',()=>{
  const body=pose(),motion=new LocalMotion(body),input=idleInput();
  for(let i=0;i<4;i++)motion.advance(input,1/60,floor);
  const before=motion.sample().x;
  motion.reconcile(pose(.8));near(motion.sample().x,before);
  for(let i=0;i<120;i++)motion.advance(input,1/60,floor);
  near(motion.sample().x,body.x);assert.ok(body.x>0&&body.x<.8);
  motion.reconcile(pose(10));near(motion.sample().x,10);
});
test('walk gait follows distance and eases to rest when stopped, blocked or airborne',()=>{
  const walk=new WalkCycle();let last=0;
  for(let i=0;i<20;i++)last=walk.update(4.6/60,true,1/60);
  assert.ok(walk.weight>.98);
  const stopped=walk.update(0,true,1/60);
  assert.ok(Math.abs(stopped)>0&&Math.abs(stopped)<Math.abs(last));
  const phase=walk.phase;
  for(let i=0;i<90;i++)walk.update(0,true,1/60);
  near(walk.phase,phase);assert.ok(walk.weight<.00001);
  for(let i=0;i<60;i++)walk.update(.06,false,1/60);
  assert.ok(walk.weight<.00001);
  walk.update(50,true,1/60);assert.ok(walk.weight<.00001,'teleport does not trigger a running pose');
});

test('sprint works on forward movement and remains optional for older clients',()=>{
  function travelled(forward:number,sprint?:boolean){
    const p:Body={x:0,y:1,z:-5,vy:0,grounded:true},start=p.z;
    const input={...idleInput(),forward,sprint};
    for(let i=0;i<30;i++)stepBody(p,input,floor,TICK);
    return Math.abs(p.z-start);
  }
  near(travelled(1),4.6);near(travelled(1,true),7.1);near(travelled(-1,true),4.6);
  assert.ok(validInput(idleInput()));assert.ok(!validInput({...idleInput(),sprint:7}));
});
