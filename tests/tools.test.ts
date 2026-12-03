import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TOOLS, readTool, isToolId, type ToolId } from '../shared/tools.js';
import { BuilderAction } from '../client/construction.js';
import { FirstPersonHands } from '../client/render/player-view.js';
import { AvatarWorkRig } from '../client/render/avatar-work.js';
import { HandTool } from '../client/render/hand-tools.js';

test('validated tools each have their own one-mesh geometry, with a real contact surface', () => {
  const hand = new HandTool(), shapes = new Set<string>();
  for (const {id} of TOOLS) {
    assert.equal(readTool(id),id);
    hand.equip(id);
    assert.equal(hand.children.length,1);
    const mesh = hand.children[0] as THREE.Mesh;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    shapes.add(bounds.getSize(new THREE.Vector3()).toArray().join(','));
    assert.ok(bounds.containsPoint(new THREE.Vector3()), 'hand rests on handle');
    assert.ok(Math.abs(bounds.min.z-hand.face.z)<.001 && bounds.max.y>hand.face.y);
    hand.equip(id);
    assert.equal(mesh.geometry,geometry, 'same tool does not allocate on each frame');
  }
  assert.equal(shapes.size,TOOLS.length);
  for(const value of [null,'unknown',{},[],2]){
    assert.equal(readTool(value),'hammer');
    assert.equal(isToolId(value),false);
  }
});

test('equipped tool meets the held brick in both cameras, then the brush and blade travel along the joint', () => {
  for (const {id} of TOOLS) {
    const hands = new FirstPersonHands(), rig = new AvatarWorkRig(new THREE.MeshStandardMaterial(),new THREE.MeshStandardMaterial());
    const action = new BuilderAction(), feet = {x:0,y:1,z:0};
    let landed = 0, minimum = 1, maximum = -1;
    action.confirm({material:3,tool:id},'place',false,()=>landed++);
    for(let n=0;n<100;n++){
      const work=action.update(1/120,false,undefined,id);
      hands.update(1/120,.03,true,false,false,true,work,9/16);
      rig.update(1/120,0,feet,0,-.35,work);
      assert.equal(rig.mallet.toolId,id);
      assert.equal(hands.mallet.toolId,id);
      if(work.pose.strike<.999)continue;
      for(const {brick,mallet} of [rig,hands]){
        const local=brick.worldToLocal(mallet.localToWorld(mallet.face.clone()));
        const size=brick.geometry.parameters;
        assert.ok(Math.abs(local.y-size.height/2)<.002, `${id} touches upper surface`);
        assert.ok(Math.abs(local.x)<size.width/2 && Math.abs(local.z)<size.depth/2, `${id} touches within the brick edges`);
      }
      minimum=Math.min(minimum,work.pose.sweep ?? 0);
      maximum=Math.max(maximum,work.pose.sweep ?? 0);
    }
    assert.equal(landed,1);
    assert.ok(id==='brush'||id==='trowel' ? maximum-minimum>.105 : maximum===minimum);
  }
});

test('rapid practice taps animate immediately, coalesce and yield to a confirmed tool-specific stroke', () => {
  const action=new BuilderAction();
  for(let i=0;i<100;i++)action.practice('brush');
  const air=action.update(.10,false);
  assert.equal(air.tool,'brush'); assert.ok(air.pose.lift>0); assert.equal(air.pose.brick,0);
  let landed=0;
  action.confirm({material:6,tool:'trowel'},'place',false,()=>landed++);
  const active:ToolId[]=[];
  for(let i=0;i<120;i++){
    const frame=action.update(1/120,false,undefined,'mallet');
    if(frame.pose.impact)active.push(frame.tool!);
  }
  assert.deepEqual(active,['trowel']);assert.equal(landed,1);
  assert.equal(action.update(0,false,undefined,'mallet').tool,'mallet');
  action.practice('mallet');
  for(let i=0;i<90;i++)assert.equal(action.update(1/60,false).pose.impact,false);
  assert.equal(action.update(0,false).pose.tool,0);
});
