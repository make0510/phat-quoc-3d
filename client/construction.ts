import type { TempleInstrument } from '../shared/temple-interior.js';
import type { Vec3 } from '../shared/world.js';
import type { BroomPose } from './render/banyan-tools.js';
import type { ToolId } from '../shared/tools.js';
import { BuildMotion, type BuildKind, type BuildPose } from './render/build-motion.js';

export type WorkSite = { material: number; target?: Vec3; tool?: ToolId };
export type RitualStroke={instrument:TempleInstrument;target:Vec3;time:number};
export type WorkVisual = WorkSite & { pose: BuildPose; broom?: BroomPose; emptyHands?:boolean;ritual?:RitualStroke };

/** One clock per builder. A change of perspective only changes the rig reading it. */
export class BuilderAction {
  private motion = new BuildMotion();
  private site: WorkSite = { material: 3 };
  private anticipation = 0;
  private ritual?:RitualStroke&{contact?:()=>void};
  strikeInstrument(instrument:TempleInstrument,target:Vec3,contact:()=>void){
    this.ritual={instrument,target,time:0,contact};
  }
  private committedAuto = false;
  private equipped:ToolId='hammer';

  prepare(site: WorkSite) {
    if (this.motion.busy) return;
    this.site = site;
    this.anticipation = 1.4;
  }

  cancelPreparation() { this.anticipation = 0; }

  practice(tool:ToolId) {
    this.cancelPreparation();
    this.motion.practice(tool,()=>{this.site={material:this.site.material,tool};});
  }

  confirm(site: WorkSite, kind: BuildKind, automatic: boolean, contact: () => void) {
    this.cancelPreparation();
    this.committedAuto = automatic;
    const tool=site.tool ?? this.equipped;
    this.motion.confirm(kind, contact, () => { this.site = {...site,tool}; },tool);
  }

  update(dt: number, building: boolean, autoSite?: WorkSite, tool:ToolId='hammer'): WorkVisual {
    this.equipped=tool;
    if (!building && !this.motion.busy) this.committedAuto = false;
    const preparingAuto = building && !this.committedAuto;
    if (preparingAuto && autoSite && !this.motion.busy) this.site = autoSite;
    this.anticipation = Math.max(0, this.anticipation - dt);
    const pose = this.motion.update(dt, this.anticipation > 0 || preparingAuto);
    if(this.ritual){
      this.ritual.time+=dt;
      if(this.ritual.time>=.105&&this.ritual.contact){
        this.ritual.contact();this.ritual.contact=undefined;
      }
      if(this.ritual.time>=.43)this.ritual=undefined;
    }
    return { ...this.site, ritual:this.ritual, tool:this.motion.busy || pose.impact ? this.site.tool ?? tool : tool, pose };
  }
}
