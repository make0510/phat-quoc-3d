import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial} from 'three';
import {OUTFITS,readOutfit} from '../shared/outfits.js';
import {Network} from '../client/network.js';
import {AvatarWorkRig} from '../client/render/avatar-work.js';
import {makeLeg,walkingLeg} from '../client/render/character-body.js';
import {BuilderAction} from '../client/construction.js';

test('a guest can change clothing offline, reconnect with their selected outfit and send a live change once',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const store=new Map([['phatquoc.outfit','unknown']]);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>store.get(key)??null,
    setItem:(key:string,value:string)=>store.set(key,value)
  }});
  try{
    const guest=new Network(),packets:unknown[][]=[];
    guest.room={send:(...packet:unknown[])=>packets.push(packet)} as unknown as Network['room'];
    assert.equal(guest.selectedOutfit,'indigo');
    assert.equal(readOutfit('constructor'),'indigo');
    guest.setOutfit('brown');
    assert.equal(new Network().selectedOutfit,'brown');
    assert.deepEqual(packets,[]);
    guest.connected=true;guest.setOutfit('linen');guest.setOutfit('linen');
    assert.deepEqual(packets,[['outfit','linen']]);
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});

test('wardrobe changes garment cuts while preserving the same portrait and bare hands in the visiting area',()=>{
  const cloth=new MeshStandardMaterial(),rig=new AvatarWorkRig(cloth,new MeshStandardMaterial());
  const portrait=rig.head.getObjectByName('portrait-sculpt');
  assert.ok(portrait);
  rig.setOutfit('brown');
  assert.ok(rig.chest.getObjectByName('work-sash')!.visible);
  assert.ok(rig.root.getObjectByName('forearm-sleeve')!.scale.y<.65);
  rig.setOutfit('linen');
  assert.equal('#'+cloth.color.getHexString(),OUTFITS.linen.tunic);
  assert.ok(rig.chest.getObjectByName('linen-collar')!.visible);
  assert.equal(rig.chest.getObjectByName('work-sash')!.visible,false);
  assert.equal(rig.head.getObjectByName('portrait-sculpt'),portrait);
  const work=new BuilderAction().update(.02,false);work.emptyHands=true;
  rig.update(.02,0,{x:0,y:0,z:0},0,0,work);
  assert.equal(rig.mallet.visible,false);
  work.emptyHands=false;rig.update(.02,0,{x:0,y:0,z:0},0,0,work);
  assert.ok(rig.mallet.visible);
});

test('walk cycles alternate knee flexion and balance the ankle during a returning step',()=>{
  const m=new MeshStandardMaterial(),left=makeLeg(-1,m,m),right=makeLeg(1,m,m);
  for(const leg of [left,right])walkingLeg(leg,leg===left?-1:1,0,1,.4,true,1,0);
  assert.ok(left.userData.knee.rotation.x<-.8);
  assert.ok(right.userData.knee.rotation.x>-.1);
  assert.ok(left.userData.ankle.rotation.x>0);
  walkingLeg(right,1,Math.PI,1,.4,true,1,0);
  assert.ok(Math.abs(left.userData.knee.rotation.x-right.userData.knee.rotation.x)<.0001);
});
