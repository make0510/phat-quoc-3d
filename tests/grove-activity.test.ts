import test from 'node:test';
import assert from 'node:assert/strict';
import { grovePrompt } from '../client/grove-activity.js';
import { BANYAN_ARRIVAL,BANYAN_BIN,FALL_MS,PAN_CAPACITY } from '../shared/banyan.js';

test('the grove offers only actions appropriate for the place, load and fallen leaves',()=>{
  const p=BANYAN_ARRIVAL,time=12000;
  const ready={id:'a',x:p.x-.2,z:p.z-.9,carrier:'',seed:0,bornAt:time-FALL_MS};
  assert.equal(grovePrompt(p,false,0,[],time).action,'equip');
  assert.match(grovePrompt(p,true,0,[ready],time).hint,/trước mặt/);
  assert.match(grovePrompt(p,true,0,[{...ready,bornAt:time}],time).hint,/Đợi/);
  assert.match(grovePrompt(p,true,0,[{...ready,carrier:'someone'}],time).hint,/Đợi/);
  assert.equal(grovePrompt(p,true,PAN_CAPACITY,[],time).action,undefined);
  assert.equal(grovePrompt({...BANYAN_BIN,yaw:0},true,1,[],time).action,'empty');
  assert.equal(grovePrompt(p,true,0,[],time).returnable,true);
});

test('sweep hint counts reachable leaves and respects the space left in the pan',()=>{
  const p=BANYAN_ARRIVAL,time=12000;
  const patch={id:'a',x:p.x-.2,z:p.z-.9,carrier:'',seed:.5,bornAt:time-FALL_MS,count:20};
  const bed=Array.from({length:21},(_,i)=>({...patch,id:String(i)}));
  assert.match(grovePrompt(p,true,0,bed,time).hint,/300 lá/);
  assert.match(grovePrompt(p,true,PAN_CAPACITY-40,bed,time).hint,/40 lá/);
  assert.match(grovePrompt(p,true,0,[patch,{...patch,carrier:'another'}],time).hint,/20 lá/);
});
