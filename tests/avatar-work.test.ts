import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AvatarWorkRig } from '../client/render/avatar-work.js';
import { BuildMotion, MALLET_FACE } from '../client/render/build-motion.js';
import { PALETTE } from '../shared/world.js';

function builder() {
  return new AvatarWorkRig(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
}

test('third-person hammer face seats flat on the left-hand brick at each confirmed contact', () => {
  for (const hz of [30, 60, 120]) {
    for (const dy of [-6, .08, 7]) {
      const rig = builder();
      const body = new THREE.Group();
      body.position.set(8, 5, -4);
      body.rotation.y = .73;
      body.add(rig.root);
      const target = { x: 7.5, y: body.position.y + 1.3 + dy, z: -5.2 };
      const motion = new BuildMotion();
      motion.confirm();
      let contacts = 0, high = -Infinity;
      for (let frame = 0; frame < hz; frame++) {
        const pose = motion.update(1 / hz);
        rig.update(1 / hz, .35, body.position, body.rotation.y, .2, {pose, target, material: 3});
        const face = rig.mallet.localToWorld(MALLET_FACE.clone());
        if (pose.lift > .7) high = Math.max(high, face.y);
        if (!pose.impact) continue;
        contacts++;
        assert.ok(rig.brick.visible);
        assert.equal(rig.brick.material.color.getHex(), new THREE.Color(PALETTE[3]).getHex());
        const contact = rig.brick.worldToLocal(face.clone());
        const size = rig.brick.geometry.parameters;
        assert.ok(Math.abs(contact.y - size.height / 2) < .001);
        assert.ok(Math.abs(contact.x) < size.width / 2 && Math.abs(contact.z) < size.depth / 2);
        const normal = rig.mallet.localToWorld(MALLET_FACE.clone().add(new THREE.Vector3(0, 0, -1))).sub(face);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rig.brick.getWorldQuaternion(new THREE.Quaternion()));
        assert.ok(normal.dot(up) < -.999);
        assert.ok(high - face.y > .26, 'hammer lifts visibly clear before contact');
      }
      assert.equal(contacts, 1);
      assert.equal(rig.brick.visible, false);
    }
  }
});

test('the third-person mallet rests beside the walking avatar and removal uses an empty supporting hand', () => {
  const rig = builder(), feet = new THREE.Vector3(), motion = new BuildMotion();
  rig.update(1 / 60, 1, feet, 0, 0);
  const forward = rig.mallet.localToWorld(MALLET_FACE.clone());
  rig.update(1 / 60, -1, feet, 0, 0);
  const back = rig.mallet.localToWorld(MALLET_FACE.clone());
  assert.ok(forward.x > .28 && back.x > .28);
  assert.ok(Math.abs(forward.z - back.z) > .20);
  motion.confirm('remove');
  let hits = 0;
  for (let frame = 0; frame < 60; frame++) {
    const pose = motion.update(1 / 60);
    rig.update(1 / 60, 0, feet, 0, 0, {pose, material: 3});
    assert.equal(rig.brick.visible, false);
    if (pose.impact) hits++;
  }
  assert.equal(hits, 1);
});
