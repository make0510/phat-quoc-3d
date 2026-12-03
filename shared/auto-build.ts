import { PROJECTS, type ProjectId } from './architecture.js';
import type { Vec3 } from './world.js';
export const ASSIST_COOLDOWN_MS=2500;
export type AutoRequest={action:'place'|'cancel';project:ProjectId};
export type AutoStatus={active:boolean;remaining:number;placed:number;project:ProjectId;
  phase:'idle'|'walking'|'building'|'finishing'|'waiting'|'done'|'cancelled'|'blocked'|'complete'|'error';target?:Vec3};
export function validAutoRequest(value:unknown):value is AutoRequest{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const r=value as AutoRequest;
  return Object.keys(r).length===2&&['place','cancel'].includes(r.action)&&PROJECTS.some(p=>p.id===r.project);
}
