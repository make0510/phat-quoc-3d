import * as THREE from 'three';
import { parseKey, type Vec3 } from '../../shared/world.js';
import type { ProjectId } from '../../shared/architecture.js';

export const REELS_ASPECT = 16 / 9;
// Margins are fractions of the finished video. Leave more space for captions and the action rail.
export const REELS_SAFE = { left: 0.06, right: 0.06, top: 0.07, bottom: 0.13 };

export function reelsBufferSize(width: number, height: number, density: number) {
  const units = Math.min(width / 16, height / 9) * Math.min(density, 2);
  const scale = THREE.MathUtils.clamp(Math.round(units), 1, 120);
  return { width: 16 * scale, height: 9 * scale };
}

/** Include the missing cells too, so placing a brick never moves the overview camera. */
export function projectBounds(owners: ReadonlyMap<string, ProjectId>, project: ProjectId) {
  const bounds = new THREE.Box3();
  const corner = new THREE.Vector3();
  for (const [cell, owner] of owners) {
    if (owner !== project) continue;
    const { x, y, z } = parseKey(cell);
    bounds.expandByPoint(corner.set(x, y, z));
    bounds.expandByPoint(corner.set(x + 1, y + 1, z + 1));
  }
  return bounds.expandByScalar(1.2); // Curled eaves and caps extend past their owning voxels.
}

/** Fit all eight corners inside the safe rectangle, keeping the selected project's viewing direction. */
export function frameReelsOverview(camera: THREE.PerspectiveCamera, bounds: THREE.Box3, target: Vec3) {
  if (bounds.isEmpty()) return;
  const back = camera.position.clone().sub(new THREE.Vector3(target.x, target.y, target.z)).normalize();
  back.y = Math.max(back.y, 0.36); // See over the courtyard wall when backing away for a wide roof.
  back.normalize();
  const right = new THREE.Vector3().crossVectors(camera.up, back).normalize();
  const up = new THREE.Vector3().crossVectors(back, right);
  const center = bounds.getCenter(new THREE.Vector3());
  const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanX = tanY * camera.aspect;
  // Half extents and center in normalized device coordinates (−1 to 1).
  const halfX = 1 - REELS_SAFE.left - REELS_SAFE.right;
  const halfY = 1 - REELS_SAFE.top - REELS_SAFE.bottom;
  const centerX = REELS_SAFE.left - REELS_SAFE.right;
  const centerY = REELS_SAFE.bottom - REELS_SAFE.top;
  const offset = new THREE.Vector3();
  let distance = camera.near;
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        offset.set(x, y, z).sub(center);
        const depth = offset.dot(back);
        const fitX = Math.abs(offset.dot(right) / tanX + centerX * depth) / halfX;
        const fitY = Math.abs(offset.dot(up) / tanY + centerY * depth) / halfY;
        distance = Math.max(distance, depth + Math.max(fitX, fitY));
      }
    }
  }
  center.addScaledVector(right, -centerX * distance * tanX);
  center.addScaledVector(up, -centerY * distance * tanY);
  camera.position.copy(center).addScaledVector(back, distance);
  camera.lookAt(center);
}
