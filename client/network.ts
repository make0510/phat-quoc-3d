import { Client, type Room } from 'colyseus.js';
import type { TempleState } from '../server/room.js';
import { PRACTICE_INTERVAL_MS, type Station, type BuildEvent, type UndoEvent, type Snapshot, type RingEvent, type PracticeEvent } from '../shared/protocol.js';
import { isToolId, readTool, type ToolId } from '../shared/tools.js';
import type { PieceEvent } from '../shared/workshop.js';
import type { Vec3 } from '../shared/world.js';
import type { AutoStatus } from '../shared/auto-build.js';
import type { Publication } from '../shared/publication.js';
import type { GroveWorkEvent } from '../shared/banyan.js';
import type { Pose } from './movement.js';
import { TICK } from '../shared/physics.js';
import type { DashReply } from '../shared/dash.js';
import {isOutfit,readOutfit,type OutfitId} from '../shared/outfits.js';
export type Guest={id:string;name:string;token:string};
function rememberedTool():ToolId {
  try{return readTool(localStorage.getItem('phatquoc.tool'));}catch{return 'hammer';}
}
export class Network {
  private equipped=rememberedTool();
  private outfit=readOutfit((()=>{try{return localStorage.getItem('phatquoc.outfit');}catch{return null;}})());
  get selectedOutfit(){return this.outfit;}
  setOutfit(value:OutfitId){
    if(!isOutfit(value)||value===this.outfit)return;
    this.outfit=value;
    try{localStorage.setItem('phatquoc.outfit',value);}catch{}
    if(this.connected)this.room?.send('outfit',value);
  }
  private lastPractice=-Infinity;
  get selectedTool(){return this.equipped;}
  setTool(tool:ToolId){
    if(!isToolId(tool)||tool===this.equipped)return;
    this.equipped=tool;
    try{localStorage.setItem('phatquoc.tool',tool);}catch{}
    if(this.connected)this.room?.send('tool',tool);
  }
  onPublication:(entry:Publication)=>void=()=>{};
  onGroveWork:(event:GroveWorkEvent)=>void=()=>{};
  onHorn:(event:{x:number;z:number;bicycle:boolean})=>void=()=>{};
  onRing:(event:RingEvent)=>void=()=>{};
  onDash:(reply:DashReply)=>void=()=>{};
  onPractice:(actorSession:string,tool:ToolId)=>void=()=>{};
  practice(){
    if(!this.connected||!this.room)return;
    const now=performance.now();
    if(now-this.lastPractice<PRACTICE_INTERVAL_MS)return;
    this.lastPractice=now;
    this.room.send('practice');
  }
  room?:Room<TempleState>; guest?:Guest; connected=false;ping=0;
  onSnapshot:(data:Snapshot)=>void=()=>{};onBuild:(data:BuildEvent)=>void=()=>{};onUndo:(data:UndoEvent)=>void=()=>{};
  onReject:(code:string)=>void=()=>{};onDisconnect:()=>void=()=>{};
  onAutoStatus:(state:AutoStatus)=>void=()=>{};
  onPlayers:(players:Map<string,Pose>,serverAt:number,receivedAt:number)=>void=()=>{};
  onPieceBuild:(event:PieceEvent)=>void=()=>{};onPieceRemove:(event:PieceEvent)=>void=()=>{};onTravel:(p:Vec3&{yaw:number;pitch:number})=>void=()=>{};
  private heartbeat?:ReturnType<typeof setInterval>;private pingAt=0;
  async connect(name:string,station:Station='temple',area:'visit'|'build'='visit') {
    if(!this.guest){
      let token:string|null=null;try{token=localStorage.getItem('phatquoc.guest');}catch{}
      let response=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(token?{token}:{name})});
      if(response.status===401&&token) {try{localStorage.removeItem('phatquoc.guest');}catch{}response=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});}
      if(!response.ok)throw new Error('Không kết nối được máy chủ. Kiểm tra server và PostgreSQL rồi thử lại.');
      this.guest=await response.json() as Guest;try{localStorage.setItem('phatquoc.guest',this.guest.token);localStorage.setItem('phatquoc.name',this.guest.name);}catch{}
    }
    const world=await fetch('/api/world').then(r=>r.json()) as {roomId:string;visitorRoomId?:string};
    const roomId=area==='build'?world.roomId:world.visitorRoomId;
    if(!roomId)throw new Error('Hãy đóng và mở lại ứng dụng Phật Quốc để máy chủ nạp khu Tham Quan mới.');
    const endpoint=import.meta.env.DEV?`${location.origin}/game`:location.origin;
    const client=new Client(endpoint);
    const joiningTool=this.equipped,joiningOutfit=this.outfit;
    const room=await client.joinById<TempleState>(roomId,{token:this.guest.token,station,tool:joiningTool,outfit:joiningOutfit});
    this.room=room;
    this.connected=true;
    this.lastPractice=-Infinity;
    if(joiningOutfit!==this.outfit)this.room.send('outfit',this.outfit);
    if(joiningTool!==this.equipped)this.room.send('tool',this.equipped);
    const listen=<T>(type:string,handler:(event:T)=>void)=>room.onMessage(type,(event:T)=>{
      if(this.room===room)handler(event);
    });
    listen<Publication>('project-published',entry=>this.onPublication(entry));
    listen<GroveWorkEvent>('grove-work',e=>this.onGroveWork(e));
    listen<{x:number;z:number;bicycle:boolean}>('vehicle-horn',event=>this.onHorn(event));
    listen<RingEvent>('temple-ring',e=>this.onRing(e));
    listen<DashReply>('dash-result',e=>this.onDash(e));
    listen<PracticeEvent>('practice',e=>this.onPractice(e.actorSession,e.tool));
    room.onStateChange(state=>{
      if(this.room!==room)return;
      const receivedAt=performance.now(),players=new Map<string,Pose>();
      state.players.forEach((p,id)=>players.set(id,{x:p.x,y:p.y,z:p.z,vy:p.vy,grounded:p.grounded,climbing:!!p.climbing,yaw:p.yaw,pitch:p.pitch,building:p.building}));
      this.onPlayers(players,Number.isFinite(state.tick)?state.tick*TICK*1000:receivedAt,receivedAt);
    });
    listen<Snapshot>('snapshot',s=>this.onSnapshot(s));
    listen<BuildEvent>('built',e=>this.onBuild(e));
    listen<UndoEvent>('undone',e=>this.onUndo(e));
    listen<PieceEvent>('piece-built',e=>this.onPieceBuild(e));
    listen<PieceEvent>('piece-removed',e=>this.onPieceRemove(e));
    listen<Vec3&{yaw:number;pitch:number}>('travelled',p=>this.onTravel(p));
    listen<AutoStatus>('auto-status',s=>this.onAutoStatus(s));
    listen<{code:string}>('rejected',e=>this.onReject(e.code));
    listen('pong',()=>{this.ping=Math.round(performance.now()-this.pingAt);});
    const lost=()=>{
      if(this.room!==room)return;
      this.room=undefined;this.connected=false;clearInterval(this.heartbeat);this.onDisconnect();
    };
    room.onLeave(lost);room.onError(lost);
    this.heartbeat=setInterval(()=>{this.pingAt=performance.now();this.room?.send('ping',{});},3000);
    this.room.send('ready',{});
  }
  async disconnect() {
    const previous=this.room;this.room=undefined;this.connected=false;
    clearInterval(this.heartbeat);await previous?.leave();
  }
}
