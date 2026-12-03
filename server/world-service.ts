import { ProjectPublications } from './project-publications.js';
import type { ProjectId } from '../shared/architecture.js';
import type { ToolId } from '../shared/tools.js';
import { EventEmitter } from 'node:events';
import { createWorld, key, type Block, type Vec3 } from '../shared/world.js';
import { placementError } from '../shared/building.js';
export { placementError } from '../shared/building.js';
import type { PlaceRequest, BuildEvent } from '../shared/protocol.js';
import { GameError, Repository, type Identity } from './repository.js';
import { WorkshopWorld, validPiece, PIECE_MAP, pieceCells, inWorkshop, type PieceEvent } from '../shared/workshop.js';
import { WorkshopRepository } from './workshop-repository.js';
import { randomUUID } from 'node:crypto';

type Builder = Identity & {sessionId?:string; tool?:ToolId};

export const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function validPlace(value:unknown):value is PlaceRequest {
  if(!value||typeof value!=='object') return false;
  const r=value as PlaceRequest;
  return uuid(r.requestId)&&[r.x,r.y,r.z].every(v=>Number.isSafeInteger(v)&&Math.abs(v)<=64)
    && Object.keys(r).every(k=>['requestId','x','y','z'].includes(k));
}
export class WorldService extends EventEmitter {
  world=createWorld(); voxels=new Map(this.world.base); blocks=new Map<string,Block>(); revision=0;
  workshop=new WorkshopWorld();workshopRepo:WorkshopRepository;
  private queue:Promise<unknown>=Promise.resolve(); private pending=0;
  private lastAttempt=new Map<string,number>();
  readonly publications:ProjectPublications;
  constructor(public repo:Repository) {super();this.publications=new ProjectPublications(repo,this.world);this.workshopRepo=new WorkshopRepository(repo);}
  async init() { await this.publications.load(); const data=await this.repo.load(); this.revision=data.revision; for(const b of data.blocks) {const k=key(b.x,b.y,b.z); if(this.world.blueprint.get(k)!==b.material) throw new Error('Stored block incompatible with blueprint'); this.blocks.set(k,b);this.voxels.set(k,b.material);}
    for(const p of await this.workshopRepo.load()){
      if(!PIECE_MAP.has(p.piece)||!pieceCells(p).every(c=>inWorkshop(c)&&!this.workshop.cells.has(key(c.x,c.y,c.z))))throw new Error('Stored workshop piece incompatible with catalog');
      this.workshop.add(p);
    }
  }
  private serial<T>(fn:()=>Promise<T>):Promise<T> {
    if(this.pending>=64) return Promise.reject(new GameError('BUSY'));
    this.pending++; const task=this.queue.then(fn); this.queue=task.catch(()=>{}).finally(()=>{this.pending--;}); return task;
  }
  async place(identity:Builder,raw:unknown,position:()=>Vec3|undefined,players:()=>Vec3[]) {
    if(!validPlace(raw)) throw new GameError('INVALID');
    const now=Date.now(); if(now-(this.lastAttempt.get(identity.id)??0)<220) throw new GameError('RATE_LIMIT');
    this.lastAttempt.set(identity.id,now);
    // Prune inactive guests to bound limiter memory.
    if(this.lastAttempt.size>1000) for(const [id,t] of this.lastAttempt) if(now-t>60_000) this.lastAttempt.delete(id);
    return this.serial(async()=>{
      const p=position(); if(!p) throw new GameError('INVALID');
      const error=placementError(raw,p,this.world,this.voxels,players()); if(error) throw new GameError(error);
      const material=this.world.blueprint.get(key(raw.x,raw.y,raw.z))!;
      const result=await this.repo.place(identity.id,raw,material);
      const block={x:raw.x,y:raw.y,z:raw.z,material}; const k=key(raw.x,raw.y,raw.z);
      this.voxels.set(k,material); this.blocks.set(k,block); this.revision=result.revision;
      const event:BuildEvent={...result,block,actorSession:identity.sessionId,tool:identity.tool,playerId:identity.id,name:identity.name,requestId:raw.requestId};
      this.emit('built',event); return event;
    });
  }
  undo(id:string,reason:string) { return this.serial(async()=>{
    const event=await this.repo.undo(id,reason); const k=key(event.block.x,event.block.y,event.block.z);
    this.blocks.delete(k); this.voxels.delete(k); this.revision=event.revision; this.emit('undone',event); return event;
  }); }
  // Target and route are chosen by the server; commit uses the same reach,
  // sightline, support and collision rules as a manual placement.
  autoPlace(identity:Builder,target:Vec3,position:()=>Vec3|undefined,players:()=>Vec3[],active:()=>boolean) {
    return this.serial(async()=>{
      if(!active())return null;
      const p=position();if(!p)throw new GameError('INVALID');
      const error=placementError(target,p,this.world,this.voxels,players());if(error)throw new GameError(error);
      this.limit(identity.id);
      const {x,y,z}=target,k=key(x,y,z),material=this.world.blueprint.get(k)!,project=this.world.owners.get(k)!,requestId=randomUUID();
      const result=await this.repo.place(identity.id,{x,y,z,requestId},material,'automatic');
      const block={x,y,z,material};this.voxels.set(k,material);this.blocks.set(k,block);this.revision=result.revision;
      const event:BuildEvent={...result,block,actorSession:identity.sessionId,tool:identity.tool,playerId:identity.id,name:identity.name,requestId,automatic:true,project};
      this.emit('built',event);return event;
    });
  }
  get remaining(){return this.world.blueprint.size-this.blocks.size;}
  private limit(id:string){const now=Date.now();if(now-(this.lastAttempt.get(id)??0)<220)throw new GameError('RATE_LIMIT');this.lastAttempt.set(id,now);if(this.lastAttempt.size>1000)for(const [id,t] of this.lastAttempt)if(now-t>60000)this.lastAttempt.delete(id);}
  async placePiece(identity:Builder,raw:unknown,position:()=>Vec3|undefined,players:()=>Vec3[]){
    if(!validPiece(raw))throw new GameError('INVALID');this.limit(identity.id);
    return this.serial(async()=>{
      const pos=position();if(!pos)throw new GameError('INVALID');
      const error=this.workshop.placementError(raw,pos,this.voxels,players());if(error)throw new GameError(error);
      const event={...await this.workshopRepo.place(identity.id,raw),actorSession:identity.sessionId,tool:identity.tool};this.workshop.add(event.piece);this.revision=event.revision;this.emit('piece-built',event);return event;
    });
  }
  async removePiece(identity:Builder,raw:unknown,position:()=>Vec3|undefined){
    if(!raw||typeof raw!=='object'||Object.keys(raw).length!==1||!uuid((raw as {id?:unknown}).id))throw new GameError('INVALID');
    this.limit(identity.id);const id=(raw as {id:string}).id;
    return this.serial(async()=>{
      const piece=this.workshop.pieces.get(id),pos=position();if(!piece)throw new GameError('NOT_FOUND');if(!pos)throw new GameError('INVALID');
      if(piece.playerId!==identity.id)throw new GameError('FORBIDDEN');
      const error=this.workshop.removalError(piece,pos,this.voxels);if(error)throw new GameError(error);
      const event={...await this.workshopRepo.undo(id,identity.id,'Người xây tự gỡ',identity.id),actorSession:identity.sessionId,tool:identity.tool};this.applyPieceUndo(event);return event;
    });
  }
  undoPiece(id:string,reason:string){return this.serial(async()=>{const event=await this.workshopRepo.undo(id,'admin-token',reason);event.administrative=true;this.applyPieceUndo(event);return event;});}
  private applyPieceUndo(event:PieceEvent){this.workshop.remove(event.piece.id);this.revision=event.revision;this.emit('piece-removed',event);}
  approveProject(id:ProjectId){
    return this.serial(async()=>{
      const entry=await this.publications.approve(id,this.voxels,this.revision);
      this.emit('published',entry);return entry;
    });
  }
  async drain() {await this.queue;}
}
