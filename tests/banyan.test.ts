import assert from 'node:assert/strict';
import test from 'node:test';
import { MapSchema } from '@colyseus/schema';
import { BANYAN_ARRIVAL, BANYAN_BIN, BANYAN_TREE, FALL_MS, GROUND_PATCH_LIMIT, LEAVES_PER_PATCH, PAN_CAPACITY, SWEEP_LIMIT, leafCount, groveBlocksWalker, isGroveAction, nearBroomRack,
  nearLeafBasket, sweepReaches, type GroveWorkEvent } from '../shared/banyan.js';
import { BanyanYard, LeafState } from '../server/banyan.js';

const start=10000;
const player=(id:string)=>({...BANYAN_ARRIVAL,playerId:id,broom:false,recitations:0,grounded:true,vehicleId:'',playRideId:''});
function yard(deposit=async (_playerId:string,leafIds:string[],counts:number[])=>({leafIds,recitations:counts.reduce((sum,n)=>sum+n,0)}), keepBed=false){
  const leaves=new MapSchema<LeafState>(),a=player('a'),b=player('b'),players=new Map([['a',a],['b',b]]);
  const events:GroveWorkEvent[]=[];
  const game=new BanyanYard(leaves,players,deposit,e=>events.push(e),(id,n)=>{players.get(id)!.recitations=n;},start);
  if(!keepBed)leaves.clear();
  const add=(id:string,bornAt=start-FALL_MS,count=1)=>{const l=new LeafState();Object.assign(l,{id,bornAt,count,x:-15.5,z:61,seed:.5});leaves.set(id,l);return l;};
  return {leaves,game,add,a,b,events};
}
test('the rack and tree have walkable approaches; broom only reaches leaves in front and at ground level',()=>{
  assert(nearBroomRack(BANYAN_ARRIVAL));assert(!nearLeafBasket(BANYAN_ARRIVAL));
  assert(!groveBlocksWalker(BANYAN_ARRIVAL));assert(groveBlocksWalker(BANYAN_TREE));assert(groveBlocksWalker(BANYAN_BIN));
  assert(sweepReaches(BANYAN_ARRIVAL,{x:-15.5,z:61}));assert(!sweepReaches(BANYAN_ARRIVAL,{x:-15,z:63}));
  assert(!sweepReaches({...BANYAN_ARRIVAL,y:3},{x:-15,z:61}));assert(!isGroveAction({action:'empty',points:100}));
});
test('only settled leaves enter the pan; each leaf can be claimed by one person and only the basket earns niệm',async()=>{
  const {leaves,game,add,a,b,events}=yard();
  for(let i=0;i<PAN_CAPACITY/LEAVES_PER_PATCH;i++)add(String(i),start-FALL_MS,LEAVES_PER_PATCH);
  add('falling',start+1000);
  assert.equal(await game.action('a','sweep',start),'GROVE_BROOM');
  await Promise.all([game.action('a','equip',start),game.action('b','equip',start)]);
  await Promise.all([game.action('a','sweep',start+700),game.action('b','sweep',start+700)]);
  assert.equal(await game.action('a','sweep',start+701),'GROVE_WAIT');
  assert.equal(leaves.get('falling')!.carrier,'');
  const owner=(session:string)=>[...leaves.values()].filter(l=>l.carrier===session);
  assert.equal(owner('a').length,SWEEP_LIMIT/LEAVES_PER_PATCH);assert.equal(owner('b').length,SWEEP_LIMIT/LEAVES_PER_PATCH);assert.equal(a.recitations,0);
  assert.equal(await game.action('a','empty',start+1400),'GROVE_BIN');
  Object.assign(b,{x:-23,z:55});assert.equal(await game.action('b','return',start+1400),'GROVE_RACK');
  assert.equal(owner('b').length,SWEEP_LIMIT/LEAVES_PER_PATCH);Object.assign(b,BANYAN_ARRIVAL);
  await game.action('b','return',start+1400);assert.equal(owner('b').length,0);
  for(const elapsed of [1400,2100,2800])await game.action('a','sweep',start+elapsed);
  assert.equal(owner('a').reduce((sum,l)=>sum+leafCount(l),0),PAN_CAPACITY);
  assert.equal(await game.action('a','sweep',start+3500),'GROVE_FULL');
  Object.assign(a,{x:BANYAN_BIN.x-1.4,z:BANYAN_BIN.z});
  await game.action('a','empty',start+3500);
  assert.equal(a.recitations,PAN_CAPACITY);assert.equal(b.recitations,0);
  assert.equal(events.at(-1)?.leafCount,PAN_CAPACITY);assert.equal(owner('a').length,0);
  assert.equal(await game.action('a','empty',start+4200),'GROVE_EMPTY');
});
test('pending deposits reserve leaves through disconnect, transient failure allows retry, and leaving the yard returns tools',async()=>{
  const results:Array<(value:{leafIds:string[];recitations:number})=>void>=[];
  let fail=true;
  const {leaves,game,add,a,events}=yard(async (_playerId,ids)=>{
    if(fail){fail=false;throw new Error('transient');}
    return new Promise(r=>results.push(()=>r({leafIds:ids,recitations:ids.length})));
  });
  add('one');await game.action('a','equip',start);await game.action('a','sweep',start+700);
  Object.assign(a,{x:BANYAN_BIN.x-1.4,z:BANYAN_BIN.z});
  assert.equal(await game.action('a','empty',start+1100),'GROVE_SAVE');
  assert.equal(leaves.get('one')?.carrier,'a');assert.equal(a.recitations,0);
  const pending=game.action('a','empty',start+1700);
  assert.equal(await game.action('a','empty',start+1701),'GROVE_BUSY');
  game.release('a');assert.equal(leaves.get('one')?.carrier,'a');
  results[0]({leafIds:[],recitations:0});await pending;assert.equal(a.recitations,1);assert(!leaves.has('one'));
  assert.equal(events.filter(e=>e.action==='empty').length,1);
  Object.assign(a,BANYAN_ARRIVAL);add('two');await game.action('a','equip',start+2500);await game.action('a','sweep',start+3200);
  a.x=0;game.tick(start+3300);assert.equal(a.broom,false);assert.equal(leaves.get('two')?.carrier,'');
});
test('dense litter starts with a full stroke, falls continually at capacity and survives idle rooms',async()=>{
  const {game,leaves,events}=yard(undefined,true);
  const grounded=[...leaves.values()].filter(l=>start-l.bornAt>=FALL_MS);
  assert(grounded.reduce((sum,l)=>sum+leafCount(l),0)>=4000);
  assert.equal(leaves.size,GROUND_PATCH_LIMIT);
  await game.action('a','equip',start);
  await game.action('a','sweep',start+700);
  assert.equal(events.at(-1)?.leafCount,SWEEP_LIMIT);
  const held=events.at(-1)!.leafIds;
  for(let elapsed=900;elapsed<15000;elapsed+=200){
    game.tick(start+elapsed);
    assert([...leaves.values()].some(l=>l.bornAt>start+elapsed-200));
  }
  game.tick(start+360000);
  assert([...leaves.values()].filter(l=>!l.carrier).length<=GROUND_PATCH_LIMIT);
  assert([...leaves.values()].filter(l=>l.bornAt>start+360000-FALL_MS).length>=15);
  assert(held.every(id=>leaves.get(id)?.carrier==='a'));
  game.release('a');
  assert.equal(leaves.size,GROUND_PATCH_LIMIT);
  assert(held.every(id=>leaves.get(id)?.carrier===''));
  assert([...leaves.values()].every(l=>!groveBlocksWalker({...l,y:1})));
});
test('wind keeps a full first stroke by the rack after every original patch has been replaced',async()=>{
  const {game,leaves,events}=yard(undefined,true);
  const initialIds=[...leaves.keys()];
  const later=start+120000;
  for(let now=start;now<=later;now+=180)game.tick(now);
  assert(initialIds.every(id=>!leaves.has(id)));
  await game.action('a','equip',later);
  await game.action('a','sweep',later+700);
  assert.equal(events.at(-1)?.leafCount,SWEEP_LIMIT);
});
test('deposit reports only newly credited leaves when the store has already seen a patch',async()=>{
  const {game,add,a,events}=yard(async (_id,ids,counts)=>{
    assert.deepEqual(counts,[20,20]);return {leafIds:[ids[1]],recitations:40};
  });
  add('first',start-FALL_MS,20);add('second',start-FALL_MS,20);
  await game.action('a','equip',start);await game.action('a','sweep',start+700);
  Object.assign(a,{x:BANYAN_BIN.x-1.4,z:BANYAN_BIN.z});
  await game.action('a','empty',start+1400);
  assert.equal(events.at(-1)?.leafCount,20);assert.equal(a.recitations,40);
});
