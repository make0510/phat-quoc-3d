import type { Vec3 } from '../shared/world.js';
import { VEHICLES, withinBoardReach, type VehiclePose } from '../shared/vehicles.js';

export const vehiclePanel=()=>`<section class="ride-panel" id="ride-panel" aria-label="Điều khiển xe" hidden>
  <div><strong id="ride-name"></strong><small id="ride-detail"></small></div>
  <button id="ride-action" type="button" aria-keyshortcuts="F"></button>
</section>`;

/** Show only the seat the player can use. The server arbitrates ownership. */
export class RideControls {
  private panel=document.getElementById('ride-panel')!;
  private name=document.getElementById('ride-name')!;
  private detail=document.getElementById('ride-detail')!;
  private action=document.getElementById('ride-action')!;
  private candidate='';
  private active='';
  private lastAction=-Infinity;

  constructor(private board:(id:string)=>void, private exit:()=>void){
    this.action.addEventListener('click',()=>this.interact());
  }
  interact(){
    if(this.panel.hidden||performance.now()-this.lastAction<320)return;
    this.lastAction=performance.now();
    if(this.active)this.exit();
    else if(this.candidate)this.board(this.candidate);
  }
  update(poses:Iterable<VehiclePose>, body:Vec3, active:string, playing:boolean, touch:boolean){
    this.candidate='';
    this.active=active;
    let nearest:VehiclePose|undefined, best=Infinity;
    if(playing)for(const v of poses){
      if(v.id===active){nearest=v;break;}
      if(active||v.rider)continue;
      const d=Math.hypot(v.x-body.x,v.z-body.z);
      if(withinBoardReach(v,body)&&d<best){best=d;nearest=v;}
    }
    this.panel.hidden=!nearest;
    if(!nearest)return;
    this.candidate=nearest.id;
    const spec=VEHICLES.find(v=>v.id===nearest!.id);
    const name=spec?`${spec.role} · ${spec.name}`:nearest.kind==='bicycle'?'Xe đạp':'Ô tô';
    const detail=active?`${Math.round(Math.abs(nearest.speed)*3.6)} km/h · ${touch?'Cần trái để lái':'W/S ga, lùi · A/D lái · Space phanh'}`:'Đến gần để lên xe';
    const action=active?'Xuống xe':nearest.kind==='bicycle'?'Lên xe đạp':'Lái xe';
    if(this.name.textContent!==name)this.name.textContent=name;
    if(this.detail.textContent!==detail)this.detail.textContent=detail;
    const label=touch?action:`${action} · F`;
    if(this.action.textContent!==label)this.action.textContent=label;
  }
}
