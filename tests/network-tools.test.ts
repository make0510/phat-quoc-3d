import assert from 'node:assert/strict';
import test from 'node:test';
import { Network } from '../client/network.js';

test('a saved tool works offline and only sends changes and practice while connected', () => {
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const stored=new Map([['phatquoc.tool','unknown-older-id']]);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>stored.get(key)??null,
    setItem:(key:string,value:string)=>stored.set(key,value)
  }});
  try{
    const network=new Network(),packets:unknown[][]=[];
    network.room={send:(...packet:unknown[])=>packets.push(packet)} as unknown as Network['room'];
    assert.equal(network.selectedTool,'hammer');
    network.setTool('trowel');
    network.practice();
    assert.deepEqual(packets,[]);
    assert.equal(new Network().selectedTool,'trowel');
    network.connected=true;
    network.setTool('brush');
    network.setTool('brush');
    network.practice();
    network.practice();
    assert.deepEqual(packets,[['tool','brush'],['practice']]);
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});
