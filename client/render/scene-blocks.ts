import { visitorWorld, type GameArea } from '../../shared/areas.js';
import { ORIGINAL_CAMPUS, type Publication } from '../../shared/publication.js';
import type { ProjectId } from '../../shared/architecture.js';
import { key, type Block, type createWorld, type VoxelMap } from '../../shared/world.js';

type World = ReturnType<typeof createWorld>;

/** The active collision map is also the map used by the meshers. Only server blocks enter saved. */
export class SceneBlocks {
  area: GameArea = 'visit';
  readonly voxels: VoxelMap;
  readonly ghosts: VoxelMap = new Map();
  private readonly published=new Set<ProjectId>();
  private readonly saved: VoxelMap = new Map();
  private readonly visitorCells = new Map<string, number | undefined>();

  constructor(private readonly world: World) {
    this.voxels = visitorWorld(world);
    // Keep just the differing cells so walking between areas shares the terrain and GPU batches.
    for (const [k, material] of world.base) {
      if (this.voxels.get(k) !== material) this.visitorCells.set(k, this.voxels.get(k));
    }
    for (const [k, material] of this.voxels) {
      if (!world.base.has(k)) this.visitorCells.set(k, material);
    }
    for (const k of world.blueprint.keys()) this.visitorCells.set(k, this.voxels.get(k));
  }

  setArea(area: GameArea) {
    if (area === this.area) return [];
    this.area = area;
    const changed: string[] = [];
    for (const k of this.visitorCells.keys()) if (this.syncCell(k)) changed.push(k);
    return changed;
  }

  reset(blocks: Block[]) {
    this.saved.clear();
    for (const block of blocks) {
      const k = key(block.x, block.y, block.z);
      if (this.world.blueprint.has(k)) this.saved.set(k, block.material);
    }
    const changed: string[] = [];
    if (this.area === 'build') {
      for (const k of this.world.blueprint.keys()) if (this.syncCell(k)) changed.push(k);
    }
    return changed;
  }

  setBlock(block: Block, remove: boolean) {
    const k = key(block.x, block.y, block.z);
    if (!this.world.blueprint.has(k)) return [];
    if (remove) this.saved.delete(k);
    else this.saved.set(k, block.material);
    return this.area === 'build' && this.syncCell(k) ? [k] : [];
  }

  isOpen(id:ProjectId){return ORIGINAL_CAMPUS.has(id)||this.published.has(id);}
  publish(entry:Publication){
    if(this.isOpen(entry.project))return [];
    this.published.add(entry.project);
    const changed:string[]=[];
    for(const b of entry.blocks){
      const k=key(b.x,b.y,b.z);
      this.visitorCells.set(k,b.material);
      if(this.area==='visit'&&this.syncCell(k))changed.push(k);
    }
    return changed;
  }

  projectProgress(id: ProjectId) {
    let total = 0, built = 0;
    for (const [k, owner] of this.world.owners) {
      if (owner !== id) continue;
      total++;
      if (this.world.fixed.has(k) || this.saved.has(k)) built++;
    }
    return { total, built };
  }

  private syncCell(k: string) {
    const building = this.area === 'build';
    const material = building ? this.saved.get(k) ?? this.world.base.get(k) : this.visitorCells.get(k);
    const ghost = building && !this.saved.has(k) ? this.world.blueprint.get(k) : undefined;
    if (this.voxels.get(k) === material && this.ghosts.get(k) === ghost) return false;
    if (material === undefined) this.voxels.delete(k);
    else this.voxels.set(k, material);
    if (ghost === undefined) this.ghosts.delete(k);
    else this.ghosts.set(k, ghost);
    return true;
  }
}
