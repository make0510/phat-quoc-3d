import { EYE_HEIGHT, type Body } from '../../shared/physics.js';
import type { Vec3 } from '../../shared/world.js';
import { angleDelta, blend } from '../movement.js';

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const ease = (difference: number, rate: number, limit: number, dt: number) =>
  clamp(difference * blend(rate, dt), -limit * dt, limit * dt);

/** Follow the current construction site, independently of turns at navigation nodes. */
export class AssistCamera {
  yaw = 0;
  pitch = 0;
  private height?: number;
  private floor = 0;

  begin(yaw: number, pitch: number) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.height = undefined;
  }

  follow(body: Body, cell: Vec3 | undefined, atWork: boolean, first: boolean, dt: number): Body {
    if (this.height === undefined) this.floor = this.height = body.y;
    if (body.grounded) this.floor = body.y;
    // Show the rise onto the next tread without following the full jump arc with the viewer's eyes.
    const height = body.grounded ? body.y : this.floor + clamp((body.y - this.floor) * .42, -.9, .60);
    this.height += ease(height - this.height, 7, 3.8, dt);

    if (body.grounded && cell) {
      const dx = cell.x + .5 - body.x, dz = cell.z + .5 - body.z;
      const distance = Math.hypot(dx, dz);
      // A target directly above/below the player has no meaningful horizontal bearing.
      if (distance > (atWork ? .45 : 1.8)) {
        this.yaw += ease(angleDelta(this.yaw, Math.atan2(-dx, -dz)), 3.2, 1.35, dt);
        this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
      }
      const elevation = Math.atan2(cell.y + .5 - this.height - EYE_HEIGHT, distance);
      const pitch = atWork ? first ? clamp(elevation, -1.22, 1.22) : clamp(elevation * .48, -.32, .32) : -.10;
      this.pitch += ease(pitch - this.pitch, 3.4, .85, dt);
    }
    return { ...body, y: this.height };
  }
}
