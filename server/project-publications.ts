import type { ProjectId } from '../shared/architecture.js';
import { PROJECTS } from '../shared/architecture.js';
import { ORIGINAL_CAMPUS, type Publication } from '../shared/publication.js';
import { parseKey, WORLD_ID, type createWorld, type VoxelMap } from '../shared/world.js';
import { GameError, type Repository } from './repository.js';

export class ProjectPublications{
  readonly releases=new Map<ProjectId,Publication>();
  constructor(private readonly repo:Repository,private readonly world:ReturnType<typeof createWorld>){}
  async load(){
    const {rows}=await this.repo.pool.query<Publication>(
      'SELECT project,blocks,published_at AS "publishedAt" FROM project_publications WHERE world_id=$1',[WORLD_ID]);
    for(const row of rows)this.releases.set(row.project,{...row,publishedAt:new Date(row.publishedAt).toISOString()});
  }
  open(project:ProjectId){return ORIGINAL_CAMPUS.has(project)||this.releases.has(project);}
  list(voxels:VoxelMap){
    const counts=new Map(PROJECTS.map(({id})=>[id,{total:0,built:0}]));
    for(const [cell,id] of this.world.owners){
      const count=counts.get(id)!;count.total++;
      if(voxels.get(cell)===this.world.design.get(cell))count.built++;
    }
    return PROJECTS.map(({id,name})=>{
      const {built,total}=counts.get(id)!;
      return {id,name,built,total,status:this.open(id)?'open':built===total?'awaiting-approval':'building'};
    });
  }
  /** Called inside the world mutation queue, so an undo cannot race the final validation. */
  async approve(project:ProjectId,voxels:VoxelMap,revision:number):Promise<Publication>{
    if(!PROJECTS.some(p=>p.id===project))throw new GameError('UNKNOWN_PROJECT');
    if(this.open(project))throw new GameError('ALREADY_OPEN');
    const blocks:Publication['blocks']=[];
    for(const [cell,owner] of this.world.owners){
      if(owner!==project)continue;
      const material=this.world.design.get(cell)!;
      if(voxels.get(cell)!==material)throw new GameError('INCOMPLETE');
      blocks.push({...parseKey(cell),material});
    }
    if(!blocks.length)throw new GameError('INCOMPLETE');
    const date=await this.repo.transaction(async c=>{
      const {rows}=await c.query<{published_at:Date}>(`INSERT INTO project_publications(world_id,project,source_revision,blocks)
        VALUES($1,$2,$3,$4::jsonb) RETURNING published_at`,[WORLD_ID,project,revision,JSON.stringify(blocks)]);
      return rows[0].published_at;
    });
    const result={project,publishedAt:date.toISOString(),blocks};
    this.releases.set(project,result);return result;
  }
}
