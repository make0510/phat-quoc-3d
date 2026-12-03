import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { PrayerAudio } from '../client/prayer-audio.js';
import { GameSfx } from '../client/game-sfx.js';
import { TOOLS } from '../shared/tools.js';

const flush=()=>new Promise<void>(r=>setImmediate(r));
function harness(t:TestContext){
  const values=new Map<string,string>();let requests=0,starts=0,stops=0;
  const sources:FakeSource[]=[];
  class FakeSource{
    buffer?:{duration:number};onended?:()=>void;started=false;
    playbackRate={value:1};frequency={value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}};
    connect(){}disconnect(){}start(){starts++;this.started=true;sources.push(this);}
    stop(){if(this.started){stops++;this.started=false;this.onended?.();}}
  }
  const parameter=()=>({value:0,setValueAtTime(){},setTargetAtTime(){},exponentialRampToValueAtTime(){}});
  class FakeContext{
    state='suspended';currentTime=0;sampleRate=44100;destination={};
    async resume(){this.state='running';}
    async decodeAudioData(){return{duration:2};}
    createBufferSource(){return new FakeSource();}
    createOscillator(){return new FakeSource();}
    createGain(){return{context:this,gain:parameter(),connect(){},disconnect(){}};}
    createBiquadFilter(){return{type:'',frequency:parameter(),connect(){},disconnect(){}};}
    createStereoPanner(){return{pan:parameter(),connect(){},disconnect(){}};}
    createBuffer(_ch:number,length:number){return{getChannelData:()=>new Float32Array(length)};}
  }
  const replace=(name:string,value:unknown)=>{const original=Object.getOwnPropertyDescriptor(globalThis,name);Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});t.after(()=>{if(original)Object.defineProperty(globalThis,name,original);else Reflect.deleteProperty(globalThis,name);});};
  replace('AudioContext',FakeContext);replace('document',{hidden:false});
  replace('localStorage',{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}});
  t.mock.method(globalThis,'fetch',async()=>{requests++;return{ok:true,arrayBuffer:async()=>new ArrayBuffer(8)} as Response;});
  return{values,sources,get requests(){return requests;},get starts(){return starts;},get stops(){return stops;}};
}
test('chant buffers are cached, voice selection persists, and mute cancels speech immediately',async t=>{
  const h=harness(t),audio=new PrayerAudio();await audio.unlock();await flush();assert.equal(h.requests,2);
  audio.setVoice('female');await audio.preview();assert.equal(h.starts,1);assert.equal(h.values.get('phatquoc.voice'),'female');
  audio.setMuted(true);assert.equal(h.stops,1);audio.confirm();await flush();assert.equal(h.starts,1);
  audio.clear();audio.setMuted(false);await audio.preview();assert.equal(h.requests,2);assert.equal(h.starts,2);audio.clear();
});
test('confirmed bricks queue without overlapping speech; burst notifications preserve all points',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=harness(t),audio=new PrayerAudio(),notices:number[]=[];
  audio.onPrayer=n=>notices.push(n);await audio.unlock();await flush();audio.confirm();await flush();
  audio.confirm();audio.confirm();audio.confirm();await flush();assert.deepEqual(notices,[1]);assert.equal(h.starts,1);
  t.mock.timers.tick(2400);await flush();assert.deepEqual(notices,[1,3]);assert.equal(h.starts,2);assert.equal(h.stops,1);
  audio.clear();t.mock.timers.tick(10000);await flush();assert.equal(h.starts,2);
});
test('master mute silences game effects; individual effect and chant switches remain independent',async t=>{
  const h=harness(t),audio=new PrayerAudio(),sfx=new GameSfx(audio);await audio.unlock();sfx.load();await flush();
  sfx.trigger('build',5);const before=h.starts;assert(before>0);
  audio.setMuted(true);sfx.stop();sfx.trigger('rotate');assert.equal(h.starts,before);
  audio.setMuted(false);audio.setVoiceEnabled(false);sfx.trigger('rotate');assert.equal(h.starts,before+1);
  sfx.setEnabled(false);sfx.trigger('open');assert.equal(h.starts,before+1);assert.equal(h.values.get('phatquoc.sfx'),'false');
  audio.clear();sfx.stop();
});

test('each equipped tool has a distinct contact sound and a miss only produces an air movement',async t=>{
  const h=harness(t),audio=new PrayerAudio(),sfx=new GameSfx(audio);
  await audio.unlock();sfx.load();await flush();
  let now=1000;t.mock.method(performance,'now',()=>now+=300);
  t.mock.method(Math,'random',()=>.5);
  const signatures=new Set<string>();
  for(const {id} of TOOLS){
    const previous=h.sources.length;
    sfx.trigger('build',3,1,.3,id);
    const sources=h.sources.slice(previous);
    assert.ok(sources.length>0);
    signatures.add(sources.map(s=>s.buffer?.duration ? s.playbackRate.value : 'friction').join('/'));
  }
  assert.equal(signatures.size,TOOLS.length);
  sfx.trigger('swing',3,1,0,'mallet');
  assert.equal(h.sources.at(-1)?.buffer?.duration,undefined);
  audio.clear();sfx.stop();
});

test('a basket of leaves and bricks retain their own count and spoken notification',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const h=harness(t),audio=new PrayerAudio(),notices:string[]=[];
  audio.onPrayer=(n,kind)=>notices.push(kind+' '+n);
  await audio.unlock();await flush();
  audio.confirm('leaf',4);await flush();audio.confirm();audio.confirm('leaf',2);
  t.mock.timers.tick(2400);await flush();t.mock.timers.tick(2400);await flush();
  assert.deepEqual(notices,['leaf 4','brick 1','leaf 2']);
  assert.equal(h.starts,3);audio.clear();
});

test('facial reactions use distinct cached clips, replace each other and leave room for the chant', async t => {
  const h = harness(t), chant = new PrayerAudio(), effects = new GameSfx(chant);
  await chant.unlock();
  await effects.load();
  const buffers = new Set();
  let clock = 1000;
  t.mock.method(performance, 'now', () => clock);
  let count = 0;
  for (const mood of ['smile', 'laugh', 'sad', 'annoyed', 'pain'] as const) {
    effects.reaction(mood);
    buffers.add(h.sources.at(-1)?.buffer);
    assert.equal(h.starts, ++count);
    clock += 200;
  }
  assert.equal(buffers.size, 5);
  assert.equal(h.stops, 4);
  effects.reaction('pain');
  assert.equal(h.starts, count);
  effects.hushReaction();
  assert.equal(h.stops, 5);
  clock += 2000;
  await chant.preview();
  effects.reaction('laugh');
  assert.equal(h.starts, count + 1);
  chant.clear();
  effects.stop();
  chant.setMuted(true);
  effects.reaction('smile');
  chant.setMuted(false);
  effects.setEnabled(false);
  effects.reaction('pain');
  assert.equal(h.starts, count + 1);
});

test('mute cancels a facial reaction while its recording is still loading', async t => {
  const h = harness(t), chant = new PrayerAudio(), effects = new GameSfx(chant);
  await chant.unlock();
  effects.reaction('laugh');
  effects.setEnabled(false);
  await flush();
  assert.equal(h.starts, 0);
  effects.setEnabled(true);
  effects.reaction('laugh');
  assert.equal(h.starts, 1);
  effects.stop();
});
