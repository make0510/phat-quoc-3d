import assert from 'node:assert/strict';
import test from 'node:test';
import { BuilderAction } from '../client/construction.js';

test('previewing or cancelling the local placement only raises and lowers the tool', () => {
  const builder=new BuilderAction(), stone={material:3,target:{x:1,y:2,z:3}};
  builder.prepare(stone);
  for(let i=0;i<24;i++){
    const frame=builder.update(1/60,false);
    assert.equal(frame.target,stone.target);
    assert.equal(frame.pose.strike,0);
    assert.equal(frame.pose.impact,false);
  }
  builder.cancelPreparation();
  for(let i=0;i<24;i++)builder.update(1/60,false);
  assert.equal(builder.update(0,false).pose.tool,0);
});

test('each accepted stroke keeps its own material, site and one impact for both views', () => {
  const builder=new BuilderAction(),hits:number[]=[],contacts:number[]=[];
  for(const material of [3,5,9]){
    builder.confirm({material,target:{x:material,y:1,z:0}},'place',false,()=>hits.push(material));
  }
  for(let i=0;i<130;i++){
    const frame=builder.update(1/60,false);
    if(frame.pose.impact){
      assert.equal(frame.target?.x,frame.material);
      contacts.push(frame.material);
    }
  }
  assert.deepEqual(hits,[3,5,9]);
  assert.deepEqual(contacts,hits);
});
