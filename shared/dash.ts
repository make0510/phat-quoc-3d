import { collides, TICK, type Body } from './physics.js';
import type { Vec3, VoxelMap } from './world.js';

export const DASH_DISTANCE = 4.2;
export const DASH_COOLDOWN_MS = 3000;
const DASH_TICKS = Math.round(.2 / TICK);
const MAX_STEP = .10;
type Obstacle = (body: Vec3) => boolean;

export type DashReply =
  | { ok: true; yaw: number; origin: Body }
  | { ok: false; reason: 'merit' | 'replay' | 'storage' | 'busy' | 'ground' | 'blocked' | 'cooldown'; retryMs?: number };

export function validDashRequest(raw: unknown): raw is { yaw: number; requestId:string } {
  if (!raw || typeof raw !== 'object' || Object.keys(raw).length !== 2 || !('yaw' in raw) ||
    !('requestId' in raw) || typeof raw.requestId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(raw.requestId)) return false;
  return typeof raw.yaw === 'number' && Number.isFinite(raw.yaw) && Math.abs(raw.yaw) <= Math.PI * 2;
}

export class DashBurst {
  private tick = 0;
  private readonly dx: number;
  private readonly dz: number;
  constructor(yaw: number) {
    this.dx = -Math.sin(yaw);
    this.dz = -Math.cos(yaw);
  }

  private canStep(next: Vec3, world: VoxelMap, obstacle?: Obstacle) {
    // The floor probe includes workshop pieces. A burst stops at the lip of a drop.
    return !collides(next, world, obstacle) && collides({ ...next, y: next.y - .16 }, world, obstacle);
  }

  canStart(body: Body, world: VoxelMap, obstacle?: Obstacle) {
    return body.grounded && this.canStep({ x: body.x + this.dx * MAX_STEP, y: body.y, z: body.z + this.dz * MAX_STEP }, world, obstacle);
  }

  /** Advance one fixed tick; both peers use the same easing and swept collision checks. */
  advance(body: Body, world: VoxelMap, obstacle?: Obstacle) {
    if (this.tick >= DASH_TICKS) return false;
    const progress = this.tick / DASH_TICKS;
    const nextProgress = ++this.tick / DASH_TICKS;
    const distance = DASH_DISTANCE * (Math.cos(progress * Math.PI) - Math.cos(nextProgress * Math.PI)) / 2;
    const checks = Math.ceil(distance / MAX_STEP);
    const dx = this.dx * distance / checks;
    const dz = this.dz * distance / checks;
    for (let i = 0; i < checks; i++) {
      const next = { x: body.x + dx, y: body.y, z: body.z + dz };
      if (!this.canStep(next, world, obstacle)) {
        this.tick = DASH_TICKS;
        return false;
      }
      body.x = next.x;
      body.z = next.z;
    }
    return this.tick < DASH_TICKS;
  }
}
