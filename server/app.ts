import express from 'express';
import rateLimit from 'express-rate-limit';
import { createServer } from 'node:http';
import { timingSafeEqual, createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { Server, matchMaker } from '@colyseus/core';
import { Encoder } from '@colyseus/schema';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { Repository, GameError } from './repository.js';
import { WorldService, uuid } from './world-service.js';
import { templeRoom } from './room.js';

export async function startServer(options:{databaseUrl:string;port:number;host?:string;adminToken?:string}) {
  const repo=new Repository(options.databaseUrl);await repo.init();
  const service=new WorldService(repo); await service.init();
  const app=express();app.disable('x-powered-by');
  app.use(express.json({limit:'2kb'}));
  app.use((_req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');next();});
  app.use('/api',rateLimit({windowMs:60_000,limit:180,standardHeaders:'draft-7',legacyHeaders:false}));
  app.use('/api',(_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
  let roomId='',visitorRoomId='';
  app.get('/api/health',async(_req,res)=>{try{await repo.pool.query('SELECT 1');res.json({ok:true,application:'phat-quoc-3d',database:'postgresql'});}catch{res.status(503).json({ok:false});}});
  app.get('/api/world',(_req,res)=>res.json({roomId,visitorRoomId,name:'Chùa An Lạc',capacity:16}));
  app.get('/api/publications',(_req,res)=>res.json([...service.publications.releases.values()]));
  app.post('/api/session',rateLimit({windowMs:15*60_000,limit:30}),async(req,res)=>{
    try {
      if(req.body.token) {
        const p=await repo.authenticate(req.body.token);if(!p){res.status(401).json({error:'Danh tính đã hết hiệu lực.'});return;}
        res.json({...p,token:req.body.token});return;
      }
      const raw=typeof req.body.name==='string'?req.body.name:'';
      const name=raw.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,24)||'Khách thiện tâm';
      res.json(await repo.guest(name));
    } catch {res.status(503).json({error:'Chưa kết nối được cơ sở dữ liệu.'});}
  });
  app.use('/api/admin',(req,res,next)=>{
    const supplied=req.headers.authorization?.replace(/^Bearer /,'')??'';
    const digest=(s:string)=>createHash('sha256').update(s).digest();
    if(!options.adminToken||!timingSafeEqual(digest(supplied),digest(options.adminToken))) {res.status(403).json({error:'FORBIDDEN'});return;}
    next();
  });
  app.get('/api/admin/projects',(_req,res)=>res.json(service.publications.list(service.voxels)));
  app.post('/api/admin/projects/approve',async(req,res)=>{
    const id=req.body?.project;
    if(typeof id!=='string'||Object.keys(req.body).length!==1){res.status(400).json({error:'INVALID'});return;}
    try{
      const release=await service.approveProject(req.body.project);
      res.json({project:release.project,publishedAt:release.publishedAt,blocks:release.blocks.length});
    }catch(e){res.status(e instanceof GameError?e.code==='UNKNOWN_PROJECT'?404:409:503).json({error:e instanceof GameError?e.code:'DATABASE'});}
  });
  app.get('/api/admin/history',async(req,res)=>{
    try {
      const before=typeof req.query.before==='string'?req.query.before:undefined;
      if(before&&!Number.isFinite(Date.parse(before))) {res.status(400).json({error:'INVALID'});return;}
      res.json({placements:await repo.history(before)});
    }catch{res.status(503).json({error:'DATABASE'});}
  });
  app.post('/api/admin/undo',async(req,res)=>{
    if(!uuid(req.body.placementId)||typeof req.body.reason!=='string'||req.body.reason.trim().length<3||req.body.reason.length>300) {res.status(400).json({error:'INVALID'});return;}
    try {res.json(await service.undo(req.body.placementId,req.body.reason.trim()));}
    catch(e){res.status(e instanceof GameError?409:503).json({error:e instanceof GameError?e.code:'DATABASE'});}
  });
  app.get('/api/admin/workshop/history',async(req,res)=>{
    const before=typeof req.query.before==='string'?req.query.before:undefined;
    if(before&&!Number.isFinite(Date.parse(before))){res.status(400).json({error:'INVALID'});return;}
    try{res.json({placements:await service.workshopRepo.history(before)});}catch{res.status(503).json({error:'DATABASE'});}
  });
  app.post('/api/admin/workshop/undo',async(req,res)=>{
    if(!uuid(req.body.placementId)||typeof req.body.reason!=='string'||req.body.reason.trim().length<3||req.body.reason.length>300){res.status(400).json({error:'INVALID'});return;}
    try{res.json(await service.undoPiece(req.body.placementId,req.body.reason.trim()));}catch(e){res.status(e instanceof GameError?409:503).json({error:e instanceof GameError?e.code:'DATABASE'});}
  });
  app.use(express.static(resolve('dist/client')));
  const http=createServer(app);
  // A full visitor snapshot includes the courtyard and up to sixteen occupied dustpans.
  Encoder.BUFFER_SIZE=Math.max(Encoder.BUFFER_SIZE,192*1024);
  const game=new Server({transport:new WebSocketTransport({server:http,maxPayload:4096}),gracefullyShutdown:false,greet:false});
  game.define('temple',templeRoom(service));
  game.define('temple-visit',templeRoom(service,'visit'));
  await game.listen(options.port,options.host??'127.0.0.1');
  const [buildRoom,visitRoom]=await Promise.all([matchMaker.createRoom('temple',{}),matchMaker.createRoom('temple-visit',{})]);
  roomId=buildRoom.roomId;visitorRoomId=visitRoom.roomId;
  let closed=false;
  return {app,game,repo,service,roomId,visitorRoomId,async close(){if(closed)return;closed=true;await game.gracefullyShutdown(false);await service.drain();await repo.close();}};
}
