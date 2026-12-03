import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BuildMotion, MALLET_FACE } from '../client/render/build-motion.js';
import { FirstPersonHands } from '../client/render/player-view.js';
import { REELS_ASPECT, REELS_SAFE } from '../client/render/reels.js';
import { PALETTE } from '../shared/world.js';
import { TOOLS } from '../shared/tools.js';

test('first-person hammer lands on the supported brick for each confirmed contact', () => {
  for (const fps of [24, 60, 120]) {
    for (const reduced of [false, true]) {
      const hands = new FirstPersonHands(), clock = new BuildMotion();
      clock.confirm('place');
      clock.confirm('place');
      let contacts = 0;
      const box = hands.brick.geometry;
      box.computeBoundingBox();
      const top = new THREE.Vector3(0, box.boundingBox!.max.y, 0);
      for (let frame = 0; frame < fps * 2; frame++) {
        const pose = clock.update(1/fps);
        hands.update(1/fps, .02, true, false, reduced, false, {pose, material: 5});
        if (!pose.impact) continue;
        contacts++;
        assert.equal(hands.brick.visible, true);
        assert.equal(hands.brick.material.color.getHex(), new THREE.Color(PALETTE[5]).getHex());
        const face = hands.mallet.localToWorld(MALLET_FACE.clone());
        const seat = hands.brick.localToWorld(top.clone());
        assert.ok(face.distanceTo(seat) < 1e-6, 'flat end of hammer meets upper face of brick');
      }
      assert.equal(contacts, 2);
      assert.equal(hands.brick.visible, false);
    }
  }
});

test('tool and brick remain visible throughout a walking build in landscape, Reels and narrow portrait', () => {
  const point = new THREE.Vector3();
  for (const [aspect,reels] of [[16/9,false],[REELS_ASPECT,true],[320/844,false]] as const) for (const {id} of TOOLS) {
    const hands = new FirstPersonHands(), clock = new BuildMotion();

    const edges = reels ? REELS_SAFE : {left:0, right:0, top:0, bottom:0};
    hands.camera.aspect = aspect;
    hands.camera.updateProjectionMatrix();
    hands.camera.updateMatrixWorld();
    clock.confirm('place',undefined,undefined,id);
    for (let frame = 0; frame < 70; frame++) {
      hands.update(1/60, .05, true, false, false, reels, {pose:clock.update(1/60), material:5,tool:id}, aspect);
      hands.scene.updateMatrixWorld();
      for (const object of [hands.mallet, hands.brick]) {
        if (!object.visible) continue;
        object.traverse(child => {
          if (!(child instanceof THREE.Mesh)) return;
          const vertices = child.geometry.getAttribute('position');
          for (let i = 0; i < vertices.count; i++) {
            point.fromBufferAttribute(vertices,i).applyMatrix4(child.matrixWorld).project(hands.camera);
            const x = .5 + .5*point.x, y = .5 - .5*point.y;
            assert.ok(x >= edges.left && x <= 1-edges.right && y >= edges.top && y <= 1-edges.bottom, `tool=${id} reels=${reels} aspect=${aspect} x=${x} y=${y}`);
            assert.ok(point.z >= -1 && point.z <= 1);
          }
        });
      }
    }
  }
});

test('first-person removal keeps the grip and strikes without holding a new brick', () => {
  const hands = new FirstPersonHands(), clock = new BuildMotion();
  clock.confirm('remove');
  let hit = false;
  for (let i = 0; i < 60; i++) {
    const pose = clock.update(1/60);
    hands.update(1/60, 0, true, false, false, false, {pose, material:5});
    assert.equal(hands.brick.visible, false);
    assert.equal(hands.mallet.parent, hands.arms[1]);
    hit ||= pose.impact;
  }
  assert.ok(hit);
});
