import * as THREE from 'three';
import type { ToolId } from '../../shared/tools.js';
export { createMallet, MALLET_FACE } from './hand-tools.js';

export type BuildKind = 'place' | 'remove';
export type BuildPose = {
  reach: number;  // supporting hand, 0 at rest and 1 at the work surface
  lift: number;   // hammer pulled back
  strike: number; // hammer face travelling towards the seat, 1 at contact
  tool: number;   // blend between walk and tool grips
  brick: number;  // presentation of the loose brick in the supporting hand
  impact: boolean;
  sweep?: number; // signed movement across the brick for a trowel or brush
  kind: BuildKind;
};

const WINDUP = .215;
const DOWNSWING = .105;
const CONTACT_HOLD = .027;
const REBOUND = .105;
const RECOVER = .255;
const REST: BuildPose = { reach: 0, lift: 0, strike: 0, tool: 0, brick: 0, impact: false, kind: 'place', sweep:0 };
export const TOOL_STROKE = {
  hammer: { lift:1,     lead:1,   down:DOWNSWING, hold:CONTACT_HOLD, sweep:0 },
  trowel: { lift:.34,   lead:.85, down:.14, hold:.15, sweep:.064 },
  mallet: { lift:1.15,  lead:1.2, down:.12, hold:.04, sweep:0 },
  brush:  { lift:.24,   lead:.75, down:.12, hold:.18, sweep:.082 }
} satisfies Record<ToolId, {lift:number;lead:number;down:number;hold:number;sweep:number}>;
const ease = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
type Stroke = { kind: BuildKind; tool:ToolId; practice?:boolean; onImpact?: () => void; onStart?: () => void };

/** A clock belongs to a builder. Both cameras can read the same pose. */
export class BuildMotion {
  readonly pose: BuildPose = { ...REST };
  private from = { ...REST };
  private stroke?: Stroke;
  private queue: Stroke[] = [];
  private elapsed = 0;
  private windup = WINDUP;
  private prepared = 0;
  private waitForRelease = false;

  get busy() { return !!this.stroke; }

  confirm(kind: BuildKind = 'place', onImpact?: () => void, onStart?: () => void, tool:ToolId='hammer') {
    const stroke = { kind, tool, onImpact, onStart };
    if (this.stroke?.practice) { this.queue.length=0; this.begin(stroke); return; }
    if (this.stroke) this.queue.push(stroke);
    else this.begin(stroke);
  }

  practice(tool:ToolId, onStart:()=>void) {
    if (this.stroke && !this.stroke.practice) return;
    const swing:Stroke={kind:'remove', tool, practice:true, onStart};
    // Keep at most one follow-up gesture. An accepted build preempts both immediately.
    if (this.stroke) this.queue[0]=swing;
    else this.begin(swing);
  }

  reset() {
    this.queue.length = 0;
    this.stroke = undefined;
    this.prepared = this.elapsed = 0;
    this.waitForRelease = false;
    Object.assign(this.pose, REST);
  }

  private begin(stroke: Stroke) {
    this.stroke = stroke;
    Object.assign(this.from, this.pose);
    this.pose.kind = stroke.kind;
    this.elapsed = 0;
    // A builder already holding the tool only needs to hinge their wrist for a second tap.
    this.windup = WINDUP * TOOL_STROKE[stroke.tool].lead * (stroke.practice ? .72 : 1) * (1 - this.pose.lift) * (1 - .74 * this.pose.tool);
    this.prepared = 0;
    this.waitForRelease = true;
    stroke.onStart?.();
  }

  private windUp(progress: number, from: BuildPose) {
    const ready = ease(progress * 1.25);
    const lift = ease((progress - .12) / .88);
    this.pose.reach = THREE.MathUtils.lerp(from.reach, this.stroke?.practice ? .60 : 1, ready);
    this.pose.lift = THREE.MathUtils.lerp(from.lift, 1, lift);
    this.pose.strike = from.strike * (1 - ease(progress));
    this.pose.tool = THREE.MathUtils.lerp(from.tool, 1, ease(progress * 1.6));
    this.pose.brick = THREE.MathUtils.lerp(from.brick, this.pose.kind === 'place' ? 1 : 0, ready);
    this.pose.sweep = (from.sweep ?? 0) * (1-ready);
  }

  private sample(profile:typeof TOOL_STROKE[ToolId]) {
    if (this.elapsed < this.windup) {
      this.windUp(this.elapsed / this.windup, this.from);
      return;
    }
    const sinceHit = this.elapsed - this.windup - profile.down;
    const recovery = ease((sinceHit - profile.hold - REBOUND) / RECOVER);
    const recoil = ease((sinceHit - profile.hold) / REBOUND);
    // Accelerate into contact and change direction quickly on the solid surface.
    const advance=Math.min(1, (this.elapsed - this.windup) / profile.down);
    const down = profile.sweep ? ease(advance) : advance ** 2;
    this.pose.strike = down * (1 - recoil) * (this.stroke?.practice ? .84 : 1);
    this.pose.lift = (1 - down) + .29 * recoil * (1 - recovery);
    this.pose.reach = this.pose.tool = 1 - recovery;
    if (this.stroke?.practice) this.pose.reach *= .60;
    this.pose.brick = this.pose.kind === 'place' ? 1 - ease((sinceHit - profile.hold) / .095) : 0;
    this.pose.sweep = profile.sweep * (2*ease(sinceHit/profile.hold)-1) * this.pose.strike;
  }

  update(dt: number, preparing = false): BuildPose {
    let remaining = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    this.pose.impact = false;
    if (!preparing) this.waitForRelease = false;
    if (!this.stroke) {
      this.prepared = THREE.MathUtils.clamp(this.prepared + (preparing && !this.waitForRelease ? remaining : -remaining) / WINDUP, 0, 1);
      this.pose.kind = 'place';
      this.windUp(this.prepared, REST);
      return this.pose;
    }

    while (this.stroke && remaining > 0) {
      const profile=TOOL_STROKE[this.stroke.tool];
      const hit = this.windup + profile.down;
      const end = hit + profile.hold + REBOUND + RECOVER;
      // A queued stroke can pick up from the recoil, without snapping through idle.
      const showingContact = dt <= .1 && this.elapsed < hit && this.elapsed + remaining >= hit;
      const transition = this.queue.length && !showingContact ? Math.max(this.elapsed, hit + Math.max(.08,profile.hold)) : end;
      const next = Math.min(this.elapsed + remaining, transition);
      const contact = this.elapsed < hit && next >= hit;
      remaining -= next - this.elapsed;
      this.elapsed = next;
      this.sample(profile);
      if (contact && !this.stroke.practice) {
        this.pose.impact = true;
        this.stroke.onImpact?.();
      }
      if (next < transition) break;
      const queued = this.queue.shift();
      if (queued) this.begin(queued);
      else {
        this.stroke = undefined;
        const impact = this.pose.impact;
        Object.assign(this.pose, REST, { impact });
      }
    }
    // A short contact can fall between display frames. Give the renderer one exact contact pose.
    if (this.pose.impact && dt <= .1 && this.stroke) {
      this.pose.strike = this.pose.reach = this.pose.tool = 1;
      this.pose.brick = this.pose.kind === 'place' ? 1 : 0;
      this.pose.lift = 0;
    }
    return this.pose;
  }
}
