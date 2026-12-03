import type { VehiclePose } from '../shared/vehicles.js';
import type { GameSfx } from './game-sfx.js';
import type { PrayerAudio } from './prayer-audio.js';

const recordings = ['engine-sport','engine-tour','cycle-freewheel','cycle-chain','brake-squeak',
  'car-door','garden-birds','dry-leaves','swing-joint','slide-glide','cycle-bell'] as const;
type Recording = typeof recordings[number];
type Track={source:AudioBufferSourceNode;level:GainNode;pan:StereoPannerNode};

// Overlap the two ends once when decoding the recording. WebAudio can then loop
// without a click or a timer on every motor revolution.
function engineLoop(ctx:AudioContext,clip:AudioBuffer){
  const start=Math.floor(clip.length*.31),end=Math.floor(clip.length*.72);
  const fade=Math.min(Math.floor(clip.sampleRate*.065),Math.floor((end-start)/4));
  const length=end-start-fade;
  const loop=ctx.createBuffer(clip.numberOfChannels,length,clip.sampleRate);
  for(let ch=0;ch<clip.numberOfChannels;ch++){
    const input=clip.getChannelData(ch),out=loop.getChannelData(ch);
    out.set(input.subarray(start+fade,end));
    for(let i=0;i<fade;i++){
      const mix=(i+1)/fade,tail=length-fade+i;
      out[tail]=out[tail]*(1-mix)+input[start+i]*mix;
    }
  }
  return loop;
}

/** Steady-state engine and drivetrain loops, with separate transients for hands, brakes and doors. */
export class RideAudio {
  private buffers=new Map<Recording|'road',AudioBuffer>();
  private bus?:GainNode;
  private loading=false;
  private loops=new Map<string,Track>();
  private shots=new Set<AudioScheduledSourceNode>();
  private vehicle='';
  private braking=false;
  private previousSpeed=0;
  private nextBirds=0;
  private swingBeat=-1;
  constructor(private chant:PrayerAudio,private sfx:GameSfx){}
  load(){
    const ctx=this.chant.audioContext;
    if(!ctx||this.loading||this.buffers.size===recordings.length+1)return;
    this.loading=true;
    if(!this.bus){this.bus=ctx.createGain();this.bus.connect(ctx.destination);}
    if(!this.buffers.has('road')){
      const road=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=road.getChannelData(0);
      let previous=0;for(let i=0;i<data.length;i++){previous=previous*.93+(Math.random()*2-1)*.07;data[i]=previous;}
      this.buffers.set('road',road);
    }
    void Promise.allSettled(recordings.filter(name=>!this.buffers.has(name)).map(async name=>{
      const r=await fetch('/audio/'+name+'.mp3');if(!r.ok)throw new Error(name);
      const clip=await ctx.decodeAudioData(await r.arrayBuffer());
      this.buffers.set(name,name.startsWith('engine')?engineLoop(ctx,clip):clip);
    })).finally(()=>{this.loading=false;});
  }
  private get ready(){return this.bus&&this.chant.audioContext?.state==='running'&&this.sfx.enabled&&!this.chant.muted&&!document.hidden;}
  private track(buffer:AudioBuffer,volume:number,pan=0){
    const ctx=this.chant.audioContext!,source=ctx.createBufferSource(),level=ctx.createGain(),panner=ctx.createStereoPanner();
    source.buffer=buffer;level.gain.value=volume;panner.pan.value=pan;
    source.connect(level);level.connect(panner);panner.connect(this.bus!);
    source.onended=()=>{source.disconnect();level.disconnect();panner.disconnect();this.shots.delete(source);};
    return {source,level,pan:panner};
  }
  play(name:Recording,volume=.25,rate=1,pan=0,cap?:number){
    const b=this.buffers.get(name);if(!this.ready||!b)return;
    const {source,level}=this.track(b,volume,pan);source.playbackRate.value=rate;this.shots.add(source);
    if(cap&&cap<b.duration/rate){
      const end=this.chant.audioContext!.currentTime+cap;
      level.gain.setValueAtTime(volume,end-.08);level.gain.linearRampToValueAtTime(0,end);
      source.start();source.stop(end);
    }else source.start();
  }
  horn(bicycle:boolean,volume:number,pan:number){
    if(bicycle){this.play('cycle-bell',volume*.42,1,pan);return;}
    if(!this.ready)return;
    const ctx=this.chant.audioContext!,at=ctx.currentTime;
    for(const hz of [349,440]){
      const tone=ctx.createOscillator(),gain=ctx.createGain(),p=ctx.createStereoPanner();
      tone.type='triangle';tone.frequency.value=hz;p.pan.value=pan;gain.gain.value=.0001;
      gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*.067),at+.028);
      gain.gain.setTargetAtTime(.0001,at+.27,.025);
      tone.connect(gain);gain.connect(p);p.connect(this.bus!);this.shots.add(tone);
      tone.onended=()=>{tone.disconnect();gain.disconnect();p.disconnect();this.shots.delete(tone);};
      tone.start();tone.stop(at+.44);
    }
  }
  private clearLoops(){
    for(const item of this.loops.values()){
      const at=item.source.context.currentTime;item.level.gain.setTargetAtTime(.00001,at,.016);item.source.stop(at+.09);
    }
    this.loops.clear();this.braking=false;this.previousSpeed=0;
  }
  stop(){
    this.clearLoops();this.vehicle='';
    for(const source of this.shots)source.stop();this.shots.clear();
  }
  private layer(name:Recording|'road',volume:number,rate:number,pan:number){
    const buffer=this.buffers.get(name);if(!buffer)return;
    let item=this.loops.get(name);
    if(!item){
      if(volume<.0005)return;
      item=this.track(buffer,0,pan);item.source.loop=true;
      item.source.start();this.loops.set(name,item);
    }
    const at=item.source.context.currentTime;
    item.source.playbackRate.setTargetAtTime(rate,at,.11);
    item.level.gain.setTargetAtTime(volume,at,.09);item.pan.pan.setTargetAtTime(pan,at,.12);
  }
  environment(active:boolean,grove:boolean,swingElapsed?:number){
    if(!this.ready)return;
    const ctx=this.chant.audioContext!,now=ctx.currentTime;
    this.bus!.gain.setTargetAtTime(this.chant.speaking?.25:1,now,.09);
    if(active&&grove&&now>=this.nextBirds){this.play('garden-birds',.115);this.nextBirds=now+23;}
    const beat=swingElapsed===undefined?-1:Math.floor(swingElapsed*Math.sqrt(9.81/2.51)/Math.PI);
    if(beat>=0&&beat!==this.swingBeat)this.play('swing-joint',.15,beat%2?.92:1.04);
    this.swingBeat=beat;
  }
  update(pose:VehiclePose|undefined,throttle:number,brake:boolean,local:boolean,dt:number,volume=1,pan=0,grass=0){
    if(!this.ready){if(this.loops.size||this.shots.size)this.stop();return;}
    if(this.vehicle!==(pose?.id??'')){this.clearLoops();this.vehicle=pose?.id??'';}
    if(!pose)return;
    const speed=Math.abs(pose.speed),acceleration=(speed-this.previousSpeed)/Math.max(dt,.01);
    const braking=local?brake:acceleration< -4;
    if(braking&&!this.braking&&speed>1.5)this.play('brake-squeak',volume*(pose.kind==='car'?.23:.14),pose.kind==='car'?.82:1.19,pan,.63);
    this.braking=braking;this.previousSpeed=speed;
    const power=local?Math.abs(throttle):Math.min(1,Math.max(0,acceleration*.35)+speed*.018);
    const rustle=volume*grass*Math.min(1,speed/5)*.18;
    this.layer('dry-leaves',rustle,.74+speed*.024,pan);
    if(pose.kind==='bicycle'){
      const roll=Math.min(1,speed/2)*volume;
      this.layer('cycle-chain',roll*(power>.15?.13:.016),.65+Math.min(speed,9)*.08,pan);
      this.layer('cycle-freewheel',roll*(power>.15?.014:.17),.6+Math.min(speed,9)*.12,pan);
      this.layer('road',roll*.15*(1-.64*grass),.65+speed*.069,pan);
    }else{
      const sport=pose.model==='sport'||pose.model==='grand-tourer';
      const gearWidth=sport?5.5:4.6,gear=Math.min(5,Math.floor(speed/gearWidth));
      const rev=(speed-gear*gearWidth)/gearWidth;
      const base=pose.model==='van'||pose.model==='pickup'?.57:sport?.82:.68;
      this.layer(sport?'engine-sport':'engine-tour',volume*(.11+power*.13),base+rev*.27+gear*.047+power*.12,pan);
      this.layer('road',Math.min(.43,speed*.019)*volume*(1-.64*grass),.68+speed*.035,pan);
    }
  }
}
