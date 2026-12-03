import assert from 'node:assert/strict';
import { randomUUID,createHash,randomBytes } from 'node:crypto';
import { mkdtemp,rm } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { localDatabase } from '../scripts/database.js';
import { createWorld as legacyWorld } from '../shared/versions/world-v1.js';
import { createWorld,key,parseKey } from '../shared/world.js';
import { Repository } from '../server/repository.js';
import { WorldService } from '../server/world-service.js';
import { templateMapping } from '../server/template-migration.js';
const directory=await mkdtemp('/tmp/phatquoc-migration-'),database=await localDatabase(directory,55434);
let repo:Repository|undefined;
try {
  const db=new pg.Client({connectionString:database.url});await db.connect();
  await db.query(await readFile(new URL('../server/migrations/001_initial.sql',import.meta.url),'utf8'));
  const id=randomUUID(),token=randomBytes(32).toString('base64url');
  await db.query("INSERT INTO worlds(id,version,revision) VALUES('an-lac',1,41)");
  await db.query('INSERT INTO players(id,name,token_hash) VALUES($1,$2,$3)',[id,'Người xây phiên bản cũ',createHash('sha256').update(token).digest('hex')]);
  const placements=[...legacyWorld().blueprint].map(([k,material],i)=>({id:randomUUID(),request_id:randomUUID(),...parseKey(k),material,undone:i%3===0}));
  await db.query(`INSERT INTO placements(id,world_id,player_id,request_id,x,y,z,material,undone_at)
    SELECT p.id,'an-lac',$1,p.request_id,p.x,p.y,p.z,p.material,CASE WHEN p.undone THEN now() ELSE NULL END
    FROM jsonb_to_recordset($2::jsonb) p(id uuid,request_id uuid,x integer,y integer,z integer,material integer,undone boolean)`,[id,JSON.stringify(placements)]);
  await db.query("INSERT INTO blocks(world_id,x,y,z,material,placement_id) SELECT world_id,x,y,z,material,id FROM placements WHERE undone_at IS NULL");
  const active=placements.filter(p=>!p.undone).length;
  await db.query("INSERT INTO contributions(world_id,player_id,score) VALUES('an-lac',$1,$2)",[id,active]);
  await db.end();
  repo=new Repository(database.url);await repo.init();
  const world=createWorld(),state=await repo.load();
  assert.equal(state.blocks.length,active);assert.equal(state.revision,42);assert.equal(await repo.score(id),active);assert.equal((await repo.authenticate(token))?.id,id);
  for(const block of state.blocks)assert.equal(world.blueprint.get(key(block.x,block.y,block.z)),block.material);
  const after=await repo.pool.query('SELECT * FROM placements');assert.equal(after.rows.length,placements.length);
  const mapping=templateMapping();assert.equal(new Set(mapping.map(m=>key(m.nx,m.ny,m.nz))).size,mapping.length);
  for(const p of placements){const current=after.rows.find(r=>r.id===p.id),m=mapping.find(m=>m.ox===p.x&&m.oy===p.y&&m.oz===p.z)!;assert.equal(current.request_id,p.request_id);assert.equal(!!current.undone_at,p.undone);assert.equal(current.material,p.material);assert.equal(key(current.x,current.y,current.z),key(m.nx,m.ny,m.nz));}
  assert.equal((await repo.pool.query('SELECT mapping FROM world_template_migrations')).rows[0].mapping.length,416);
  console.log('✓ All 416 legacy coordinates migrate uniquely; active/undone history, IDs, guest and scores preserved');
  await repo.close();repo=new Repository(database.url);await repo.init();assert.equal((await repo.load()).revision,42);
  console.log('✓ Migration is idempotent across restarts');
  const service=new WorldService(repo);await service.init();const target=placements.find(p=>!p.undone)!;await service.undo(target.id,'Hoàn tác sau chuyển mẫu');assert.equal(await repo.score(id),active-1);assert.equal(service.blocks.size,active-1);
  console.log('✓ Migrated placements can still be undone and their contribution is decremented once');
} finally {await repo?.close();await database.stop();await rm(directory,{recursive:true,force:true});}
