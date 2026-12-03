import { randomUUID } from 'node:crypto';
import { MapSchema, Schema, defineTypes } from '@colyseus/schema';
import { BANYAN_ARRIVAL, BANYAN_TREE, FALL_MS, GROUND_PATCH_LIMIT, LEAVES_PER_PATCH, PAN_CAPACITY, SWEEP_LIMIT, SWEEP_INTERVAL_MS, groveBlocksWalker, leafCount, insideBanyan, nearBroomRack, nearLeafBasket, sweepReaches,
  type BanyanLeaf, type GroveAction, type GroveWorkEvent } from '../shared/banyan.js';
import type { Vec3 } from '../shared/world.js';

export class LeafState extends Schema implements BanyanLeaf {
  id='';x=0;z=0;seed=0;bornAt=0;carrier='';count=1;
}
defineTypes(LeafState,{id:'string',x:'float32',z:'float32',seed:'float32',bornAt:'float64',carrier:'string',count:'uint8'});

type Volunteer=Vec3&{yaw:number;grounded:boolean;playerId:string;broom:boolean;recitations:number;vehicleId:string;playRideId:string};
type Roster=Pick<Map<string,Volunteer>,'get'|'entries'>;
type Receipt={leafIds:string[];recitations:number;leafCount?:number};
const DROP_INTERVAL_MS=180;
const airbornePatches=Math.ceil(FALL_MS/DROP_INTERVAL_MS);

export class BanyanYard {
  private nextDrop=0;
  private dropNumber=0;
  private lastStroke=new Map<string,number>();
  private depositing=new Map<string,Promise<void>>();

  constructor(private leaves:MapSchema<LeafState>,private players:Roster,
    private deposit:(id:string,leaves:string[],counts:number[])=>Promise<Receipt>,private announce:(event:GroveWorkEvent)=>void,
    private credited:(playerId:string,total:number)=>void,now=Date.now()){
    // A settled bed under the canopy, including a full first stroke beside the rack.
    for(let i=0;i<GROUND_PATCH_LIMIT-airbornePatches;i++){
      this.drop(now-FALL_MS-(GROUND_PATCH_LIMIT-i)*DROP_INTERVAL_MS);
    }
    for(let i=airbornePatches-1;i>=0;i--)this.drop(now-i*DROP_INTERVAL_MS);
    this.nextDrop=now+DROP_INTERVAL_MS;
  }
  private add(at:number,x:number,z:number){
    const leaf=new LeafState();Object.assign(leaf,{id:randomUUID(),x,z,bornAt:at,seed:Math.random(),count:LEAVES_PER_PATCH});
    this.leaves.set(leaf.id,leaf);
  }
  private drop(at:number){
    // Wind deposits a share of the litter by the rack, even long after the room opens.
    if(++this.dropNumber%10===0){
      const {x,z,yaw}=BANYAN_ARRIVAL;
      const ahead=.7+Math.random(),side=(Math.random()-.5)*.95;
      this.add(at,x-Math.sin(yaw)*ahead+Math.cos(yaw)*side,z-Math.cos(yaw)*ahead-Math.sin(yaw)*side);
      return;
    }
    let x:number,z:number;
    do{
      const angle=Math.random()*Math.PI*2,radius=Math.sqrt(Math.random());
      x=BANYAN_TREE.x+Math.cos(angle)*radius*7.3+1;
      z=BANYAN_TREE.z+Math.sin(angle)*radius*5.1+.6;
    }while(groveBlocksWalker({x,y:1,z})||!insideBanyan({x,y:1,z}));
    this.add(at,x,z);
  }
  private makeSpace(slots:number){
    const loose=[...this.leaves.values()].filter(l=>!l.carrier);
    const excess=loose.length+slots-GROUND_PATCH_LIMIT;
    if(excess<=0)return;
    const recyclable=loose.sort((a,b)=>a.bornAt-b.bornAt);
    for(const leaf of recyclable.slice(0,excess))this.leaves.delete(leaf.id);
  }
  tick(now:number){
    if(now>=this.nextDrop){
      // After an idle room wakes, recreate only the drops that would still be visible in flight.
      const count=Math.min(airbornePatches,1+Math.floor((now-this.nextDrop)/DROP_INTERVAL_MS));
      const last=now-(now-this.nextDrop)%DROP_INTERVAL_MS;
      this.makeSpace(count);
      for(let i=count-1;i>=0;i--)this.drop(last-i*DROP_INTERVAL_MS);
      this.nextDrop=last+DROP_INTERVAL_MS;
    }
    for(const [session,p] of this.players.entries()){
      if(p.broom&&(!insideBanyan(p)||p.vehicleId||p.playRideId))this.release(session);
    }
  }
  private held(session:string){return [...this.leaves.values()].filter(leaf=>leaf.carrier===session);}
  private setDown(session:string){
    const held=this.held(session);
    if(!held.length)return;
    this.makeSpace(held.length);
    for(const leaf of held)leaf.carrier='';
  }
  release(session:string){
    const p=this.players.get(session);
    if(p)p.broom=false;
    if(!this.depositing.has(session))this.setDown(session);
    this.lastStroke.delete(session);
  }
  async action(session:string,action:GroveAction,now=Date.now()):Promise<string|undefined>{
    const p=this.players.get(session);
    if(!p||!insideBanyan(p)||p.vehicleId||p.playRideId)return 'GROVE_VISIT';
    if(this.depositing.has(session))return 'GROVE_BUSY';
    if(!p.grounded)return 'GROVE_GROUND';
    if(now-(this.lastStroke.get(session)??-Infinity)<(action==='sweep'?SWEEP_INTERVAL_MS:250))return 'GROVE_WAIT';
    if(action==='equip'){
      if(!nearBroomRack(p))return 'GROVE_RACK';
      if(p.broom)return;
      p.broom=true;
    }else if(!p.broom)return 'GROVE_BROOM';
    const leafIds:string[]=[];
    let collected=0;
    if(action==='sweep'){
      const free=PAN_CAPACITY-this.held(session).reduce((sum,l)=>sum+leafCount(l),0);
      if(free<=0)return 'GROVE_FULL';
      const nearest=[...this.leaves.values()].filter(l=>!l.carrier&&now-l.bornAt>=FALL_MS&&sweepReaches(p,l))
        .sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z));
      const limit=Math.min(SWEEP_LIMIT,free);
      for(const leaf of nearest){
        const weight=leafCount(leaf);
        if(collected+weight>limit)continue;
        leaf.carrier=session;leafIds.push(leaf.id);collected+=weight;
        if(collected===limit)break;
      }
    }
    if(action==='return'){
      if(!nearBroomRack(p))return 'GROVE_RACK';
      this.setDown(session);p.broom=false;
    }
    if(action==='empty'){
      if(!nearLeafBasket(p))return 'GROVE_BIN';
      const held=this.held(session);
      if(!held.length)return 'GROVE_EMPTY';
      this.lastStroke.set(session,now);
      const commit=this.deposit(p.playerId,held.map(l=>l.id),held.map(leafCount)).then(receipt=>{
        for(const leaf of held)this.leaves.delete(leaf.id);
        this.credited(p.playerId,receipt.recitations);
        const creditedIds=new Set(receipt.leafIds);
        const total=receipt.leafCount??held.reduce((sum,l)=>sum+(creditedIds.has(l.id)?leafCount(l):0),0);
        this.announce({actorSession:session,action,leafIds:receipt.leafIds,leafCount:total,recitations:receipt.recitations,serverTime:Date.now()});
      });
      this.depositing.set(session,commit);
      try{await commit;}catch{return 'GROVE_SAVE';}finally{
        this.depositing.delete(session);
        if(!this.players.get(session)?.broom)this.setDown(session);
      }
      return;
    }
    this.lastStroke.set(session,now);
    this.announce({actorSession:session,action,leafIds,leafCount:collected,recitations:p.recitations,serverTime:now});
  }
  async drain(){await Promise.allSettled(this.depositing.values());}
}
