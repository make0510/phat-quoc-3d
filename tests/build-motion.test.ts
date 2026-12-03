import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BuildMotion, createMallet, MALLET_FACE } from '../client/render/build-motion.js';

test('preparing a tap holds a steady raised mallet, and cancellation unwinds without a strike', () => {
  const motion = new BuildMotion();
  motion.update(.105, true);
  assert.ok(motion.pose.reach > 0 && motion.pose.reach < 1);
  assert.ok(motion.pose.reach > motion.pose.lift, 'the brick is positioned before the mallet is raised');
  assert.equal(motion.busy, false);
  const ready = { ...motion.update(1, true) };
  assert.equal(ready.lift, 1);
  assert.equal(ready.strike, 0);
  assert.deepEqual(motion.update(1, true), ready);
  motion.update(.08, false);
  assert.ok(motion.pose.tool > 0 && motion.pose.reach < ready.reach);
  motion.update(.4, false);
  assert.equal(motion.pose.tool, 0);
  assert.equal(motion.pose.brick, 0);
  assert.equal(motion.pose.impact, false);
});

test('each frame rate shows one true surface contact, followed by recoil and rest', () => {
  for (const hz of [20, 30, 60, 120]) {
    const motion = new BuildMotion();
    let callbacks = 0, contactFrames = 0, sawRecoil = false;
    motion.confirm('place', () => callbacks++);
    for (let frame = 1; frame <= hz; frame++) {
      const pose = motion.update(1 / hz);
      if (pose.impact) {
        contactFrames++;
        assert.ok(frame / hz >= .32 - 1e-8 && frame / hz <= .32 + 1 / hz);
        assert.equal(pose.strike, 1);
        assert.equal(pose.lift, 0);
        assert.equal(pose.reach, 1);
        assert.equal(pose.brick, 1);
      }
      if (contactFrames && pose.lift > .05 && pose.strike < .8) sawRecoil = true;
    }
    assert.deepEqual([callbacks, contactFrames, sawRecoil, motion.busy], [1, 1, true, false]);
    assert.equal(motion.pose.reach + motion.pose.strike + motion.pose.tool, 0);
  }
});

test('confirming a prepared stroke preserves the pose and an ongoing server flag cannot repeat it', () => {
  const motion = new BuildMotion();
  const ready = { ...motion.update(.4, true) };
  let hits = 0;
  motion.confirm('place', () => hits++);
  assert.deepEqual(motion.pose, ready);
  motion.update(.10, true);
  assert.equal(hits, 0);
  assert.ok(motion.update(.01, true).impact);
  for (let i = 0; i < 120; i++) motion.update(1 / 60, true);
  assert.equal(hits, 1);
  assert.equal(motion.pose.tool, 0);
  motion.update(.03, false);
  assert.ok(motion.update(.1, true).lift > 0);
});

test('overlapping confirmations keep their own material callbacks and return smoothly to windup', () => {
  const motion = new BuildMotion();
  const events: string[] = [];
  motion.confirm('place', () => events.push('tap stone'), () => events.push('grip stone'));
  motion.update(.14);
  const before = { ...motion.pose };
  motion.confirm('remove', () => events.push('tap wood'), () => events.push('grip wood'));
  assert.deepEqual(before, motion.pose);
  let secondTap = false;
  for (let i = 0; i < 90; i++) {
    const current = { ...motion.pose };
    const pose = motion.update(.012);
    assert.ok(Math.abs(current.tool - pose.tool) < .2, 'the tool cannot jump back to idle between actions');
    if (pose.impact && pose.kind === 'remove') {
      secondTap = true;
      assert.equal(pose.brick, 0);
    }
  }
  assert.ok(secondTap);
  assert.deepEqual(events, ['grip stone', 'tap stone', 'grip wood', 'tap wood']);
  assert.equal(motion.busy, false);
  motion.confirm('place', () => events.push('stale'));
  motion.reset();
  motion.update(2);
  assert.equal(events.includes('stale'), false);
});

test('a long frame preserves each accepted stroke without looping or replaying impact sounds', () => {
  const motion = new BuildMotion();
  const hits: number[] = [];
  for (let i = 0; i < 4; i++) motion.confirm('place', () => hits.push(i));
  motion.update(3);
  assert.deepEqual(hits, [0, 1, 2, 3]);
  assert.equal(motion.busy, false);
  assert.equal(motion.update(.02).impact, false);
});

test('even on a slow contact frame, the displayed tool and target belong to the stroke that just landed', () => {
  const motion = new BuildMotion();
  let shown = '';
  motion.confirm('place', undefined, () => { shown = 'stone'; });
  motion.confirm('remove', undefined, () => { shown = 'beam'; });
  motion.update(.316);
  motion.update(.1);
  assert.deepEqual([shown, motion.pose.kind, motion.pose.impact, motion.pose.strike], ['stone', 'place', true, 1]);
  motion.update(.01);
  assert.equal(shown, 'beam');
});

test('the mallet is one original vertex-coloured mesh with the grip and forward strike face in model space', () => {
  const mallet = createMallet();
  assert.equal(mallet.children.length, 1);
  const mesh = mallet.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  const box = new THREE.Box3().setFromObject(mallet);
  assert.ok(box.containsPoint(new THREE.Vector3(0,0,0)));
  assert.ok(Math.abs(box.min.z - MALLET_FACE.z) < 1e-6);
  assert.ok(MALLET_FACE.y < box.max.y && MALLET_FACE.y > .24);
  assert.ok(mesh.material.vertexColors && mesh.geometry.hasAttribute('color'));
  assert.ok(mesh.geometry.getAttribute('position').count / 3 < 400);
  mesh.geometry.dispose();
  mesh.material.dispose();
});
