import type { Body } from '../shared/physics.js';
import type { FaceExpression } from './render/facial-expressions.js';

// Use the same replicated pose on both browsers. A normal jump peaks below 1.6 m.
export class ReactionMotion {
  private sample?: { x:number; y:number; z:number; at:number; seat:string };
  private peak = 0;
  private descending = false;

  observe(p:Body, at:number, vehicle:string, playground:string):FaceExpression|undefined {
    const last=this.sample, seat=playground||vehicle;
    this.sample={x:p.x,y:p.y,z:p.z,at,seat};
    if(!last || at<last.at || at-last.at>600 || Math.hypot(p.x-last.x,p.z-last.z)>5 || Math.abs(p.y-last.y)>4){
      this.peak=p.y; this.descending=false; return;
    }
    if(seat || last.seat){
      this.peak=p.y; this.descending=false;
      if(playground && last.seat!==playground)return 'laugh';
      return;
    }
    this.peak=Math.max(this.peak,p.y);
    if(!p.grounded){
      if(p.vy < -6)this.descending=true;
      return;
    }
    const hardLanding=this.descending && this.peak-p.y>=2.35;
    this.peak=p.y; this.descending=false;
    return hardLanding?'pain':undefined;
  }
}

// Repeated hammer swings and automatic bricks should read as beats with a neutral pause.
export class ReactionTiming {
  private last?: {expression: FaceExpression; at: number};
  accept(expression:FaceExpression,at:number){
    const elapsed=at-(this.last?.at??-Infinity);
    if(this.last?.expression===expression && elapsed<(expression==='smile'?4200:2200))return false;
    if(this.last && expression!=='pain' && elapsed<(this.last.expression==='pain'?1400:650))return false;
    this.last={expression,at};return true;
  }
}
