import { randomUUID } from 'node:crypto';
import { WORLD_ID } from '../shared/world.js';
import { WORKSHOP, pieceCells, type Piece, type PieceRequest, type PieceEvent } from '../shared/workshop.js';
import { GameError, type Repository } from './repository.js';

const columns='id,player_id AS "playerId",piece,rotation,x,y,z';
export class WorkshopRepository {
  constructor(private repo:Repository){}
  async load(){return (await this.repo.pool.query<Piece>(`SELECT ${columns} FROM workshop_history WHERE world_id=$1 AND undone_at IS NULL`,[WORLD_ID])).rows;}
  async place(playerId:string,request:PieceRequest):Promise<PieceEvent>{
    return this.repo.transaction(async c=>{
      const seen=await c.query('SELECT id FROM placements WHERE player_id=$1 AND request_id=$2 UNION ALL SELECT id FROM workshop_history WHERE player_id=$1 AND request_id=$2',[playerId,request.requestId]);
      if(seen.rowCount)throw new GameError('REPLAY');
      const count=await c.query('SELECT count(*)::int AS n FROM workshop_history WHERE world_id=$1 AND undone_at IS NULL',[WORLD_ID]);
      if(count.rows[0].n>=WORKSHOP.limit)throw new GameError('LIMIT');
      const piece:Piece={id:randomUUID(),playerId,piece:request.piece,rotation:request.rotation,x:request.x,y:request.y,z:request.z};
      await c.query('INSERT INTO workshop_history(id,world_id,player_id,request_id,piece,rotation,x,y,z) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[piece.id,WORLD_ID,playerId,request.requestId,piece.piece,piece.rotation,piece.x,piece.y,piece.z]);
      const cells=pieceCells(piece);
      const inserted=await c.query('INSERT INTO workshop_cells(world_id,x,y,z,piece_id) SELECT $1,x,y,z,$2 FROM unnest($3::int[],$4::int[],$5::int[]) AS cell(x,y,z) ON CONFLICT DO NOTHING RETURNING x',[WORLD_ID,piece.id,cells.map(c=>c.x),cells.map(c=>c.y),cells.map(c=>c.z)]);
      if(inserted.rowCount!==cells.length)throw new GameError('OCCUPIED');
      const score=await c.query('INSERT INTO contributions(world_id,player_id,score) VALUES($1,$2,1) ON CONFLICT(world_id,player_id) DO UPDATE SET score=contributions.score+1 RETURNING score',[WORLD_ID,playerId]);
      const rev=await c.query('UPDATE worlds SET revision=revision+1 WHERE id=$1 RETURNING revision',[WORLD_ID]);
      return {piece,playerId,score:score.rows[0].score,revision:rev.rows[0].revision};
    });
  }
  async undo(id:string,actor:string,reason:string,owner?:string):Promise<PieceEvent>{
    return this.repo.transaction(async c=>{
      const {rows}=await c.query<Piece&{undone_at:Date|null}>(`SELECT ${columns},undone_at FROM workshop_history WHERE id=$1 AND world_id=$2 FOR UPDATE`,[id,WORLD_ID]);
      const p=rows[0];if(!p)throw new GameError('NOT_FOUND');if(owner&&p.playerId!==owner)throw new GameError('FORBIDDEN');if(p.undone_at)throw new GameError('ALREADY_UNDONE');
      const piece:Piece={id:p.id,playerId:p.playerId,piece:p.piece,rotation:p.rotation,x:p.x,y:p.y,z:p.z};
      await c.query('DELETE FROM workshop_cells WHERE piece_id=$1',[id]);
      await c.query('UPDATE workshop_history SET undone_at=now(),undo_actor=$2,undo_reason=$3 WHERE id=$1',[id,actor,reason]);
      const score=await c.query('UPDATE contributions SET score=score-1 WHERE world_id=$1 AND player_id=$2 RETURNING score',[WORLD_ID,p.playerId]);
      const rev=await c.query('UPDATE worlds SET revision=revision+1 WHERE id=$1 RETURNING revision',[WORLD_ID]);
      return {piece,playerId:p.playerId,score:score.rows[0].score,revision:rev.rows[0].revision};
    });
  }
  async history(before?:string){return (await this.repo.pool.query(`SELECT h.id,h.player_id,p.name,h.piece,h.rotation,h.x,h.y,h.z,h.created_at,h.undone_at,h.undo_actor,h.undo_reason FROM workshop_history h JOIN players p ON p.id=h.player_id WHERE h.world_id=$1 AND ($2::timestamptz IS NULL OR h.created_at<$2) ORDER BY h.created_at DESC LIMIT 100`,[WORLD_ID,before??null])).rows;}
}
