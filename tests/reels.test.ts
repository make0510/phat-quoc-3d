import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PROJECTS } from '../shared/architecture.js';
import { EYE_HEIGHT } from '../shared/physics.js';
import { WORKSHOP, WORKSHOP_VIEW } from '../shared/workshop.js';
import { BUILD_REACH, createWorld, raycast } from '../shared/world.js';
import { PlayerView } from '../client/render/player-view.js';
import { frameReelsOverview, projectBounds, REELS_ASPECT, REELS_SAFE, reelsBufferSize } from '../client/render/reels.js';

function assertInSafeArea(camera: THREE.PerspectiveCamera, point: THREE.Vector3, subject: string) {
  const ndc = point.clone().project(camera);
  const x = (ndc.x + 1) / 2;
  const y = (1 - ndc.y) / 2;
  const epsilon = 1e-6;
  assert.ok(ndc.z >= -1 && ndc.z <= 1, subject + ' is outside the camera depth range');
  assert.ok(x >= REELS_SAFE.left - epsilon && x <= 1 - REELS_SAFE.right + epsilon &&
    y >= REELS_SAFE.top - epsilon && y <= 1 - REELS_SAFE.bottom + epsilon,
    subject + ' lies outside the safe area at ' + [x, y].join(', '));
}

test('landscape buffer retains an exact 16:9 ratio at fractional sizes and stops at Full HD', () => {
  assert.deepEqual(reelsBufferSize(720, 405, 1), { width: 720, height: 405 });
  assert.deepEqual(reelsBufferSize(960, 540, 2), { width: 1920, height: 1080 });
  assert.deepEqual(reelsBufferSize(2560, 1440, 3), { width: 1920, height: 1080 });
  const small = reelsBufferSize(500, 281.25, 1.25);
  assert.equal(small.width / small.height, REELS_ASPECT);
  assert.ok(Math.abs(small.width - 625) <= 8);
});

test('all temple designs and the entire workshop fit inside the landscape safe area', () => {
  const { owners } = createWorld();
  const shots = PROJECTS.map(project => ({ ...project, bounds: projectBounds(owners, project.id) }));
  const workshop = new THREE.Box3(new THREE.Vector3(WORKSHOP.minX, WORKSHOP.minY, WORKSHOP.minZ),
    new THREE.Vector3(WORKSHOP.maxX, WORKSHOP.maxY, WORKSHOP.maxZ));
  for (const shot of [...shots, { id: 'workshop', view: WORKSHOP_VIEW, center: { x: -43, y: 3, z: 33 }, bounds: workshop }]) {
    const camera = new THREE.PerspectiveCamera(48, REELS_ASPECT, .1, 480);
    camera.position.set(shot.view.x, shot.view.y, shot.view.z);
    assert.ok(!shot.bounds.isEmpty());
    frameReelsOverview(camera, shot.bounds, shot.center);
    camera.updateMatrixWorld();
    const { min, max } = shot.bounds;
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
      assertInSafeArea(camera, new THREE.Vector3(x, y, z), shot.id);
    }
  }
});

test('landscape follow frames feet, head and reachable roof while the builder moves and looks up', () => {
  const camera = new THREE.PerspectiveCamera(58, REELS_ASPECT, .1, 480);
  const view = new PlayerView();
  view.reels = true;
  const floor = (_x: number, y: number) => y < 1;
  for (const yaw of [0, 1.7, -2.8]) {
    for (const pitch of [-1.5, -.55, -.12, 0, .32, .6, .95, 1.5]) {
      view.reset();
      for (let i = 0; i < 5; i++) {
        const body = { x: i * .12, y: 1 + i * .08, z: 2, vy: 2, grounded: false };
        view.update(camera, body, yaw, pitch, 1 / 60, floor);
        camera.updateMatrixWorld();
        for (const x of [-.35, .35]) for (const z of [-.25, .25]) for (const height of [0, 2.05]) {
          assertInSafeArea(camera, new THREE.Vector3(body.x + x, body.y + height, body.z + z), 'builder');
        }
        if (pitch >= 0) {
          const look = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
          const eye = new THREE.Vector3(body.x, body.y + EYE_HEIGHT, body.z);
          assertInSafeArea(camera, eye.addScaledVector(look, 7.5), 'reachable roof');
        }
      }
    }
  }
  view.reels = false;
  view.reset();
  view.update(camera, { x: 0, y: 1, z: 0, vy: 0, grounded: true }, 0, -.12, 1 / 60, floor);
  assert.equal(camera.fov, 58);
  assert.ok(camera.position.z < 4.3);
});

test('first person keeps its eye position, both palms and the building brick inside the landscape frame', () => {
  const view = new PlayerView();
  view.setPerspective('first');
  view.reels = true;
  const camera = new THREE.PerspectiveCamera(65, REELS_ASPECT, .1, 480);
  const hands = view.hands;
  hands.camera.aspect = REELS_ASPECT;
  hands.camera.updateProjectionMatrix();
  hands.camera.updateMatrixWorld();
  for (let i = 0; i < 64; i++) {
    const body = { x: i * .05, y: 1, z: 4, vy: 0, grounded: true };
    if (i === 12) hands.work();
    view.update(camera, body, .5, -.12, 1 / 60, () => false);
    assert.deepEqual(camera.position.toArray(), [body.x, body.y + EYE_HEIGHT, body.z]);
    hands.scene.updateMatrixWorld();
    for (const arm of hands.arms) assertInSafeArea(hands.camera, arm.getWorldPosition(new THREE.Vector3()), 'palm');
    if (hands.brick.visible) assertInSafeArea(hands.camera, hands.brick.getWorldPosition(new THREE.Vector3()), 'brick');
  }
});

test('a reachable brick overhead stays selectable when the landscape camera pans to include the builder', () => {
  const body = { x: .5, y: 1, z: .5, vy: 0, grounded: true };
  const eye = new THREE.Vector3(body.x, body.y + EYE_HEIGHT, body.z);
  const camera = new THREE.PerspectiveCamera(72, REELS_ASPECT, .1, 480);
  const view = new PlayerView(), ray = new THREE.Ray();
  view.reels = true;
  view.update(camera, body, 0, 1.5, 1 / 60, (_x, y) => y < 1);
  view.buildRay(camera, eye, ray);
  const hit = raycast(ray.origin, ray.direction, BUILD_REACH, (x,y,z) => x === 0 && y === 8 && z === 0);
  assert.equal(hit?.y, 8);
  assert.deepEqual(ray.origin.toArray(), eye.toArray());
  view.reels = false;
  view.reset();
  view.update(camera, body, 0, -.12, 1 / 60, () => false);
  view.buildRay(camera, eye, ray);
  assert.deepEqual(ray.origin.toArray(), camera.position.toArray());
  assert.ok(ray.direction.distanceTo(camera.getWorldDirection(new THREE.Vector3())) < 1e-9);
});
