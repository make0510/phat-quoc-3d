import type { ProjectId } from './architecture.js';
import type { Block } from './world.js';

/** These were already open to visitors before the approval system was introduced. */
export const ORIGINAL_CAMPUS: ReadonlySet<ProjectId> = new Set([
  'main-hall','bell-tower','lotus-pavilion','entrance','one-pillar','garden-temple','sutra-hall','play-garden'
]);
export type Publication = {project:ProjectId;publishedAt:string;blocks:Block[]};
