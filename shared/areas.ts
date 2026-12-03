import type { generateArchitecture } from './architecture.js';
import { ORIGINAL_CAMPUS, type Publication } from './publication.js';
import { key, Material, type VoxelMap } from './world.js';

export type GameArea = 'visit' | 'build';

/** The public campus is a finished copy of the template, independent of saved construction. */
export function visitorWorld(world:ReturnType<typeof generateArchitecture>,published:Iterable<Publication>=[]):VoxelMap {
  const voxels:VoxelMap = new Map();
  for (const [cell, material] of world.base) {
    if (material !== Material.Scaffold && (!world.owners.has(cell)||ORIGINAL_CAMPUS.has(world.owners.get(cell)!))) voxels.set(cell, material);
  }
  for (const [cell, material] of world.blueprint) if(ORIGINAL_CAMPUS.has(world.owners.get(cell)!))voxels.set(cell, material);
  // Finished floors cover the temporary inspection ports. Interior stair flights remain open.
  for (const [cell, material] of world.visitorFinish) voxels.set(cell, material);
  for(const publication of published)for(const b of publication.blocks)voxels.set(key(b.x,b.y,b.z),b.material);
  return voxels;
}
