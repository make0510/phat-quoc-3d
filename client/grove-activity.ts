import {
  BANYAN_BIN, BANYAN_RACK, FALL_MS, PAN_CAPACITY, SWEEP_LIMIT, SWEEP_INTERVAL_MS, insideBanyan, leafCount, nearBroomRack,
  nearLeafBasket, sweepReaches, type BanyanLeaf, type GroveAction, type GroveWorkEvent
} from '../shared/banyan.js';
import type { Vec3 } from '../shared/world.js';
import type { WorkVisual } from './construction.js';

export const grovePanel=()=>`<section id="grove-panel" aria-label="Công quả quét lá" hidden>
  <header><h2>Sân đa công quả</h2><span><b id="grove-total">0</b> niệm</span></header>
  <p id="grove-hint">Đến giá tre lấy chổi và hót rác.</p>
  <div class="grove-tools"><button id="grove-primary" type="button" aria-keyshortcuts="F"></button>
    <button id="grove-return" type="button" aria-keyshortcuts="R" hidden>Trả chổi</button>
    <span id="grove-load" hidden></span></div>
</section>`;

type Walker=Vec3&{yaw:number};
type Stroke={at:number;empty:boolean;load:number};

function direction(p:Walker,to:{x:number;z:number}){
  const dx=to.x-p.x,dz=to.z-p.z;
  const angle=Math.atan2(dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw),-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw));
  const turn=Math.abs(angle)<Math.PI/5?'phía trước':Math.abs(angle)>Math.PI*.78?'phía sau':angle>0?'bên phải':'bên trái';
  return turn+' · '+Math.round(Math.hypot(dx,dz))+' m';
}

export function grovePrompt(p:Walker,broom:boolean,count:number,leaves:Iterable<BanyanLeaf>,time:number){
  const rack=nearBroomRack(p);
  if(!broom)return {action:rack?'equip':undefined,label:'Lấy chổi',hint:rack?'Lấy chổi và hót rác ở giá tre.':'Giá chổi '+direction(p,BANYAN_RACK)+'.',returnable:false} as const;
  const basket=nearLeafBasket(p);
  if(count>0 && basket)return {action:'empty',label:'Đổ vào xọt',hint:'Mỗi lá trong hót vào xọt được một niệm.',returnable:false} as const;
  if(count>=PAN_CAPACITY)return {action:undefined,label:'Đổ vào xọt',hint:'Hót đã đầy. Xọt tre '+direction(p,BANYAN_BIN)+'.',returnable:false} as const;
  let nearest:BanyanLeaf|undefined,nearestDistance=Infinity,withinReach=0;
  const limit=Math.min(SWEEP_LIMIT,PAN_CAPACITY-count);
  for(const leaf of leaves){
    if(leaf.carrier||time-leaf.bornAt<FALL_MS)continue;
    if(sweepReaches(p,leaf))withinReach+=leafCount(leaf);
    if(withinReach>=limit)break;
    const distance=(p.x-leaf.x)**2+(p.z-leaf.z)**2;
    if(distance<nearestDistance){nearest=leaf;nearestDistance=distance;}
  }
  let hint='Đợi lá chạm sân rồi tiến đến gần để quét.';
  if(withinReach>0)hint=`Có thể quét ${Math.min(limit,withinReach)} lá trước mặt vào hót.`;
  else if(count>0)hint='Mang lá đến xọt '+direction(p,BANYAN_BIN)+', hoặc quét thêm.';
  else if(nearest)hint='Tiến lại gần và quay về phía lá '+direction(p,nearest)+'.';
  return {action:'sweep',label:'Quét lá',hint,returnable:rack&&count===0} as const;
}

export class GroveActivity{
  private readonly panel=document.querySelector<HTMLElement>('#grove-panel')!;
  private readonly primary=this.panel.querySelector<HTMLButtonElement>('#grove-primary')!;
  private readonly putBack=this.panel.querySelector<HTMLButtonElement>('#grove-return')!;
  private readonly load=this.panel.querySelector<HTMLElement>('#grove-load')!;
  private readonly hint=this.panel.querySelector<HTMLElement>('#grove-hint')!;
  private readonly total=this.panel.querySelector<HTMLElement>('#grove-total')!;
  private action?:GroveAction;
  private lastAction=-Infinity;
  private equipped=false;
  private loads=new Map<string,number>();
  private strokes=new Map<string,Stroke>();
  private leaves:BanyanLeaf[]=[];
  private nextHint=0;
  private epochOffset=Date.now()-performance.now();
  constructor(private send:(action:GroveAction)=>void){
    this.primary.addEventListener('click',()=>this.interact());
    this.putBack.addEventListener('click',()=>this.interact('return'));
  }
  get time(){return this.epochOffset+performance.now();}
  setClock(serverTime:number){if(Number.isFinite(serverTime))this.epochOffset=serverTime-performance.now();}
  sync(leaves:Iterable<BanyanLeaf>){
    this.leaves=Array.from(leaves);
    this.loads.clear();
    for(const leaf of this.leaves)if(leaf.carrier)this.loads.set(leaf.carrier,(this.loads.get(leaf.carrier)??0)+leafCount(leaf));
  }
  forget(session:string){this.strokes.delete(session);}
  reset(){
    this.panel.hidden=true;this.action=undefined;this.equipped=false;this.strokes.clear();
    this.sync([]);this.lastAction=-Infinity;this.nextHint=0;
  }
  work(e:GroveWorkEvent){
    if(e.action==='return'||e.action==='equip')this.strokes.delete(e.actorSession);
    else this.strokes.set(e.actorSession,{at:performance.now(),empty:e.action==='empty',load:e.leafCount??e.leafIds.length});
    this.nextHint=0;
  }
  hands(session:string,broom:boolean,work:WorkVisual,now:number){
    if(!broom)return work;
    const stroke=this.strokes.get(session);
    const elapsed=stroke?(now-stroke.at)/SWEEP_INTERVAL_MS:1;
    if(stroke&&elapsed>=1)this.strokes.delete(session);
    const load=stroke?.empty&&elapsed<.6?stroke.load:this.loads.get(session)??0;
    work.broom={stroke:elapsed<1?Math.max(0,elapsed):-1,empty:stroke?.empty,load};
    return work;
  }
  update(active:boolean,p:Walker,broom:boolean,session:string,total:number,now:number,keys:boolean){
    const visible=active&&insideBanyan(p);
    if(this.panel.hidden===visible)this.panel.hidden=!visible;
    this.equipped=visible&&broom;
    if(!visible){this.action=undefined;this.nextHint=0;return;}
    if(now<this.nextHint)return;
    this.nextHint=now+90;
    const count=this.loads.get(session)??0;
    const info=grovePrompt(p,broom,count,this.leaves,this.time);
    this.action=info.action;
    const write=(element:HTMLElement,value:string)=>{if(element.textContent!==value)element.textContent=value;};
    write(this.hint,info.hint);
    write(this.total,String(total));
    write(this.primary,info.label+(keys?' · F':''));
    this.primary.disabled=!info.action;
    this.putBack.hidden=!info.returnable;
    write(this.putBack,'Trả chổi'+(keys?' · R':''));
    this.load.hidden=!broom;
    write(this.load,count.toLocaleString('vi-VN')+'/'+PAN_CAPACITY.toLocaleString('vi-VN')+' lá');
    this.load.setAttribute('aria-label',`Hót rác có ${count} trên ${PAN_CAPACITY} lá`);
  }
  interact(request?:'sweep'|'return'){
    if(this.panel.hidden)return false;
    const action=request??this.action;
    if(request==='return'&&this.putBack.hidden || request==='sweep'&&!this.equipped)return false;
    if(!action)return false;
    const now=performance.now();
    if(now-this.lastAction>=(action==='sweep'?SWEEP_INTERVAL_MS:250)){
      this.lastAction=now;this.send(action);
    }
    return true;
  }
}
