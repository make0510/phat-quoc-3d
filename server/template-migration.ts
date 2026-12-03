import type { PoolClient } from 'pg';
import { createWorld, parseKey, WORLD_ID } from '../shared/world.js';
import { createWorld as oldWorld } from '../shared/versions/world-v1.js';
export type TemplateMapping={ox:number;oy:number;oz:number;nx:number;ny:number;nz:number;material:number};
export function templateMapping():TemplateMapping[] {
  const previous=oldWorld().blueprint,next=createWorld().blueprint;
  const available=new Map<number,string[]>();
  // Insertion order is the construction priority defined by the new template.
  for(const [k,m] of next){const cells=available.get(m)??[];cells.push(k);available.set(m,cells);}
  return [...previous].map(([k,m])=>{
    const target=available.get(m)?.shift();if(!target)throw new Error(`Template v2 cannot preserve material ${m}`);
    const old=parseKey(k),p=parseKey(target);return {ox:old.x,oy:old.y,oz:old.z,nx:p.x,ny:p.y,nz:p.z,material:m};
  });
}
export async function migrateTemplate(client:PoolClient) {
  const mapping=templateMapping();
  await client.query('BEGIN');
  try {
    const {rows}=await client.query('SELECT version FROM worlds WHERE id=$1 FOR UPDATE',[WORLD_ID]);
    if(rows[0].version!==1){await client.query('ROLLBACK');return;}
    await client.query(`CREATE TABLE IF NOT EXISTS world_template_migrations (
      world_id text REFERENCES worlds(id), from_version integer, to_version integer,
      mapping jsonb NOT NULL, migrated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY(world_id,from_version,to_version))`);
    await client.query(`CREATE TEMP TABLE template_mapping ON COMMIT DROP AS
      SELECT * FROM jsonb_to_recordset($1::jsonb) AS m(ox integer,oy integer,oz integer,nx integer,ny integer,nz integer,material integer)`,[JSON.stringify(mapping)]);
    const unmatched=await client.query(`SELECT p.id FROM placements p LEFT JOIN template_mapping m
      ON p.x=m.ox AND p.y=m.oy AND p.z=m.oz AND p.material=m.material
      WHERE p.world_id=$1 AND m.ox IS NULL LIMIT 1`,[WORLD_ID]);
    if(unmatched.rowCount)throw new Error('Unrecognized legacy placement; database kept unchanged.');
    // Temporary coordinates avoid primary-key conflicts while preserving every row.
    await client.query('UPDATE blocks SET x=x+10000 WHERE world_id=$1',[WORLD_ID]);
    await client.query(`UPDATE placements p SET x=m.nx,y=m.ny,z=m.nz FROM template_mapping m
      WHERE p.world_id=$1 AND p.x=m.ox AND p.y=m.oy AND p.z=m.oz AND p.material=m.material`,[WORLD_ID]);
    await client.query(`UPDATE blocks b SET x=p.x,y=p.y,z=p.z FROM placements p WHERE b.placement_id=p.id AND b.world_id=$1`,[WORLD_ID]);
    await client.query('INSERT INTO world_template_migrations(world_id,from_version,to_version,mapping) VALUES($1,1,2,$2)',[WORLD_ID,JSON.stringify(mapping)]);
    await client.query('UPDATE worlds SET version=2,revision=revision+1 WHERE id=$1',[WORLD_ID]);
    await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK');throw e;}
}
