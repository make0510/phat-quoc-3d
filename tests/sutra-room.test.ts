import assert from 'node:assert/strict';
import test from 'node:test';
import { SutraRoom, sutraDialog } from '../client/sutra-room.js';

class Control extends EventTarget {
  value='';textContent='';disabled=false;
  setAttribute(){}
  fire(type:string){this.dispatchEvent(new Event(type));}
}
class Media extends Control {
  src='';paused=true;ended=false;muted=false;volume=1;currentTime=0;duration=16;error:unknown;
  playCalls=0;blocked=false;
  play(){
    this.playCalls++;
    if(this.blocked)return Promise.reject(new Error('Playback blocked'));
    this.paused=false;
    return Promise.resolve();
  }
  pause(){this.paused=true;this.fire('pause');}
  load(){this.error=undefined;}
}

test('sutra playback yields at the current position, respects volume and stops when the listener leaves',async()=>{
  assert.equal(sutraDialog().match(/<audio\b/g)?.length,1);
  const media=new Media();
  const controls=new Map<string,Control>();
  const control=(selector:string)=>{
    if(!controls.has(selector))controls.set(selector,new Control());
    return controls.get(selector)!;
  };
  control('#sutra-volume').value='85';
  const dialog=Object.assign(new Control(),{
    open:true,
    querySelector:(selector:string)=>selector==='audio'?media:control(selector),
    close(){dialog.open=false;dialog.fire('close');}
  });
  const document=Object.assign(new Control(),{hidden:false,querySelector:()=>dialog});
  const globals=new Map<string,PropertyDescriptor|undefined>();
  for(const [key,value] of Object.entries({document,window:new Control()})){
    globals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{value,configurable:true});
  }
  try{
    const listening=new SutraRoom(),play=control('#sutra-play');
    assert.equal(media.src,'/audio/phap-cu-5.m4a');
    assert.equal(media.playCalls,0);
    control('#sutra-volume').value='43';
    control('#sutra-volume').fire('input');
    play.fire('click');media.currentTime=4;
    listening.setChantSpeaking(true);
    assert(media.paused);assert.equal(media.currentTime,4);
    listening.setChantSpeaking(false);
    assert(!media.paused);assert.equal(media.currentTime,4);assert.equal(media.volume,.43);
    listening.setChantSpeaking(true);
    play.fire('click'); // Cancel the pending resume while a prayer is speaking.
    listening.setChantSpeaking(false);
    assert(media.paused);
    play.fire('click');
    listening.setMuted(true);listening.setMuted(false);
    assert(media.paused);assert.equal(media.volume,.43);
    play.fire('click');
    document.hidden=true;document.fire('visibilitychange');document.hidden=false;
    listening.setChantSpeaking(true);listening.setChantSpeaking(false);
    assert(media.paused);
    play.fire('click');listening.setChantSpeaking(true);listening.leave();listening.setChantSpeaking(false);
    assert(media.paused);assert.equal(dialog.open,false);

    dialog.open=true;
    control('select').value='1';control('select').fire('change');
    assert.equal(media.src,'/audio/phap-cu-183.m4a');assert(media.paused);
    media.blocked=true;play.fire('click');await Promise.resolve();
    assert.match(control('#sutra-message').textContent,/phát lại/);
    media.blocked=false;play.fire('click');assert(!media.paused);
    media.ended=true;media.fire('ended');
    listening.setChantSpeaking(true);listening.setChantSpeaking(false);assert(media.paused);
  }finally{
    for(const [key,original] of globals){
      if(original)Object.defineProperty(globalThis,key,original);else Reflect.deleteProperty(globalThis,key);
    }
  }
});
