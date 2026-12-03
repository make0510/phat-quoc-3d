import { Room, ServerError, type Client } from '@colyseus/core';
import { Schema, MapSchema, defineTypes } from '@colyseus/schema';
import { key, SPAWN, type Vec3 } from '../shared/world.js';
import { visitorWorld, type GameArea } from '../shared/areas.js';
import { CAMPUS_ARRIVAL, MEDITATION_ARRIVAL } from '../shared/campus.js';
import { INSTRUMENTS, nearbyTempleInstrument } from '../shared/temple-interior.js';
import { validDriveInput } from '../shared/vehicles.js';
import { Playground, PlayRideState } from './play-rides.js';
import { VehicleFleet, VehicleState } from './vehicles.js';
import type { Publication } from '../shared/publication.js';
import { PROJECTS, projectArrival } from '../shared/architecture.js';
import { collides, idleInput, resetClimb, stepBody, validInput, TICK, type Input } from '../shared/physics.js';
import { PRACTICE_INTERVAL_MS, SANCTUARY_ARRIVAL, isStation, type Station, type BuildEvent, type UndoEvent, type Snapshot, type RingEvent, type PracticeEvent } from '../shared/protocol.js';
import {isOutfit,readOutfit,type OutfitId} from '../shared/outfits.js';
import { isToolId, readTool, type ToolId } from '../shared/tools.js';
import { GameError, type Identity } from './repository.js';
import type { WorldService } from './world-service.js';
import { WorkshopWorld, WORKSHOP_SPAWN, type PieceEvent } from '../shared/workshop.js';
import { AutoBuilder } from './auto-builder.js';
import { validAutoRequest } from '../shared/auto-build.js';
import { safeArrival } from './arrival.js';
import { DashBurst, DASH_COOLDOWN_MS, validDashRequest, type DashReply } from '../shared/dash.js';
import { BANYAN_ARRIVAL, groveBlocksWalker, isGroveAction } from '../shared/banyan.js';
import { BanyanYard, LeafState } from './banyan.js';

export class PlayerState extends Schema {
  hasScoreEvent=false;hasSpendEvent=false;
  outfit:OutfitId='indigo';
  playerId=''; name=''; tool:ToolId='hammer'; vehicleId='';playRideId=''; x=SPAWN.x;y=SPAWN.y;z=SPAWN.z; yaw=0;pitch=0;score=0;seq=0;vy=0;grounded=false;building=false;
  climbing=false;broom=false;meritSpent=0;recitations=0;
}
defineTypes(PlayerState,{playerId:'string',name:'string',x:'number',y:'number',z:'number',yaw:'number',pitch:'number',score:'number',seq:'number',vy:'number',grounded:'boolean',building:'boolean',tool:'string',vehicleId:'string',playRideId:'string',broom:'boolean',recitations:'uint32',meritSpent:'uint32',outfit:'string',climbing:'boolean'});
export class TempleState extends Schema { players=new MapSchema<PlayerState>();vehicles=new MapSchema<VehicleState>();playRides=new MapSchema<PlayRideState>();leaves=new MapSchema<LeafState>();tick=0; }
defineTypes(TempleState,{players:{map:PlayerState},tick:'uint32',vehicles:{map:VehicleState},playRides:{map:PlayRideState},leaves:{map:LeafState}});

function arrival(station:Station){
  if(station==='banyan-grove')return BANYAN_ARRIVAL;
  if(station==='sanctuary')return SANCTUARY_ARRIVAL;
  if(station==='parking')return CAMPUS_ARRIVAL;
  if(station==='meditation-garden')return MEDITATION_ARRIVAL;
  if(station==='workshop')return {...WORKSHOP_SPAWN,yaw:0,pitch:-.4};
  if(station==='temple')return {...SPAWN,yaw:0,pitch:-.12};
  return projectArrival(station);
}

export function templeRoom(service:WorldService,area:GameArea='build') {
  let created=false;
  const visiting=area==='visit';
  const voxels=visiting?visitorWorld(service.world,service.publications.releases.values()):service.voxels;
  const workshop=visiting?new WorkshopWorld():service.workshop;
  return class TempleRoom extends Room<TempleState> {
    private inputs=new Map<string,{input:Input;time:number;lastPacket:number}>();
    private inFlight=new Set<string>();
    private dashes = new Map<string, DashBurst>();
    private pendingDash=new Map<string,Promise<void>>();
    private spent=(id:string,total:number)=>{
      for(const p of this.state.players.values())if(p.playerId===id){p.meritSpent=total;p.hasSpendEvent=true;}
    };
    private dashReadyAt = new Map<string, number>();
    private walkerObstacle = (p: Vec3) =>
      workshop.collides(p) || this.fleet.blocksWalker(p) || (visiting && groveBlocksWalker(p));
    private packets=new Map<string,{at:number;count:number}>();
    private lastTravel=new Map<string,number>();
    private lastRing=new Map<string,number>();
    private lastPractice=new Map<string,number>();
    private auto!:AutoBuilder;
    private fleet!:VehicleFleet;
    private playground!:Playground;
    private grove?:BanyanYard;
    private recited=(id:string,total:number)=>{
      for(const p of this.state.players.values())if(p.playerId===id)p.recitations=Math.max(total,p.recitations);
    };
    private boardedAt=new Map<string,number>();
    private closedStation(station?:Station){
      const project=visiting&&PROJECTS.find(p=>p.id===station);
      return project&&!service.publications.open(project.id);
    }
    private published=(entry:Publication)=>{
      if(visiting){
        for(const b of entry.blocks)voxels.set(key(b.x,b.y,b.z),b.material);
        for(const peer of this.clients){
          const p=this.state.players.get(peer.sessionId);
          if(!p||p.vehicleId||p.playRideId||!collides(p,voxels))continue;
          const dest=this.landing(entry.project)??this.landing('temple');
          if(dest){resetClimb(p);Object.assign(p,dest,{vy:0,grounded:false});peer.send('travelled',dest);}
        }
      }
      this.broadcast('project-published',entry);
    };
    private landing(station?:Station){
      const origin=station?arrival(station):visiting?CAMPUS_ARRIVAL:{...SPAWN,yaw:0,pitch:0};
      return safeArrival(origin,voxels,service.world.shapes,this.walkerObstacle);
    }
    private autoStatus=()=>{for(const client of this.clients)client.send('auto-status',this.auto.state(client.sessionId));};
    private allow(client:Client) {
      const now=Date.now();let bucket=this.packets.get(client.sessionId);
      if(!bucket||now-bucket.at>=1000){bucket={at:now,count:0};this.packets.set(client.sessionId,bucket);}
      if(++bucket.count>90){void client.leave(4008,'Rate limit');return false;}return true;
    }
    private allowBuild(client:Client){
      if(!this.allow(client))return false;
      if(visiting){client.send('rejected',{code:'VISIT_ONLY'});return false;}
      return true;
    }
    private constructionEvent(type:string,event:BuildEvent|UndoEvent|PieceEvent){
      for(const p of this.state.players.values())if(p.playerId===event.playerId){p.score=event.score;p.hasScoreEvent=true;}
      if(!visiting)this.broadcast(type,event);
    }
    private built=(event:BuildEvent)=>this.constructionEvent('built',event);
    private undone=(event:UndoEvent)=>this.constructionEvent('undone',event);
    private pieceBuilt=(event:PieceEvent)=>this.constructionEvent('piece-built',event);
    private pieceRemoved=(event:PieceEvent)=>this.constructionEvent('piece-removed',event);
    onCreate() {
      if(created) throw new ServerError(403,'Chỉ có một thế giới chung. Hãy tham gia qua /api/world.');
      created=true; this.maxClients=16; this.autoDispose=false;
      this.setState(new TempleState()); this.setPatchRate(1000*TICK);
      this.fleet=new VehicleFleet(this.state.vehicles,this.state.players,voxels,p=>workshop.collides(p)||(visiting&&groveBlocksWalker(p)));
      this.auto=new AutoBuilder(service,()=>new Map(this.state.players),this.autoStatus);
      service.on('leaf-recitation',this.recited);service.on('merit-spent',this.spent);
      if(visiting)this.grove=new BanyanYard(this.state.leaves,this.state.players,
        (id,ids,counts)=>service.repo.depositLeaves(id,ids,counts),event=>this.broadcast('grove-work',event),
        (id,total)=>{service.emit('leaf-recitation',id,total);});
      this.onMessage('grove-action',async(client,action:unknown)=>{
        if(!this.allow(client))return;
        if(!isGroveAction(action)){client.send('rejected',{code:'INVALID'});return;}
        if(!this.grove){client.send('rejected',{code:'GROVE_VISIT'});return;}
        const error=await this.grove.action(client.sessionId,action);
        if(error)client.send('rejected',{code:error});
      });
      this.playground=new Playground(this.state.playRides,this.state.players,voxels,
        p=>workshop.collides(p)||this.fleet.blocksWalker(p),(session,p)=>{
          resetClimb(p);this.clients.find(client=>client.sessionId===session)?.send('travelled',{x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch});
        });
      this.onMessage('play-board',(client,raw)=>{
        if(!this.allow(client))return;
        if(!raw||Object.keys(raw).length!==1||typeof raw.id!=='string'){client.send('rejected',{code:'INVALID'});return;}
        const session=client.sessionId,p=this.state.players.get(session),entry=this.inputs.get(session),now=Date.now();
        if(!p||!entry)return;
        if(this.inFlight.has(session)){client.send('rejected',{code:'BUSY'});return;}
        if(now-(this.boardedAt.get(session)??-Infinity)<400){client.send('rejected',{code:'RATE_LIMIT'});return;}
        const error=this.playground.board(session,raw.id);
        if(error){client.send('rejected',{code:error});return;}
        this.boardedAt.set(session,now);entry.input={...idleInput(),seq:entry.input.seq};entry.time=0;
        if(this.auto.state(session).active)void this.auto.configure(session,{id:p.playerId,name:p.name},{action:'cancel',project:this.auto.state(session).project});
      });
      this.onMessage('play-exit',(client,raw)=>{
        if(!this.allow(client))return;
        if(raw!=null){client.send('rejected',{code:'INVALID'});return;}
        const error=this.playground.exit(client.sessionId);
        if(error)client.send('rejected',{code:error});
      });
      this.onMessage('vehicle-board',(client,raw)=>{
        if(!this.allow(client))return;
        if(!raw||Object.keys(raw).length!==1||typeof raw.id!=='string'){client.send('rejected',{code:'INVALID'});return;}
        const id=client.sessionId,p=this.state.players.get(id),entry=this.inputs.get(id),now=Date.now();
        if(!p||!entry)return;
        if(this.inFlight.has(id)){client.send('rejected',{code:'BUSY'});return;}
        if(now-(this.boardedAt.get(id)??-Infinity)<400){client.send('rejected',{code:'RATE_LIMIT'});return;}
        if(p.playRideId){client.send('rejected',{code:'RIDING'});return;}
        const error=this.fleet.board(id,raw.id);
        if(error){client.send('rejected',{code:error});return;}
        resetClimb(p);this.boardedAt.set(id,now);
        if(this.auto.state(id).active)void this.auto.configure(id,{id:p.playerId,name:p.name},{action:'cancel',project:this.auto.state(id).project});
        entry.input={...idleInput(),seq:entry.input.seq};entry.time=0;
        client.send('travelled',{x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch});
      });
      this.onMessage('dash',async(client,raw:unknown)=>{
        if(!this.allow(client))return;
        if(!validDashRequest(raw)){client.send('rejected',{code:'INVALID'});return;}
        const session=client.sessionId,p=this.state.players.get(session);
        if(!p)return;
        const reply=(event:DashReply)=>client.send('dash-result',event);
        const now=Date.now(),retryMs=(this.dashReadyAt.get(p.playerId)??0)-now;
        if(retryMs>0){reply({ok:false,reason:'cooldown',retryMs});return;}
        if(p.vehicleId||p.playRideId||this.inFlight.has(session)||this.auto.state(session).active){reply({ok:false,reason:'busy'});return;}
        if(!p.grounded){reply({ok:false,reason:'ground'});return;}
        const burst=new DashBurst(raw.yaw);
        if(!burst.canStart(p,voxels,this.walkerObstacle)){reply({ok:false,reason:'blocked'});return;}
        let done!:()=>void;
        this.pendingDash.set(session,new Promise<void>(resolve=>{done=resolve;}));
        this.inFlight.add(session);
        const canMove=()=>this.state.players.get(session)===p&&!p.vehicleId&&!p.playRideId&&
          !this.auto.state(session).active&&burst.canStart(p,voxels,this.walkerObstacle);
        try{
          const spent=await service.repo.spendDash(p.playerId,raw.requestId,canMove);
          if(!canMove()){
            const restored=await service.repo.cancelDash(p.playerId,raw.requestId);
            service.emit('merit-spent',p.playerId,restored);
            if(this.state.players.has(session))reply({ok:false,reason:'blocked'});
            return;
          }
          resetClimb(p);
          const origin={x:p.x,y:p.y,z:p.z,vy:p.vy,grounded:p.grounded};
          burst.advance(p,voxels,this.walkerObstacle);
          this.dashes.set(session,burst);
          this.dashReadyAt.set(p.playerId,Date.now()+DASH_COOLDOWN_MS);
          service.emit('merit-spent',p.playerId,spent);
          reply({ok:true,yaw:raw.yaw,origin});
        }catch(e){
          if(!(e instanceof GameError))console.error('Dash transaction failed',e);
          const code=e instanceof GameError?e.code:'';
          if(this.state.players.has(session))reply({ok:false,reason:code==='MERIT'?'merit':code==='REPLAY'?'replay':
            code==='COOLDOWN'?'cooldown':code==='BLOCKED'?'blocked':'storage'});
        }finally{this.pendingDash.delete(session);this.inFlight.delete(session);done();}
      });
      this.onMessage('vehicle-horn',(client,raw)=>{
        if(!this.allow(client)||raw!=null)return;
        const session=client.sessionId,p=this.state.players.get(session);
        const vehicle=p?.vehicleId?this.state.vehicles.get(p.vehicleId):undefined;
        const now=Date.now();
        if(!vehicle||vehicle.rider!==session||now-(this.lastRing.get(session)??-Infinity)<1000)return;
        this.lastRing.set(session,now);
        for(const peer of this.clients){
          const ear=this.state.players.get(peer.sessionId);
          if(ear&&Math.hypot(ear.x-vehicle.x,ear.z-vehicle.z)<24)peer.send('vehicle-horn',{x:vehicle.x,z:vehicle.z,bicycle:vehicle.kind==='bicycle'});
        }
      });
      this.onMessage('vehicle-drive',(client,raw)=>{
        if(!this.allow(client))return;
        if(!validDriveInput(raw)){client.send('rejected',{code:'INVALID'});return;}
        this.fleet.drive(client.sessionId,raw,Date.now());
      });
      this.onMessage('vehicle-exit',(client,raw)=>{
        if(!this.allow(client))return;
        if(raw!=null){client.send('rejected',{code:'INVALID'});return;}
        const p=this.state.players.get(client.sessionId);if(!p)return;
        const error=this.fleet.exit(client.sessionId);
        if(error){client.send('rejected',{code:error});return;}
        client.send('travelled',{x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch});
      });
      this.onMessage('outfit',(client,value:unknown)=>{
        if(!this.allow(client))return;
        if(!isOutfit(value)){client.send('rejected',{code:'INVALID'});return;}
        const player=this.state.players.get(client.sessionId);if(player)player.outfit=value;
      });
      this.onMessage('tool',(client,tool:unknown)=>{
        if(!this.allow(client))return;
        if(!isToolId(tool)){client.send('rejected',{code:'INVALID'});return;}
        const player=this.state.players.get(client.sessionId);
        if(player)player.tool=tool;
      });
      this.onMessage('ring',(client,raw:unknown)=>{
        if(!this.allow(client))return;
        if(raw!=null){client.send('rejected',{code:'INVALID'});return;}
        const session=client.sessionId,p=this.state.players.get(session),now=Date.now();
        if(!p||p.vehicleId||p.playRideId||this.auto.state(session).active)return;
        const instrument=nearbyTempleInstrument(p);
        if(!instrument||now-(this.lastRing.get(session)??-Infinity)<(instrument==='bell'?1200:380))return;
        this.lastRing.set(session,now);
        const event:RingEvent={actorSession:session,instrument,...INSTRUMENTS[instrument]};
        for(const peer of this.clients){
          const ear=this.state.players.get(peer.sessionId);
          if(ear&&Math.hypot(ear.x-event.x,ear.y-event.y,ear.z-event.z)<=24)peer.send('temple-ring',event);
        }
      });
      this.onMessage('practice',(client,raw:unknown)=>{
        if(!this.allowBuild(client))return;
        if(raw!=null){client.send('rejected',{code:'INVALID'});return;}
        const actor=this.state.players.get(client.sessionId),now=Date.now();
        if(!actor || actor.vehicleId || actor.playRideId || now-(this.lastPractice.get(client.sessionId)??-Infinity)<PRACTICE_INTERVAL_MS)return;
        this.lastPractice.set(client.sessionId,now);
        const event:PracticeEvent={actorSession:client.sessionId,tool:actor.tool};
        for(const peer of this.clients){
          if(peer===client)continue;
          const listener=this.state.players.get(peer.sessionId);
          if(listener&&Math.hypot(actor.x-listener.x,actor.y-listener.y,actor.z-listener.z)<=18)peer.send('practice',event);
        }
      });
      this.onMessage('auto-build',(client,raw)=>{
        if(!this.allowBuild(client))return;
        if(!validAutoRequest(raw)){client.send('rejected',{code:'INVALID'});return;}
        const p=this.state.players.get(client.sessionId);if(!p)return;
        if((p.vehicleId||p.playRideId)&&raw.action==='place'){client.send('rejected',{code:'RIDING'});return;}
        void this.auto.configure(client.sessionId,{id:p.playerId,name:p.name},raw);
      });
      service.on('published',this.published);
      service.on('built',this.built);service.on('undone',this.undone);
      service.on('piece-built',this.pieceBuilt);service.on('piece-removed',this.pieceRemoved);
      for(const type of ['piece-place','piece-remove'] as const)this.onMessage(type,(client,raw)=>{
        if(!this.allowBuild(client))return;if(this.inFlight.has(client.sessionId)){client.send('rejected',{code:'BUSY'});return;}
        const p=this.state.players.get(client.sessionId);if(!p)return;
        if(p.vehicleId||p.playRideId){client.send('rejected',{code:'RIDING'});return;}
        this.inFlight.add(client.sessionId);
        const identity={id:p.playerId,name:p.name,sessionId:client.sessionId,tool:p.tool},position=()=>this.state.players.get(client.sessionId);
        void (type==='piece-place'?service.placePiece(identity,raw,position,()=>Array.from(this.state.players.values())):service.removePiece(identity,raw,position))
          .catch(e=>{if(!(e instanceof GameError))console.error('Workshop database failure',e.message);client.send('rejected',{code:e instanceof GameError?e.code:'DATABASE'});})
          .finally(()=>this.inFlight.delete(client.sessionId));
      });
      this.onMessage('travel',(client,raw)=>{
        if(this.pendingDash.has(client.sessionId)){client.send('rejected',{code:'BUSY'});return;}
        if(!this.allow(client))return;
        if(!raw||Object.keys(raw).length!==1||!isStation(raw.station)){client.send('rejected',{code:'INVALID'});return;}
        if(this.closedStation(raw.station)){client.send('rejected',{code:'NOT_PUBLIC'});return;}
        if(raw.station==='banyan-grove'&&!visiting){client.send('rejected',{code:'GROVE_VISIT'});return;}
        const now=Date.now();if(now-(this.lastTravel.get(client.sessionId)??0)<2000){client.send('rejected',{code:'RATE_LIMIT'});return;}
        const p=this.state.players.get(client.sessionId),entry=this.inputs.get(client.sessionId);if(!p||!entry)return;
        this.lastTravel.set(client.sessionId,now);
        const dest=this.landing(raw.station);
        if(!dest){client.send('rejected',{code:'ARRIVAL_BLOCKED'});return;}
        if(this.auto.state(client.sessionId).active)void this.auto.configure(client.sessionId,{id:p.playerId,name:p.name},{action:'cancel',project:this.auto.state(client.sessionId).project});
        this.grove?.release(client.sessionId);this.fleet.release(client.sessionId);this.playground.release(client.sessionId);
        this.dashes.delete(client.sessionId);
        resetClimb(p);Object.assign(p,dest,{vy:0,grounded:false});
        entry.input={...idleInput(),seq:entry.input.seq};entry.time=0;client.send('travelled',{...dest,yaw:p.yaw,pitch:p.pitch});
      });
      this.onMessage('input',(client,raw)=>{
        if(!this.allow(client))return;
        const actor=this.state.players.get(client.sessionId);if(actor?.vehicleId||actor?.playRideId)return;
        const entry=this.inputs.get(client.sessionId); if(!entry||!validInput(raw)||raw.seq<=entry.input.seq) return;
        const now=Date.now(); if(now-entry.lastPacket<15) return;
        if(raw.forward||raw.strafe||raw.jump){const p=this.state.players.get(client.sessionId);if(p&&this.auto.state(client.sessionId).active)void this.auto.configure(client.sessionId,{id:p.playerId,name:p.name},{action:'cancel',project:this.auto.state(client.sessionId).project});}
        entry.input=raw;entry.time=now;entry.lastPacket=now;
      });
      this.onMessage('ready',(client)=>{if(this.allow(client))void this.snapshot(client);});
      this.onMessage('place',(client,raw)=>{
        if(!this.allowBuild(client))return;
        if(this.inFlight.has(client.sessionId)) {client.send('rejected',{code:'BUSY'});return;}
        const p=this.state.players.get(client.sessionId); if(!p) return;
        if(p.vehicleId||p.playRideId){client.send('rejected',{code:'RIDING'});return;}
        this.inFlight.add(client.sessionId);
        void service.place({id:p.playerId,name:p.name,sessionId:client.sessionId,tool:p.tool},raw,()=>this.state.players.get(client.sessionId),()=>Array.from(this.state.players.values()))
          .catch(e=>{if(!(e instanceof GameError)) console.error('Placement database failure',e.message); client.send('rejected',{code:e instanceof GameError?e.code:'DATABASE',requestId:raw?.requestId});})
          .finally(()=>this.inFlight.delete(client.sessionId));
      });
      this.onMessage('ping',(client)=>{if(this.allow(client))client.send('pong',{});});
      this.onMessage('*',(client)=>{this.allow(client);});
      const stopped=idleInput();
      this.setSimulationInterval(()=>{
        this.state.tick++;
        const now=Date.now();
        this.fleet.tick(now);this.playground.tick();
        if(this.state.players.size)this.grove?.tick(now);
        for(const [session,p] of this.state.players) {
          if(this.pendingDash.has(session))continue;
          const entry=this.inputs.get(session);
          if(!entry||p.vehicleId||p.playRideId){this.dashes.delete(session);continue;}
          const assisted=visiting?undefined:this.auto.input(session,now);
          const input=assisted??(now-entry.time<300?entry.input:undefined);
          const burst=this.dashes.get(session);
          if(burst&&!burst.advance(p,voxels,this.walkerObstacle))this.dashes.delete(session);
          stepBody(p,burst?stopped:input??stopped,voxels,TICK,this.walkerObstacle,!assisted&&!burst);
          if(input){p.yaw=input.yaw;p.pitch=input.pitch;}
          p.seq=entry.input.seq;
          if(p.y<-5){
            const point=this.landing()??this.landing(visiting?'temple':'parking');
            if(point){resetClimb(p);Object.assign(p,point,{vy:0,grounded:false});}
          }
        }
        if(this.state.tick%90===0)for(const [player,readyAt] of this.dashReadyAt)if(readyAt<=now)this.dashReadyAt.delete(player);
      },1000*TICK);
    }
    async onAuth(_client:Client,options:{token?:unknown;station?:unknown}) {
      const customPosition=options&&['x','y','z'].some(axis=>Object.hasOwn(options,axis));
      if(this.closedStation(isStation(options?.station)?options.station:undefined))throw new ServerError(403,'Công trình chưa được duyệt.');
      const unknownStation=options?.station!==undefined&&!isStation(options.station);
      if(customPosition||unknownStation)throw new ServerError(400,'Địa điểm không hợp lệ.');
      if(options?.station==='banyan-grove'&&!visiting)throw new ServerError(400,'Sân đa nằm trong khu Tham Quan.');
      const identity=await service.repo.authenticate(options?.token);
      if(!identity) throw new ServerError(401,'Danh tính không hợp lệ.'); return identity;
    }
    async onJoin(client:Client,options:{station?:Station;tool?:unknown;outfit?:unknown},auth:Identity) {
      const p=new PlayerState();p.playerId=auth.id;p.name=auth.name;p.tool=readTool(options?.tool);p.outfit=readOutfit(options?.outfit);
      const dest=this.landing(options?.station);
      if(!dest)throw new ServerError(409,'Lối vào đang bị chắn. Hãy chọn một địa điểm khác.');
      Object.assign(p,dest);
      this.state.players.set(client.sessionId,p);this.inputs.set(client.sessionId,{input:idleInput(),time:0,lastPacket:0});
      // Register before reading the durable count: a second session can deposit during the query.
      try{
        const [score,total,spent]=await Promise.all([service.repo.score(auth.id),service.repo.recitations(auth.id),service.repo.spentMerit(auth.id)]);
        if(!p.hasScoreEvent)p.score=score;
        if(!p.hasSpendEvent)p.meritSpent=spent;
        p.recitations=Math.max(p.recitations,total);
      }catch(error){
        this.state.players.delete(client.sessionId);this.inputs.delete(client.sessionId);throw error;
      }
    }
    private async snapshot(client:Client) {
      const p=this.state.players.get(client.sessionId);if(!p)return;
      const data:Snapshot={publications:[...service.publications.releases.values()],area,blocks:[...service.blocks.values()],pieces:[...service.workshop.pieces.values()],revision:service.revision,built:service.blocks.size,total:service.world.design.size,seeded:service.world.fixed.size,score:p.score,recitations:p.recitations,serverTime:Date.now(),playerId:p.playerId};
      client.send('snapshot',data);
      client.send('auto-status',this.auto.state(client.sessionId));
    }
    onLeave(client:Client) {this.grove?.release(client.sessionId);this.dashes.delete(client.sessionId);this.playground.release(client.sessionId);this.fleet.release(client.sessionId);this.boardedAt.delete(client.sessionId);this.auto.remove(client.sessionId);this.state.players.delete(client.sessionId);this.inputs.delete(client.sessionId);this.packets.delete(client.sessionId);this.lastTravel.delete(client.sessionId);this.lastPractice.delete(client.sessionId);this.lastRing.delete(client.sessionId);}
    async onDispose() {await Promise.all(this.pendingDash.values());service.off('published',this.published);await this.grove?.drain();await this.auto.dispose();service.off('leaf-recitation',this.recited);service.off('merit-spent',this.spent);service.off('built',this.built);service.off('undone',this.undone);service.off('piece-built',this.pieceBuilt);service.off('piece-removed',this.pieceRemoved);await service.drain();created=false;}
  };
}
