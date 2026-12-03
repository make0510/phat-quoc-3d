import { BALANCE_STUMPS } from '../shared/community-architecture.js';
import type { Body } from '../shared/physics.js';
import { key, type VoxelMap } from '../shared/world.js';

export const balanceKeys = BALANCE_STUMPS.map(({x,y,z}) => key(x,y,z));

/** The first missing stump is the end of the connected course, even if later ones are built. */
export function balanceLength(voxels:VoxelMap) {
  const gap=balanceKeys.findIndex(k=>!voxels.has(k));
  return gap<0?balanceKeys.length:gap;
}

/** A local activity. Each landing is observed, with no timer or account write. */
export class PlayGardenActivity {
  private nearby=false;
  private previous=-1;
  private length=0;
  private next=0;

  constructor(private announce:(message:string)=>void) {}

  update(body:Pick<Body,'x'|'y'|'z'|'grounded'>|undefined, voxels:VoxelMap) {
    if(!body || body.x<27 || body.x>48 || body.z<47 || body.z>56 || body.y>5) {
      this.nearby=false;this.next=0;this.previous=-1;this.length=0;return;
    }
    const count=balanceLength(voxels);
    if(this.next && count!==this.length) {
      if(this.next>=count)this.next=0;
      this.announce(`Đường thăng bằng hiện có ${count} bục. Cờ vàng đánh dấu đích.`);
    }
    this.length=count;
    const entered=!this.nearby;this.nearby=true;
    if(count<2)return;
    const index=body.grounded && Math.abs(body.y-2)<.19
      ? BALANCE_STUMPS.findIndex((p,i)=>i<count && Math.abs(body.x-p.x-.5)<.77 && Math.abs(body.z-p.z-.5)<.77)
      : -1;
    if(entered && index<0)this.announce('Đường thăng bằng · Nhảy lên bục cờ xanh rồi lần lượt đến cờ vàng.');
    if(index>=0 && index!==this.previous) {
      this.previous=index;
      if(index===0) {
        this.next=1;
        this.announce(`Bục 1/${count} · Nhảy lần lượt đến cờ vàng.`);
      }else if(this.next===index) {
        this.next++;
        if(this.next===count) {
          this.next=0;
          this.announce(`Về đích! Bạn đã vượt qua ${count} bục thăng bằng. Trở lại cờ xanh để chơi lại.`);
        }else this.announce(`Bục ${index+1}/${count} · Tiếp tục đến cờ vàng.`);
      }else if(this.next && index>this.next) {
        this.next=0;
        this.announce('Bạn vừa bỏ qua một bục. Hãy bắt đầu lại ở cờ xanh.');
      }
    }else if(body.grounded && index<0) {
      this.previous=-1;
      if(this.next) {
        this.next=0;
        this.announce('Hãy trở lại bục có cờ xanh để thử lại nhé.');
      }
    }
  }
}
