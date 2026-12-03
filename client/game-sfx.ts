import type { Body } from '../shared/physics.js';
import type { ToolId } from '../shared/tools.js';
import type { PrayerAudio } from './prayer-audio.js';
import type { FaceExpression } from './render/facial-expressions.js';
export type GameSound='climb'|'dash'|'sweep'|'leaf-drop'|'step'|'jump'|'land'|'build'|'remove'|'rotate'|'select'|'open'|'close'|'start'|'pause'|'reject'|'complete'|'travel'|'swing'|'cycle'|'temple-bell'|'wooden-fish'|'equip'|'return'|'mount';
const samples = ['stone', 'wood', 'step', 'bell', 'wooden-fish',
  'reaction-smile', 'reaction-laugh', 'reaction-sad', 'reaction-annoyed', 'reaction-pain'] as const;
type Sample = typeof samples[number];
const reactionLevel: Record<FaceExpression, number> = {
  smile: .30, laugh: .46, sad: .33, annoyed: .35, pain: .44
};
export class GameSfx {
  enabled=true;private loading?:Promise<void>;private buffers=new Map<Sample,AudioBuffer>();
  private epoch=0;
  private reactionEpoch = 0;
  private activeReaction?: { source: AudioBufferSourceNode; level: GainNode };
  private playing=new Set<AudioScheduledSourceNode>();private last=new Map<string,number>();
  private walkers=new Map<string,{x:number;z:number;grounded:boolean;climbing:boolean;vy:number;distance:number}>();
  constructor(private chant:PrayerAudio){try{this.enabled=localStorage.getItem('phatquoc.sfx')!=='false';}catch{}}
  setEnabled(enabled:boolean){this.enabled=enabled;try{localStorage.setItem('phatquoc.sfx',String(enabled));}catch{}if(!enabled)this.stop();}
  load(){
    const context=this.chant.audioContext;
    if(!context)return;
    if(this.loading||this.buffers.size===samples.length)return this.loading;
    this.loading=Promise.allSettled(samples.filter(s=>!this.buffers.has(s)).map(async name=>{
      const r=await fetch(`/audio/${name}.wav`);if(!r.ok)throw new Error(name);
      this.buffers.set(name,await context.decodeAudioData(await r.arrayBuffer()));
    })).then(()=>{this.loading=undefined;});
    return this.loading;
  }
  private async instrument(sound:'wooden-fish'|'temple-bell',volume:number,pan:number){
    const ctx=this.chant.audioContext,epoch=this.epoch;
    if(!ctx||!this.enabled||this.chant.muted||document.hidden)return;
    const sample=sound==='temple-bell'?'bell':sound;
    if(!this.buffers.has(sample))await this.load();
    if(epoch!==this.epoch||!this.enabled||this.chant.muted||document.hidden||ctx.state!=='running')return;
    const buffer=this.buffers.get(sample);
    const balance=ctx.createStereoPanner(),level=ctx.createGain(),now=ctx.currentTime;
    balance.pan.value=Math.max(-.85,Math.min(.85,pan*.76));
    level.gain.value=volume*(this.chant.speaking?.70:1)*(sample==='bell'?.52:.84);
    level.connect(balance);balance.connect(ctx.destination);
    let source:AudioScheduledSourceNode,end=0;
    if(buffer){
      const strike=ctx.createBufferSource();strike.buffer=buffer;
      strike.playbackRate.value=1+(Math.random()-.5)*.035;source=strike;
    }else{
      const tone=ctx.createOscillator();tone.type='triangle';
      tone.frequency.setValueAtTime(sample==='bell'?405:762,now);
      tone.frequency.exponentialRampToValueAtTime(sample==='bell'?399:695,now+.14);
      level.gain.setTargetAtTime(.0001,now+.012,sample==='bell'?.43:.14);
      end=now+(sample==='bell'?2.75:.94);source=tone;
    }
    source.connect(level);this.playing.add(source);
    source.onended=()=>{source.disconnect();balance.disconnect();level.disconnect();this.playing.delete(source);};
    source.start();if(end)source.stop(end);
  }
  hushReaction() {
    this.reactionEpoch++;
    const active = this.activeReaction;
    if (!active) return;
    this.activeReaction = undefined;
    const now = active.level.context.currentTime;
    active.level.gain.setTargetAtTime(0, now, .008);
    active.source.stop(now + .035);
  }
  reaction(expression: FaceExpression, volume = 1, pan = 0) {
    const ctx = this.chant.audioContext;
    if (!ctx || !this.enabled || this.chant.muted || this.chant.speaking || document.hidden || volume <= 0) return;
    const now = performance.now();
    const channel = 'reaction/' + expression;
    if (now - (this.last.get(channel) ?? -Infinity) < 1400 ||
        now - (this.last.get('reaction') ?? -Infinity) < 160) return;
    this.last.set('reaction', now);
    this.last.set(channel, now);
    this.hushReaction();
    const ticket = this.reactionEpoch;
    const sample: Sample = `reaction-${expression}`;
    const play = () => {
      const buffer = this.buffers.get(sample);
      if (ticket !== this.reactionEpoch || !buffer || ctx.state !== 'running' || !this.enabled ||
          this.chant.muted || this.chant.speaking || document.hidden) return;
      const source = ctx.createBufferSource(), level = ctx.createGain(), balance = ctx.createStereoPanner();
      source.buffer = buffer;
      level.gain.value = reactionLevel[expression] * Math.min(1, volume);
      balance.pan.value = Math.max(-1, Math.min(1, pan));
      source.connect(level); level.connect(balance); balance.connect(ctx.destination);
      source.onended = () => {
        if (this.activeReaction?.source === source) this.activeReaction = undefined;
        source.disconnect(); level.disconnect(); balance.disconnect();
      };
      this.activeReaction = {source, level};
      source.start();
    };
    if (this.buffers.has(sample)) play();
    else void this.load()?.then(play);
  }
  stop(){this.epoch++;this.hushReaction();for(const source of this.playing)try{source.stop();}catch{}this.playing.clear();this.walkers.clear();this.last.clear();}
  trigger(sound:GameSound,material=3,volume=1,pan=0,tool:ToolId='hammer',emitter=''){
    if(sound==='wooden-fish'||sound==='temple-bell'){void this.instrument(sound,volume,pan);return;}
    const ctx=this.chant.audioContext;
    if(!ctx||ctx.state!=='running'||!this.enabled||this.chant.muted||document.hidden||this.playing.size>=12)return;
    const now=performance.now(),channel=emitter?sound+'/'+emitter:sound,last=this.last.get(channel)??-1000;
    if(now-last<(sound==='step'?230:sound==='build'?85:120))return;
    this.last.set(channel,now);this.load();
    const duck=this.chant.speaking?.32:1;
    const gain=Math.max(0,Math.min(1,volume))*duck;
    let wood=material===5||material===11;
    const bell=sound==='complete';
    const working=sound==='build'||sound==='remove';
    if(sound==='equip'||sound==='return'||sound==='mount'){
      this.noise(ctx,sound==='return'?.19:.10,.13*gain,sound==='mount'?680:1580,pan);
      this.noise(ctx,.039,.14*gain,sound==='equip'?480:sound==='return'?310:2150,pan);
      return;
    }
    if(sound==='climb'){this.noise(ctx,.14,.10*gain,830,pan);this.noise(ctx,.046,.12*gain,330,pan);return;}
    if(sound==='dash'){this.noise(ctx,.19,.085*gain,980,pan);return;}
    if(sound==='cycle'){this.noise(ctx,.036,.024*gain,3100);return;}
    if(sound==='sweep'){
      this.noise(ctx,.37,.12*gain,1550,pan);
      this.noise(ctx,.16,.065*gain,3400,pan);
      return;
    }
    if(sound==='leaf-drop'){
      this.noise(ctx,.4,.14*gain,2450,pan);
      this.noise(ctx,.09,.07*gain,830,pan);
      return;
    }
    if(sound==='swing'){this.noise(ctx,.105,.025*gain,760,pan);return;}
    if(working && tool==='brush'){this.noise(ctx,.23,.13*gain,wood?2100:3000,pan);return;}
    if(working && tool==='trowel'){this.noise(ctx,.18,.085*gain,wood?1450:3600,pan);}
    if(working && tool==='mallet')wood=true;
    const sample:Sample|undefined=bell?'bell':sound==='step'||sound==='land'?'step':sound==='build'||sound==='remove'?(wood?'wood':'stone'):undefined;
    const buffer=sample?this.buffers.get(sample):undefined;
    if(buffer){
      const source=ctx.createBufferSource();source.buffer=buffer;
      const toolRate=working ? tool==='mallet' ? .72 : tool==='trowel' ? 1.7 : 1 : 1;
      source.playbackRate.value=(sound==='remove'?.78:sound==='land'?.8:wood&&sound==='step'?.75:1)*toolRate*(0.95+Math.random()*.1);
      const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=(material===1||material===2)&&sound==='step'?800:wood?2000:6000;
      const g=ctx.createGain();const level=(bell?.32:sound==='land'?.22:sound==='step'?.10:.24)*gain;
      g.gain.setValueAtTime(level*(working && tool==='trowel' ? .32 : 1),ctx.currentTime);
      const cap=sound==='step'?.30:sound==='land'?.42:bell?5:.85;
      g.gain.setTargetAtTime(.0001,ctx.currentTime+Math.min(buffer.duration,cap)*.8,.05);
      const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));
      source.connect(filter);filter.connect(g);g.connect(p);p.connect(ctx.destination);
      this.playing.add(source);source.onended=()=>{source.disconnect();filter.disconnect();g.disconnect();p.disconnect();this.playing.delete(source);};source.start();source.stop(ctx.currentTime+Math.min(buffer.duration,cap)+.1);
      if(sound==='remove')this.noise(ctx,.16,.09*gain,1800);
      if((material===1||material===2)&&sound==='step')this.noise(ctx,.12,.035*gain,1300);
      if(material===10&&sound==='step')this.noise(ctx,.2,.08*gain,2600);
      return;
    }
    // Light, original synthesized UI and movement accents; never repeated per frame.
    const notes:Record<string,[number,number,number]>={jump:[180,330,.14],rotate:[520,760,.07],select:[620,620,.045],open:[380,570,.11],close:[520,320,.10],start:[440,660,.20],pause:[500,350,.13],reject:[180,140,.10],travel:[280,720,.3],complete:[520,1040,.7],build:[145,80,.1],remove:[190,90,.12],step:[130,70,.06],land:[90,50,.12]};
    const [a,b,duration]=working && tool==='mallet' ? [105,54,.15] : working && tool==='trowel' ? [800,520,.045] : notes[sound];const oscillator=ctx.createOscillator(),g=ctx.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(a,ctx.currentTime);oscillator.frequency.exponentialRampToValueAtTime(b,ctx.currentTime+duration);
    g.gain.setValueAtTime(.0001,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.055*gain+.0001,ctx.currentTime+.01);g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration);
    oscillator.connect(g);g.connect(ctx.destination);this.playing.add(oscillator);oscillator.onended=()=>{oscillator.disconnect();g.disconnect();this.playing.delete(oscillator);};oscillator.start();oscillator.stop(ctx.currentTime+duration+.03);
    if(sound==='jump')this.noise(ctx,.12,.04*gain,1600);
  }
  private noise(ctx:AudioContext,duration:number,volume:number,frequency:number,pan=0){
    const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),a=b.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/a.length,2);
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner();src.buffer=b;filter.type='bandpass';filter.frequency.value=frequency;g.gain.value=volume;
    p.pan.value=Math.max(-1,Math.min(1,pan));src.connect(filter);filter.connect(g);g.connect(p);p.connect(ctx.destination);this.playing.add(src);src.onended=()=>{src.disconnect();filter.disconnect();g.disconnect();p.disconnect();this.playing.delete(src);};src.start();
  }
  forgetWalker(id:string){
    this.walkers.delete(id);
    for(const sound of ['step','jump','land','climb'])this.last.delete(sound+'/'+id);
  }
  movement(body:Body,running:boolean,material:number,emitter='',volume=1,pan=0){
    const previous=this.walkers.get(emitter);
    if(!running){if(previous)this.forgetWalker(emitter);return;}
    let distance=previous?.distance??0;
    if(previous){
      const moved=Math.hypot(body.x-previous.x,body.z-previous.z);
      const play=(sound:'step'|'jump'|'land'|'climb')=>this.trigger(sound,material,volume,pan,'hammer',emitter);
      if(body.climbing&&!previous.climbing){play('climb');distance=0;}
      else if(previous.grounded&&!body.grounded&&body.vy>1){play('jump');distance=0;}
      if(!previous.grounded&&body.grounded&&previous.vy<-.7){play('land');distance=0;}
      if(body.grounded&&moved<1){
        distance+=moved;
        if(distance>.95){distance%=.95;play('step');}
      }else if(moved>=1)distance=0;
    }
    this.walkers.set(emitter,{x:body.x,z:body.z,grounded:body.grounded,climbing:!!body.climbing,vy:body.vy,distance});
  }
}
