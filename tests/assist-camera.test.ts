import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import * as THREE from 'three';
import { AssistCamera } from '../client/render/assist-camera.js';
import { PlayerView, type Perspective } from '../client/render/player-view.js';
import { angleDelta } from '../client/movement.js';
import { AutoBuilder, type AssistActor } from '../server/auto-builder.js';
import type { Repository } from '../server/repository.js';
import { WorldService } from '../server/world-service.js';
import { SPAWN, parseKey, type Vec3 } from '../shared/world.js';
import { EYE_HEIGHT, TICK, idleInput, stepBody } from '../shared/physics.js';

const routes = [
  { project: 'lotus-pavilion', title: 'assisted construction climbs the pavilion stair and frames the whole builder in both views' },
  { project: 'main-hall', title: 'camera angle and horizon remain steady along the courtyard wall and up to the last roof brick' }
] as const;
for (const { project, title } of routes) test(title, async t => {
  let now = 100_000;
  t.mock.method(Date, 'now', () => now);
  const writes: Vec3[] = [];
  const repository: Pick<Repository, 'place'> = {
    async place(_id, request, _material, source) {
      assert.equal(source, 'automatic');
      writes.push({ x: request.x, y: request.y, z: request.z });
      return { revision: writes.length, score: writes.length, placementId: randomUUID() };
    }
  };
  const world = new WorldService(repository as Repository);
  const upperRoof = project === 'main-hall';
  if (upperRoof) {
    const lastBrick = [...world.world.blueprint.keys()].filter(k => world.world.owners.get(k) === project)
      .sort((a, b) => parseKey(b).y - parseKey(a).y)[0];
    for (const [k, material] of world.world.blueprint) {
      if (k === lastBrick) continue;
      world.voxels.set(k, material);
      world.blocks.set(k, { ...parseKey(k), material });
    }
    assert.equal(world.remaining, 1);
  }
  const actor: AssistActor = { ...SPAWN, grounded: true, vy: 0, yaw: 0, pitch: 0, building: false };
  const actors = new Map([['builder', actor]]);
  const builder = new AutoBuilder(world, () => actors, () => {});
  t.after(() => builder.dispose());
  const identity = { id: randomUUID(), name: 'An' };
  await builder.configure('builder', identity, { action: 'place', project });
  const target = builder.state('builder').target!;
  assert.ok(target);
  const solid = (x: number, y: number, z: number) =>
    world.workshop.solid(Math.floor(x * 4), Math.floor(y * 4), Math.floor(z * 4), world.voxels);
  const modes = (['first', 'third'] as Perspective[]).flatMap(perspective => [false, true].map(recording => {
    const view = new PlayerView();
    view.setPerspective(perspective);
    view.reels = recording;
    const camera = new THREE.PerspectiveCamera(58, 16 / 9, .1, 480);
    const assist = new AssistCamera();
    assist.begin(.8, .04);
    return { view, camera, assist, previousHeight: actor.y, previousViewYaw: undefined as number | undefined,
      previousOrientation: undefined as THREE.Quaternion | undefined };
  }));

  let jumps = 0, verticalWaits = 0, climbed = 0;
  for (let tick = 0; builder.state('builder').active && tick < 1500; tick++) {
    now += TICK * 1000;
    const input = builder.input('builder', now) ?? idleInput();
    if (builder.state('builder').phase === 'walking' && !actor.grounded && input.forward === 0) {
      // The actor has reached the next tread horizontally but is still waiting for its feet to land.
      assert.ok(Math.abs(angleDelta(actor.yaw, input.yaw)) < 1e-8, 'vertical waypoint keeps the last walk heading');
      verticalWaits++;
    }
    if (input.jump && actor.grounded) jumps++;
    stepBody(actor, input, world.voxels, TICK, point => world.workshop.collides(point), false);
    actor.yaw = input.yaw;
    actor.pitch = input.pitch;
    if (actor.grounded) climbed = Math.max(climbed, actor.y - SPAWN.y);
    await world.drain();
    const phase = builder.state('builder').phase;
    const atWork = phase === 'building' || phase === 'finishing' || phase === 'done';
    for (const mode of modes) {
      const { assist, camera, view } = mode;
      const first = view.perspective === 'first';
      const yaw = assist.yaw, pitch = assist.pitch;
      const frame = assist.follow(actor, target, atWork, first, TICK);
      const maxYaw = actor.grounded ? 1.35 * TICK : 0;
      const maxPitch = actor.grounded ? .85 * TICK : 0;
      assert.ok(Math.abs(angleDelta(yaw, assist.yaw)) <= maxYaw + 1e-8);
      assert.ok(Math.abs(pitch - assist.pitch) <= maxPitch + 1e-8);
      assert.ok(Math.abs(frame.y - mode.previousHeight) <= 3.8 * TICK + 1e-8);
      mode.previousHeight = frame.y;
      view.update(camera, frame, assist.yaw, assist.pitch, TICK, solid, actor.building, false, undefined, true);
      camera.updateMatrixWorld();
      assert.ok(!solid(camera.position.x, camera.position.y, camera.position.z));
      const direction = camera.getWorldDirection(new THREE.Vector3());
      const viewYaw = Math.atan2(-direction.x, -direction.z);
      if (mode.previousViewYaw !== undefined) {
        const maxRate = actor.grounded ? 1.4 : 0;
        assert.ok(Math.abs(angleDelta(mode.previousViewYaw, viewYaw)) <= maxRate * TICK + 1e-8);
      }
      mode.previousViewYaw = viewYaw;
      if (mode.previousOrientation) {
        const radians = mode.previousOrientation.angleTo(camera.quaternion);
        assert.ok(radians / TICK < 1.65, `camera swivelled at ${(radians / TICK).toFixed(2)} rad/s near (${actor.x.toFixed(1)}, ${actor.y.toFixed(1)}, ${actor.z.toFixed(1)})`);
        mode.previousOrientation.copy(camera.quaternion);
      } else mode.previousOrientation = camera.quaternion.clone();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      assert.ok(Math.abs(right.y) < 1e-7, 'the horizon stays level');
      if (first) {
        assert.ok(Math.abs(angleDelta(assist.yaw, camera.rotation.y)) < 1e-8);
        assert.equal(camera.rotation.x, assist.pitch);
        assert.equal(camera.position.y, frame.y + EYE_HEIGHT);
      } else {
        // Both stair approaches have space on at least one shoulder, including beside the courtyard wall.
        for (const height of [0, 1.91]) {
          const screen = new THREE.Vector3(actor.x, actor.y + height, actor.z).project(camera);
          assert.ok(Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1 && Math.abs(screen.z) < 1);
        }
        const position = camera.position;
        if (position.y >= actor.y && position.y < actor.y + 1.91) {
          assert.ok(Math.hypot(position.x - actor.x, position.z - actor.z) > .55, 'camera remains outside the local avatar');
        }
      }
    }
    if (writes.length) {
      await builder.configure('builder', identity, { action: 'cancel', project });
      break;
    }
  }
  assert.ok(jumps >= 2 && climbed > 1.8, 'route really ascends several treads');
  if (upperRoof) {
    assert.ok(climbed > 25);
    assert.equal(world.remaining, 0);
  }
  assert.ok(verticalWaits > 0, 'route exercised the vertical waypoint regression');
  assert.equal(builder.state('builder').active, false);
  assert.deepEqual(writes, [target]);
  for (const { camera } of modes) {
    const brick = new THREE.Vector3(target.x + .5, target.y + .5, target.z + .5).project(camera);
    assert.ok(Math.abs(brick.x) < .35 && Math.abs(brick.y) < .35 && Math.abs(brick.z) < 1,
      'the completed brick is framed in both orientations and perspectives');
  }
  for (let i = 0; i < 180; i++) assert.equal(builder.input('builder', now += TICK * 1000), undefined);
  assert.equal(writes.length, 1);
});

test('nearby vertical targets preserve the bearing and ground turns cross the yaw seam by the short arc', () => {
  for (const hz of [30, 60, 120]) {
    const assist = new AssistCamera();
    const builder = { x: .5, y: 1, z: .5, vy: 0, grounded: true };
    assist.begin(Math.PI - .1, 0);
    for (let i = 0; i < hz; i++) {
      assist.follow(builder, { x: 0, y: 6, z: 0 }, true, true, 1 / hz);
    }
    assert.equal(assist.yaw, Math.PI - .1);
    const start = assist.yaw;
    for (let i = 0; i < hz; i++) {
      const previous = assist.yaw;
      assist.follow(builder, { x: 1, y: 3, z: 10 }, false, true, 1 / hz);
      const delta = angleDelta(previous, assist.yaw);
      assert.ok(delta >= 0 && delta <= 1.35 / hz + 1e-8);
    }
    assert.ok(assist.yaw < 0 && angleDelta(start, assist.yaw) < .21);
  }
});
