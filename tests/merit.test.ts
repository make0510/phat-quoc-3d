import assert from 'node:assert/strict';
import test from 'node:test';
import { meritBalance } from '../shared/merit.js';

test('brick and leaf recitations pool in threes without dropping the remainder',()=>{
  assert.deepEqual(meritBalance(1,1,0),{recitations:2,spent:0,available:0,untilNext:1});
  assert.deepEqual(meritBalance(2,5,1),{recitations:7,spent:1,available:1,untilNext:2});
});
test('undoing a previously spent brick cannot create a negative balance or a fresh reward',()=>{
  assert.deepEqual(meritBalance(1,1,1),{recitations:2,spent:1,available:0,untilNext:4});
});
