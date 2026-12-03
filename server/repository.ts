import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg, { type PoolClient } from 'pg';
import { WORLD_ID, WORLD_VERSION, type Block } from '../shared/world.js';
import { meritBalance } from '../shared/merit.js';
import { DASH_COOLDOWN_MS } from '../shared/dash.js';
import { LEAVES_PER_PATCH, PAN_CAPACITY } from '../shared/banyan.js';
import type { PlaceRequest } from '../shared/protocol.js';
import { migrateTemplate } from './template-migration.js';

export type Identity={id:string;name:string};
export class GameError extends Error { constructor(public code:string) {super(code);} }
const hash=(token:string)=>createHash('sha256').update(token).digest('hex');
const recitationTotal='SELECT COALESCE(SUM(leaf_count),0)::int AS total FROM swept_leaves WHERE world_id=$1 AND player_id=$2';
export class Repository {
  pool:pg.Pool;
  private owner?:PoolClient;
  constructor(url:string) { this.pool=new pg.Pool({connectionString:url,max:8,connectionTimeoutMillis:5000,statement_timeout:5000}); }
  async init() {
    this.owner=await this.pool.connect();
    const lock=await this.owner.query('SELECT pg_try_advisory_lock(430031, 1) AS locked');
    if(!lock.rows[0].locked) { this.owner.release(); this.owner=undefined; throw new Error('Thế giới đã được một server khác quản lý.'); }
    await this.pool.query(await readFile(new URL('./migrations/001_initial.sql',import.meta.url),'utf8'));
    await this.pool.query(await readFile(new URL('./migrations/002_workshop.sql',import.meta.url),'utf8'));
    await this.pool.query(await readFile(new URL('./migrations/003_automatic.sql',import.meta.url),'utf8'));
    await this.pool.query(await readFile(new URL('./migrations/004_banyan.sql',import.meta.url),'utf8'));
    await this.pool.query(await readFile(new URL('./migrations/005_merit.sql',import.meta.url),'utf8'));
    await this.pool.query(await readFile(new URL('./migrations/006_publications.sql',import.meta.url),'utf8'));
    await this.pool.query(await readFile(new URL('./migrations/007_banyan_leaf_counts.sql',import.meta.url),'utf8'));
    await this.pool.query('INSERT INTO worlds(id,version) VALUES($1,$2) ON CONFLICT DO NOTHING',[WORLD_ID,WORLD_VERSION]);
    const {rows}=await this.pool.query('SELECT version FROM worlds WHERE id=$1',[WORLD_ID]);
    if(rows[0].version===1&&WORLD_VERSION===2)await migrateTemplate(this.owner);
    else if(rows[0].version!==WORLD_VERSION) throw new Error('Blueprint version mismatch: migration required.');
  }
  async close() { if(this.owner) { await this.owner.query('SELECT pg_advisory_unlock(430031,1)'); this.owner.release(); this.owner=undefined; } await this.pool.end(); }
  async transaction<T>(fn:(c:PoolClient)=>Promise<T>) {
    const c=await this.pool.connect();
    try { await c.query('BEGIN'); await c.query('SELECT id FROM worlds WHERE id=$1 FOR UPDATE',[WORLD_ID]); const result=await fn(c); await c.query('COMMIT'); return result; }
    catch(e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
  }
  async guest(name:string) {
    const token=randomBytes(32).toString('base64url'),id=randomUUID();
    await this.pool.query('INSERT INTO players(id,name,token_hash) VALUES($1,$2,$3)',[id,name,hash(token)]);
    return {id,name,token};
  }
  async authenticate(token:unknown):Promise<Identity|null> {
    if(typeof token!=='string'||!/^[\w-]{43}$/.test(token)) return null;
    const {rows}=await this.pool.query('SELECT id,name FROM players WHERE token_hash=$1',[hash(token)]);
    return rows[0]??null;
  }
  async score(id:string) {
    const {rows}=await this.pool.query('SELECT score FROM contributions WHERE world_id=$1 AND player_id=$2',[WORLD_ID,id]);
    return rows[0]?.score??0;
  }
  async recitations(id:string) {
    const {rows}=await this.pool.query<{total:number}>(recitationTotal,[WORLD_ID,id]);
    return rows[0].total;
  }
  async spentMerit(playerId:string) {
    const result=await this.pool.query('SELECT COUNT(*)::int AS spent FROM merit_spends WHERE world_id=$1 AND player_id=$2 AND NOT cancelled',[WORLD_ID,playerId]);
    return result.rows[0].spent as number;
  }
  async spendDash(playerId:string,requestId:string,canMove:()=>boolean) {
    return this.transaction(async c=>{
      const args=[WORLD_ID,playerId];
      const replay=await c.query('SELECT 1 FROM merit_spends WHERE world_id=$1 AND player_id=$2 AND request_id=$3',[...args,requestId]);
      if(replay.rowCount)throw new GameError('REPLAY');
      const {rows:[wallet]}=await c.query(`SELECT COUNT(*)::int AS spent,
        EXTRACT(epoch FROM clock_timestamp()-MAX(spent_at))*1000 AS elapsed,
        (${recitationTotal}) AS leaves,
        COALESCE((SELECT score FROM contributions WHERE world_id=$1 AND player_id=$2),0) AS score
        FROM merit_spends WHERE world_id=$1 AND player_id=$2 AND NOT cancelled`,args);
      if(wallet.elapsed!==null&&Number(wallet.elapsed)<DASH_COOLDOWN_MS)throw new GameError('COOLDOWN');
      if(!meritBalance(wallet.score,wallet.leaves,wallet.spent).available)throw new GameError('MERIT');
      await c.query('INSERT INTO merit_spends(world_id,player_id,request_id) VALUES($1,$2,$3)',[...args,requestId]);
      if(!canMove())throw new GameError('BLOCKED');
      return wallet.spent+1 as number;
    });
  }
  async cancelDash(playerId:string,requestId:string){
    return this.transaction(async c=>{
      await c.query('UPDATE merit_spends SET cancelled=true WHERE world_id=$1 AND player_id=$2 AND request_id=$3',[WORLD_ID,playerId,requestId]);
      const {rows}=await c.query('SELECT COUNT(*)::int AS spent FROM merit_spends WHERE world_id=$1 AND player_id=$2 AND NOT cancelled',[WORLD_ID,playerId]);
      return rows[0].spent as number;
    });
  }
  async depositLeaves(playerId:string,leaves:string[],counts?:number[]):Promise<{leafIds:string[];recitations:number;leafCount?:number}>{
    const quantities=counts??leaves.map(()=>1);
    if(quantities.length!==leaves.length || quantities.some(count=>!Number.isInteger(count)||count<1||count>LEAVES_PER_PATCH)
      || quantities.reduce((sum,count)=>sum+count,0)>PAN_CAPACITY)throw new GameError('INVALID');
    return this.transaction(async c=>{
      const inserted=await c.query<{leaf_id:string;leaf_count:number}>(`INSERT INTO swept_leaves(world_id,leaf_id,player_id,leaf_count)
        SELECT $1,leaf_id,$2,leaf_count FROM UNNEST($3::uuid[], $4::smallint[]) AS patches(leaf_id,leaf_count)
        ON CONFLICT(world_id,leaf_id) DO NOTHING RETURNING leaf_id,leaf_count`,[WORLD_ID,playerId,leaves,quantities]);
      const {rows}=await c.query<{total:number}>(recitationTotal,[WORLD_ID,playerId]);
      const receipt={leafIds:inserted.rows.map(row=>row.leaf_id),recitations:rows[0].total};
      return counts ? {...receipt,leafCount:inserted.rows.reduce((sum,row)=>sum+row.leaf_count,0)} : receipt;
    });
  }
  async load() {
    const {rows:blocks}=await this.pool.query<Block>('SELECT x,y,z,material FROM blocks WHERE world_id=$1',[WORLD_ID]);
    const {rows}=await this.pool.query('SELECT revision FROM worlds WHERE id=$1',[WORLD_ID]);
    return {blocks,revision:rows[0].revision as number};
  }
  async place(playerId:string,request:PlaceRequest,material:number,source:'manual'|'automatic'='manual') {
    return this.transaction(async c=>{
      const replay=await c.query('SELECT id FROM placements WHERE player_id=$1 AND request_id=$2 UNION ALL SELECT id FROM workshop_history WHERE player_id=$1 AND request_id=$2',[playerId,request.requestId]);
      if(replay.rowCount) throw new GameError('REPLAY');
      const placementId=randomUUID();
      await c.query('INSERT INTO placements(id,world_id,player_id,request_id,x,y,z,material,source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[placementId,WORLD_ID,playerId,request.requestId,request.x,request.y,request.z,material,source]);
      const insert=await c.query('INSERT INTO blocks(world_id,x,y,z,material,placement_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(world_id,x,y,z) DO NOTHING RETURNING x',[WORLD_ID,request.x,request.y,request.z,material,placementId]);
      if(!insert.rowCount) throw new GameError('OCCUPIED');
      const {rows}=await c.query('INSERT INTO contributions(world_id,player_id,score) VALUES($1,$2,1) ON CONFLICT(world_id,player_id) DO UPDATE SET score=contributions.score+1 RETURNING score',[WORLD_ID,playerId]);
      const revision=await c.query('UPDATE worlds SET revision=revision+1 WHERE id=$1 RETURNING revision',[WORLD_ID]);
      return {placementId,score:rows[0].score as number,revision:revision.rows[0].revision as number};
    });
  }
  async undo(id:string,reason:string) {
    return this.transaction(async c=>{
      const {rows}=await c.query('SELECT * FROM placements WHERE id=$1 AND world_id=$2 FOR UPDATE',[id,WORLD_ID]);
      const p=rows[0]; if(!p) throw new GameError('NOT_FOUND'); if(p.undone_at) throw new GameError('ALREADY_UNDONE');
      const removed=await c.query('DELETE FROM blocks WHERE placement_id=$1 RETURNING x',[id]);
      if(!removed.rowCount) throw new GameError('NOT_FOUND');
      await c.query('UPDATE placements SET undone_at=now() WHERE id=$1',[id]);
      const score=await c.query('UPDATE contributions SET score=score-1 WHERE world_id=$1 AND player_id=$2 RETURNING score',[WORLD_ID,p.player_id]);
      await c.query('INSERT INTO admin_actions(placement_id,actor,reason) VALUES($1,$2,$3)',[id,'admin-token',reason]);
      const rev=await c.query('UPDATE worlds SET revision=revision+1 WHERE id=$1 RETURNING revision',[WORLD_ID]);
      return {block:{x:p.x,y:p.y,z:p.z,material:p.material} as Block,playerId:p.player_id as string,score:score.rows[0].score as number,revision:rev.rows[0].revision as number,placementId:id};
    });
  }
  async history(before?:string) {
    const {rows}=await this.pool.query(`SELECT p.id,p.player_id,pl.name,p.x,p.y,p.z,p.material,p.source,p.created_at,p.undone_at,
      (SELECT reason FROM admin_actions a WHERE a.placement_id=p.id ORDER BY a.id DESC LIMIT 1) AS undo_reason
      FROM placements p JOIN players pl ON pl.id=p.player_id WHERE p.world_id=$1 AND ($2::timestamptz IS NULL OR p.created_at<$2)
      ORDER BY p.created_at DESC LIMIT 100`,[WORLD_ID,before??null]);
    return rows;
  }
}
